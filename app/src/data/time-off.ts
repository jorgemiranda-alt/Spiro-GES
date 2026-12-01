/* Time Off design prototype. Configuration and rules are synthetic; the personas' sample requests are illustrative.
   Balances and the team's leave are real UKG data where the Spiro UAT snapshot has them (org.generated.ts).
   Rule deadlines are returned by the sample configuration, not decided by the UI. */
import { addDays, nowTs, ymd } from "@/lib/dates"
import { PERSONAS, type PersonaId } from "@/data/reference-data"
import { LEAVE_SYNCED, ORG, ORG_BALANCES, ORG_LEAVE, ORG_VISIBLE_BALANCES } from "@/data/org.generated"
import type { LeaveRegion, TimeOffRequest, TimeOffState } from "@/store/types"

export const TO_DURATION: Record<string, string> = { "Full Day": "full", Hours: "hours", "First Half Day": "first", "Second Half Day": "second" }
export const TO_STATUSES = ["Submitted", "Approved", "Refused", "Cancelled"] as const

export interface TimeOffType { id: string; label: string; durations: string[]; allowPast: boolean }

export const TO_SAMPLE = {
  employees: {
    ava: { name: "Ava Mitchell", manager: "oliver", types: ["vacation", "personalCare", "vto", "milestone"] },
    maya: { name: PERSONAS.maya.name, manager: "oliver", types: ["vacation", "personalCare", "vto", "milestone"] },
    priya: { name: "Priya Shah", manager: "oliver", types: ["vacation", "personalCare", "vto", "milestone"] },
    marcus: { name: "Marcus Lee", manager: "oliver", types: ["vacation", "personalCare", "vto", "milestone"] },
    avaEmea: { name: PERSONAS.avaEmea.name, manager: "oliver", types: ["annualLeave"] },
    mayaEmea: { name: PERSONAS.mayaEmea.name, manager: "oliver", types: ["annualLeave"] },
    oliver: { name: "Oliver Grant", manager: "camille", types: ["vacation", "personalCare", "vto", "milestone"] },
  } as Record<string, { name: string; manager: string; types: string[] }>,
  managers: { oliver: "Oliver Grant", jonas: "Jonas Richter", camille: "Camille Dubois" } as Record<string, string>,
  types: [
    { id: "pto", label: "pto", durations: Object.keys(TO_DURATION), allowPast: false },
    { id: "sick", label: "sick", durations: Object.keys(TO_DURATION), allowPast: true },
    { id: "personal", label: "personal", durations: ["Full Day", "Hours"], allowPast: false },
    // US employees: the UKG time-off subtypes in Spiro UAT.
    { id: "vacation", label: "vacation", durations: Object.keys(TO_DURATION), allowPast: false },
    { id: "personalCare", label: "personalCare", durations: Object.keys(TO_DURATION), allowPast: true },
    { id: "vto", label: "vto", durations: Object.keys(TO_DURATION), allowPast: false },
    { id: "milestone", label: "milestone", durations: ["Full Day"], allowPast: false },
  ] as TimeOffType[],
  // Illustrative work calendar and rule configuration; these are not Spiro policy.
  workdays: [1, 2, 3, 4, 5],
  rules: { pto: { name: "ruleThree", delayMilliseconds: 259200000 }, vacation: { name: "ruleThree", delayMilliseconds: 259200000 } } as Record<string, { name: string; delayMilliseconds: number }>,
  // amount: available now; allowance: this year's entitlement, so hours used = allowance − amount.
  balances: {
    pto: { amount: 72, allowance: 120, unit: "hours" },
    sick: { amount: 40, allowance: 40, unit: "hours" },
    personal: { amount: 16, allowance: 24, unit: "hours" },
    vacation: { amount: 72, allowance: 120, unit: "hours" },
    personalCare: { amount: 40, allowance: 48, unit: "hours" },
    vto: { amount: 16, allowance: 16, unit: "hours" },
    milestone: { amount: 8, allowance: 8, unit: "hours" },
    // EMEA sample (D4, DEC-061/062), stored in hours like UKG (8 h = 1 day): UK/DE show days, NL shows hours.
    // ponytail: sample values until the UKG EMEA setup exists; then read them like the US subtypes.
    annualLeave: { amount: 120, allowance: 200, unit: "hours" },
    carryoverAnnual: { amount: 40, allowance: 40, unit: "hours" },
    purchasedAnnual: { amount: 16, allowance: 16, unit: "hours" },
    additionalAnnual: { amount: 36, allowance: 40, unit: "hours" },
    additionalCarryover: { amount: 8, allowance: 8, unit: "hours" },
    toil: { amount: 12, allowance: 12, unit: "hours" },
  } as Record<string, { amount: number; allowance: number; unit: string }>,
  // Illustrative accrual rules behind the balances above: hours earned each two-week pay period,
  // or a yearly grant on January 1, plus carryover and the most a balance can hold.
  accruals: {
    pto: { perPeriod: 4.62, carryover: 16, cap: 120 },
    sick: { perPeriod: 3.08, carryover: 24, cap: 80 },
    personal: { yearly: 24, carryover: 0, cap: 24 },
    vacation: { perPeriod: 4.62, carryover: 16, cap: 120 },
    personalCare: { yearly: 48, carryover: 0, cap: 48 },
    vto: { yearly: 16, carryover: 0, cap: 16 },
    milestone: { yearly: 8, carryover: 0, cap: 8 },
    annualLeave: { yearly: 200, carryover: 40, cap: 240 },
    carryoverAnnual: { yearly: 0, carryover: 40, cap: 40 },
    purchasedAnnual: { yearly: 0, carryover: 0, cap: 40 },
    additionalAnnual: { yearly: 40, carryover: 8, cap: 48 },
    additionalCarryover: { yearly: 0, carryover: 8, cap: 8 },
    toil: { yearly: 0, carryover: 0, cap: 40 },
  } as Record<string, { perPeriod?: number; yearly?: number; carryover: number; cap: number }>,
}

const toStamp = (date: string, hour = "10:00") => `${date}T${hour}:00`

export function timeOffSeed(): TimeOffState {
  const date = (delta: number) => ymd(addDays(new Date(), delta))
  const request = (
    id: string, emp: string, type: string, start: number, end: number, duration: string,
    status: TimeOffRequest["status"], note: string, age: number,
    extra: { automatic?: boolean; reason?: string } = {},
  ): TimeOffRequest => {
    const created = toStamp(date(-age))
    const r: TimeOffRequest = {
      id, emp, manager: TO_SAMPLE.employees[emp].manager, type, start: date(start), end: date(end), duration,
      hours: duration === "Hours" ? 3 : null, startTime: duration === "Hours" ? "09:00" : "", status, note, created,
      updated: created, history: [{ action: "Submitted", at: created, actor: emp }],
    }
    if (status !== "Submitted") {
      const at = toStamp(date(-age + 3), "10:05")
      r.history.push({
        action: status, at,
        actor: extra.automatic ? "rule" : status === "Cancelled" ? emp : r.manager,
        reason: extra.reason || "", rule: extra.automatic ? "ruleThree" : null,
      })
      r.updated = at
    } else if (TO_SAMPLE.rules[type]) {
      r.autoApproval = {
        at: new Date(new Date(created).getTime() + TO_SAMPLE.rules[type].delayMilliseconds).toISOString(),
        rule: TO_SAMPLE.rules[type].name,
      }
    }
    return r
  }
  return {
    v: 1, lastUpdated: nowTs(), notifications: [], requests: [
      request("TO-1042", "ava", "vacation", 14, 16, "Full Day", "Submitted", "Family trip planned for these dates.", 1),
      request("TO-1031", "ava", "vacation", -14, -13, "Full Day", "Approved", "", 20, { automatic: true }),
      request("TO-1026", "ava", "personalCare", 7, 7, "Hours", "Refused", "A personal appointment in the morning.", 23, { reason: "We need coverage for the client setup that morning. Please discuss another date with me." }),
      request("TO-1015", "ava", "vacation", -28, -27, "Full Day", "Cancelled", "Plans changed.", 35),
      request("TO-1043", "maya", "vacation", 8, 10, "Full Day", "Submitted", "Handover notes will be shared before I leave.", 1),
      request("TO-1044", "priya", "personalCare", 4, 4, "Full Day", "Submitted", "", 0),
      request("TO-1045", "marcus", "vacation", 3, 3, "Second Half Day", "Submitted", "Leaving after the morning briefing.", 0),
      request("TO-1041", "ava", "personalCare", -5, -4, "Full Day", "Submitted", "Unable to work on these dates.", 0),
      // Overlaps Ava's TO-1042 so the team calendar shows several people off on the same days.
      request("TO-1038", "priya", "vacation", 14, 16, "Full Day", "Approved", "", 6),
      request("TO-1039", "marcus", "vacation", 13, 16, "Full Day", "Approved", "", 9),
      ...ukgRequests(),
    ],
  }
}

const personaOf = (pn: string) => (Object.keys(PERSONAS) as PersonaId[]).find(id => PERSONAS[id].pn === pn)
const ORG_BY = new Map(ORG.map(p => [p.pn, p]))
/** Display name for a UKG person number from the snapshot (generated, or real from the local names file). */
export const orgName = (pn: string) => ORG_BY.get(pn)?.name

/** Balances are stored in hours (UKG) but shown per country: days in EMEA, hours in the US and the Netherlands (DEC-058).
    ponytail: flat 8 h day; use each country's contract hours when UKG gives them. */
const HOUR_COUNTRIES = ["US", "NL"]
export const leaveUnit = (emp: string, region?: LeaveRegion): "days" | "hours" =>
  HOUR_COUNTRIES.includes(region ?? PERSONAS[emp as PersonaId]?.country ?? "US") ? "hours" : "days"
export const leaveQty = (emp: string, hours: number, region?: LeaveRegion) =>
  leaveUnit(emp, region) === "days" ? Math.round((hours / 8) * 10) / 10 : hours

/** Balances shown per country: the admin's Country Visible Balance rows (DEC-134) when the country has any;
    otherwise the D4 defaults: US Vacation only; UK/DE (and other EMEA, in days) and NL (in hours) the EMEA types; CA the employee's UKG subtypes. */
export const EMEA_BALANCE_TYPES: Record<"EMEA" | "NL", string[]> = {
  EMEA: ["annualLeave", "carryoverAnnual", "purchasedAnnual", "toil"],
  NL: ["annualLeave", "carryoverAnnual", "additionalAnnual", "additionalCarryover", "toil"],
}
export function balanceTypes(emp: string, region?: LeaveRegion): string[] {
  const country = region ?? PERSONAS[emp as PersonaId]?.country ?? "US"
  if (ORG_VISIBLE_BALANCES[country]?.length) return ORG_VISIBLE_BALANCES[country]
  if (country === "NL") return EMEA_BALANCE_TYPES.NL
  if (country === "US") return ["vacation"]
  if (country === "CA") return TO_SAMPLE.employees[emp]?.types || []
  return EMEA_BALANCE_TYPES.EMEA
}

/** Leave balances for a persona or UKG person number: the US subtypes from the UKG snapshot, EMEA types sample. */
export function balancesFor(emp: string): typeof TO_SAMPLE.balances {
  const shown = new Set(balanceTypes(emp))
  const only = (all: typeof TO_SAMPLE.balances) => Object.fromEntries(Object.entries(all).filter(([t]) => shown.has(t)))
  const b = ORG_BALANCES[PERSONAS[emp as PersonaId]?.pn || emp]
  if (!b) return only(TO_SAMPLE.balances)
  // UKG's available hours already exclude planned (approved future) leave, which the demo deducts itself from its requests:
  // so amount = available + planned, and the year's total = available + taken + planned.
  const real = (i: number) => {
    const [avail = 0, taken = 0, planned = 0] = b.slice(i, i + 3)
    return { amount: avail + planned, allowance: Math.max(avail + taken + planned, 0), unit: "hours" }
  }
  return only({ ...TO_SAMPLE.balances, vacation: real(0), personalCare: real(3), vto: real(6), sick: real(9), milestone: real(12) })
}

/** True when emp reports straight to the manager persona: personas by the sample chain, UKG people by their reports-to. */
export const isDirectReport = (emp: string, mgr: string) =>
  PERSONAS[emp as PersonaId] ? TO_SAMPLE.employees[emp]?.manager === mgr : ORG_BY.get(emp)?.to === PERSONAS[mgr as PersonaId]?.pn

/** Approved and submitted UKG time off (US subtypes) from the snapshot, one request per UKG period.
    Everyone in the snapshot sits under the manager persona, who sees direct and indirect reports (DEC-026). */
export function ukgRequests(): TimeOffRequest[] {
  const at = `${LEAVE_SYNCED}T09:00:00`
  return ORG_LEAVE.filter(([, , , , type]) => type !== "other").map(([pn, start, end, perDay, type, status]) => {
    const emp = personaOf(pn) || pn
    const full = perDay >= 8
    return {
      id: `UKG-${pn}-${start}`, emp, manager: TO_SAMPLE.employees[emp]?.manager || "oliver", type, start, end,
      duration: full ? "Full Day" : "Hours", hours: full ? null : perDay, startTime: full ? "" : "09:00", status, note: "",
      created: at, updated: at, history: [{ action: "Submitted", at, actor: emp }, ...(status === "Approved" ? [{ action: "Approved" as const, at, actor: "oliver", reason: "", rule: null }] : [])],
    }
  })
}

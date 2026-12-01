import { AVA_PN, LABOR, PFIZER, PROJECTS, SALARY_PROJECTS } from "@/data/reference-data"
import { ORG_ENTRIES } from "@/data/org.generated"
import { TO_SAMPLE, timeOffSeed, ukgRequests } from "@/data/time-off"
import { punchGaps, tasksFor } from "@/lib/engine"
import { alertTier, pctOf, projectPlan, rolesOf, visibleProjects } from "@/data/project-plans"
import { isLead } from "@/data/project-leave"
import { periodDays, periodKey, todayStr, ymd } from "@/lib/dates"
import type { Approval, DemoState, GridRow, InboxItem, MissedPunchRequest, Punch, PunchType } from "./types"

export const STORE_KEY = "spiro-demo-react-v14"

const rid = (p: string) => p + Math.random().toString(36).slice(2, 9)

type Step = [string, PunchType, string?, string?]

function seedDay(date: string, pattern: Step[]): Punch[] {
  return pattern.map(([time, type, proj, task]) => ({
    id: rid("p"), t: `${date} ${time}`, type, proj: proj || null, task: task || null, src: "Seed", sync: "seed",
  }))
}

export function seed(): DemoState {
  const st: DemoState = {
    v: 5, seedWeek: periodKey(0), persona: "maya", lang: "en", view: "punch", period: 0, seq: 1000,
    settings: { simDuplicatePunchError: false, tags: false, hideViewAs: false, layout: "classic" },
    punches: { ava: [] }, comments: { ava: {} }, tcAppr: {}, hidden: {},
    grid: { maya: {} }, approvals: [], txns: [], audit: [],
    pendingPunchTransfers: {}, odooAssignments: {}, punchOdooHidden: {},
    modern: {}, modernStatus: {}, timeOff: timeOffSeed(), inbox: seedInbox(), notifyPrefs: {},
  }
  const prev = periodDays(-1), cur = periodDays(0), today = todayStr()

  // Ava: her real UKG spans (Spiro UAT, Jun–Aug 2026), moved onto the demo's previous and current week by weekday order.
  st.punches.ava = realPunches(prev, cur.filter(d => d < today))

  // Project hours: Maya (salaried, US).
  const row = (proj: string, task: string, h: (number | string)[], status: GridRow["status"] = "Draft"): GridRow => ({
    id: rid("r"), proj, task,
    h: [...h, ...Array(7 - h.length).fill("")].map(v => (v === "" ? "" : String(v))),
    status, note: "", archived: false,
  })
  // Joseph Trent (salaried PM): Account Services on real Odoo projects; hours are sample, UAT has no salaried hours yet.
  const J = SALARY_PROJECTS, AS = "Account Services"
  st.grid.maya[periodKey(-1)] = { rows: [row(J.avma, AS, [3, 4, 3, 2.5, 3], "Recorded"), row(J.nov, AS, [2, 3, 4, 3.5, 2], "Recorded"), row(PFIZER, AS, [1, 1, 1.5, 1, 1], "Recorded"), row("OTHER", "Meetings › Department", [1.5, 1, 1, 2, 2], "Recorded")] }
  st.grid.maya[periodKey(0)] = { rows: [row(J.avma, AS, [3, 2.5]), row(PFIZER, AS, [1.5, 2]), row(J.nov, AS, [2, 1.5]), row("OTHER", "Meetings › Department", [1.5])] }

  // Approval queue for other employees.
  // `dueIn`: hours until the DEC-070 rule approves it; a past deadline shows an auto-approval on first load.
  const ap = (emp: string, empName: string, off: number, proj: string, task: string, days: number[], status: Approval["status"] = "Pending", dueIn?: number): Approval => ({
    id: rid("a"), emp, empName, period: periodKey(off), proj, task, days, hours: days.reduce((a, b) => a + b, 0),
    src: "Timecard", status, note: "", edited: null, rowId: null,
    ...(dueIn !== undefined && { due: new Date(Date.now() + dueIn * 3600e3).toISOString() }),
  })
  st.approvals.push(ap("priya", "Priya Shah", 0, "PRJ-4821", "Booth install", [8, 8, 0, 0, 0, 0, 0], "Pending", 50))
  st.approvals.push(ap("marcus", "Marcus Lee", 0, "PRJ-4908", "Graphics", [4, 4.5, 4, 0, 0, 0, 0], "Pending", 20))
  st.approvals.push(ap("jan", "Jan Nowak", -1, "PL-8804", "Install", [8, 8, 7.5, 8, 6.5, 0, 0], "Pending", -2))
  st.approvals.push(ap("jan", "Jan Nowak", -1, "PL-8810", "Supplier calls", [0, 2, 0, 2, 0, 0, 0], "Approved"))
  st.audit.push({ ts: `${prev[4]} 18:05`, who: "System", emp: "ava", what: "Nightly calculated totals pulled from UKG", detail: "POST /v1/timekeeping/timecard_metrics/multi_read", reason: "" })
  seedMissedPunches(st)
  // EMEA copies (DEC-141): the same punches, missed punches and project hours as Daniel and Joseph, same manager.
  st.punches.avaEmea = st.punches.ava.map(p => ({ ...p, id: rid("p") }))
  st.comments.avaEmea = {}
  st.grid.mayaEmea = Object.fromEntries(Object.entries(st.grid.maya).map(([k, w]) => [k, { rows: w.rows.map(r => ({ ...r, id: rid("r"), h: [...r.h] })) }]))
  st.inbox!.push(...st.inbox!.filter(n => n.emp === "ava" && n.kind !== "timeoff").map(n => ({ ...n, id: rid("n"), emp: "avaEmea" })))
  // Seeded transfers carry the employee's labor-category defaults, never their Odoo project/task.
  Object.entries(st.punches).forEach(([emp, punches]) => punches.forEach(p => {
    if (p.type === "XFER") {
      const d = LABOR.byPersona[emp]
      p.labor = { project: d?.project || "", task: d?.task || "", tc: d?.tc || "", func: d?.func || "" }
    }
  }))

  st.inbox!.push(...gapAlerts(st))
  return st
}

/** One alert per open missed-punch exception to the employee, and the manager's daily digest of unfixed ones (DEC-041). */
function gapAlerts(st: DemoState): InboxItem[] {
  const at = `${todayStr()} 07:00`
  const alerts = Object.keys(st.punches).flatMap(e => punchGaps(st, e).map(g =>
    ({ id: rid("n"), emp: e, kind: "punch" as const, key: "ntPunchException", vars: { punch: g.type, date: g.date, time: g.near }, at: `${g.date} 23:00`, read: false, emailed: false })))
  // Kept free of the missed-punch model (it imports the store); same rule as its teamGaps.
  const n = Object.keys(st.punches).filter(e => TO_SAMPLE.employees[e]?.manager === "oliver").flatMap(e => punchGaps(st, e)).length
  return n ? [...alerts, { id: rid("n"), emp: "oliver", kind: "punch", key: "ntPunchDigest", vars: { n }, at, read: false, emailed: false }] : alerts
}

/** Real timecard spans for Ava, stored as local wall-clock time (the "Z" suffix is not a real UTC offset) and replayed on the demo days. */
function realPunches(prev: string[], cur: string[]): Punch[] {
  const pad = (n: number) => String(n).padStart(2, "0")
  const local = (iso: string) => { const d = new Date(iso); return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}` }
  const byDay = new Map<string, typeof ORG_ENTRIES>()
  ORG_ENTRIES.filter(e => e.pn === AVA_PN && e.start).forEach(e => byDay.set(e.day, [...(byDay.get(e.day) || []), e]))
  const days = [...byDay.keys()].sort()
  const target = [...prev.slice(0, 5), ...cur.slice(0, 5)]
  const src = days.slice(-target.length)
  const out: Punch[] = []
  target.forEach((date, i) => {
    const spans = (byDay.get(src[i - (target.length - src.length)]) || []).sort((a, b) => a.start.localeCompare(b.start))
    spans.forEach((e, j) => {
      const contiguous = j > 0 && spans[j - 1].end === e.start
      out.push(...seedDay(date, [[local(e.start), contiguous ? "XFER" : "IN", e.project || undefined, e.sub || (e.project ? tasksFor("ava", e.project)[0] : undefined)]]))
      if (!spans[j + 1] || spans[j + 1].start !== e.end) out.push(...seedDay(date, [[local(e.end), "OUT"]]))
    })
  })
  return out
}

/** A few recent notifications so each persona's inbox is not empty on first open. */
/** Two of Oliver's reports waiting on him, plus one decided request, with the punches around them for context.
    Open exceptions with no fix yet (Daniel, Priya) feed the employee alerts and the manager's digest. */
export function seedMissedPunches(st: DemoState) {
  const prev = periodDays(-1), cur = periodDays(0), today = todayStr()
  const past = [...prev, ...cur].filter(d => d < today && ![0, 6].includes(new Date(d + "T12:00").getDay()))
  const [d1, d2, d3] = [past[past.length - 1], past[past.length - 2], past[past.length - 4]]
  st.punches.priya = seedDay(d1, [["12:00", "BRK_S", "PRJ-4821", "Booth install"], ["12:30", "BRK_E"], ["17:04", "OUT"]])
  st.punches.marcus = [
    ...seedDay(d2, [["07:52", "IN", "PRJ-4908", "Graphics"], ["11:58", "BRK_S"], ["12:31", "BRK_E"]]),
    ...seedDay(d3, [["08:03", "IN", "PRJ-4821", "Client delivery"], ["12:00", "BRK_S"], ["12:30", "BRK_E"], ["16:30", "OUT"]]),
  ]
  // Open UKG exceptions nobody has fixed yet (DEC-041): Daniel (ava) forgot to clock out last Thursday, Priya forgot to clock in on d3.
  const thu = prev[3], avaOut = (st.punches.ava || []).filter(p => p.t.startsWith(thu) && p.type === "OUT").pop()
  if (avaOut) st.punches.ava = st.punches.ava.filter(p => p !== avaOut)
  st.punches.priya.push(...seedDay(d3, [["16:58", "OUT"]]))
  // Daniel (ava), last Friday: mirrors the UKG UAT test of 2026-11-20 (shift 08:00-16:00, only an Out punch at 16:00),
  // which UKG flagged as MISSED_IN_PUNCH anchored to the scheduled 08:00 start.
  const fri = prev[4]
  st.punches.ava = [...st.punches.ava.filter(p => !p.t.startsWith(fri)), ...seedDay(fri, [["16:00", "OUT"]])].sort((x, y) => x.t.localeCompare(y.t))
  const req = (id: string, emp: string, date: string, time: string, type: PunchType, reason: string, note: string, created: string, extra: Partial<MissedPunchRequest> = {}): MissedPunchRequest =>
    ({ id, emp, manager: "oliver", date, time, type, reason, note, status: "Submitted", created, ...extra })
  st.missedPunches = [
    req("MP-2041", "priya", d1, "07:58", "IN", "Device or network issue", "The kiosk at the venue was offline when I arrived.", `${d1} 17:10`),
    req("MP-2039", "marcus", d2, "16:45", "OUT", "Forgot to punch", "", `${d2} 18:02`),
    req("MP-2032", "marcus", d3, "12:00", "BRK_S", "Forgot to punch", "Lunch 12:00–12:30.", `${d3} 16:40`, { status: "Approved", decidedAt: `${d3} 17:15` }),
  ]
}

/** The most recent Friday up to today. */
const lastFriday = () => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 2) % 7)); return ymd(d) }

export function seedInbox(): InboxItem[] {
  const prev = periodDays(-1)
  const item = (emp: string, kind: InboxItem["kind"], key: string, vars: InboxItem["vars"], at: string, read = false): InboxItem =>
    ({ id: rid("n"), emp, kind, key, vars, at, read, emailed: false })
  return [
    item("ava", "timeoff", "ntTimeOffApproved", { type: "personalCare", start: prev[1], end: prev[1] }, `${prev[2]} 09:40`, true),
    // Weekly missed-punch check, Friday 5 p.m. local, to hourly employees and their manager (DEC-051).
    ...["ava"].map(e => item(e, "punch", "ntPunchWeekly", {}, `${lastFriday()} 17:00`, true)),
    item("oliver", "punch", "ntPunchWeeklyMgr", {}, `${lastFriday()} 17:00`, true),
    // One sample of each remaining catalog notification, so every preferences row has something in the demo.
    item("oliver", "timeoff", "ntTimeOffReminder", { who: "ava", type: "vacation", start: todayStr(), end: todayStr() }, `${todayStr()} 08:00`),
    item("ava", "timeoff", "ntTimeOffAuto", { type: "personalCare", start: prev[3], end: prev[3] }, `${prev[3]} 18:00`, true),
    item("oliver", "project", "ntHoursToApprove", { n: 3 }, `${todayStr()} 08:05`),
    item("ava", "project", "ntHoursApproved", { hours: 32, project: Object.values(PROJECTS)[0].name, week: prev[0] }, `${prev[4]} 16:20`, true),
    item("oliver", "punch", "ntPunchReminder", { n: 2 }, `${todayStr()} 09:00`),
    // Hour alerts go to the project lead only, per role, at the highest tier reached (DEC-053).
    ...visibleProjects("oliver").filter(c => isLead("oliver", c)).flatMap(c => rolesOf(projectPlan(c))
      .map(r => ({ r, pct: pctOf(r.actual, r.scoped) })).filter(x => alertTier(x.pct))
      .map(x => item("oliver", "project", "ntProjectHot", { name: x.r.role, pct: alertTier(x.pct), project: PROJECTS[c].name }, `${todayStr()} 08:15`))),
  ]
}

/** Saved state is kept only within the week it was seeded, so relative demo dates stay meaningful. */
export function load(): DemoState {
  try {
    const raw = localStorage.getItem(STORE_KEY)
    if (raw) {
      const s = JSON.parse(raw) as DemoState
      // Saved state that points at projects the current data no longer has (e.g. after the snapshot changes) is reseeded, not rendered.
      const known = (c: string | null | undefined) => !c || !!PROJECTS[c]
      const stale = s && (Object.values(s.grid || {}).some(w => Object.values(w).some(x => x.rows.some(r => !known(r.proj))))
        || Object.values(s.punches || {}).some(ps => ps.some(x => !known(x.proj))))
      if (s && s.v === 5 && s.seedWeek === periodKey(0) && !stale) {
        s.inbox ||= seedInbox()
        if (!s.missedPunches) seedMissedPunches(s)
        // Saved before the UKG leave snapshot was added: add the team's real leave once.
        if (!s.timeOff.requests.some(r => r.id.startsWith("UKG-"))) s.timeOff.requests.push(...ukgRequests())
        return s
      }
    }
  } catch {
    /* Private mode or corrupt data: fall back to a fresh seed. */
  }
  return seed()
}

export function persist(s: DemoState) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(s))
  } catch {
    /* Storage may be unavailable; the demo still runs in memory. */
  }
}

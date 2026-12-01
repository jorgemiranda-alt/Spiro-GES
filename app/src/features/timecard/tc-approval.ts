/* DEC-109 / DEC-110: the direct manager approves an hourly timecard on the timecard itself, per day or per pay period (UKG style).
   Approval marks the days; it does not lock them. Changes stay possible until the pay period is closed. */
import { PERSONAS, type PersonaId } from "@/data/reference-data"
import { nowTs, periodDays, todayStr } from "@/lib/dates"
import { notifyPerson } from "@/lib/notifications"
import { useDemo } from "@/store/store"
import type { DemoState } from "@/store/types"
import { managerOf } from "@/features/missed-punch/missed-punch-model"
import { isHourly } from "@/features/project-hours/hours-approval"

/** Pay periods the demo can show (WeekNav min -1, max 0). The demo treats one week as the pay period. */
export const PERIODS = [-1, 0] as const

const nameOf = (id: string) => PERSONAS[id as PersonaId]?.name || id

/** True when the signed-in manager may approve this employee: hourly direct reports only.
    Direct manager = the same rule as missed punch and time-off approvals (managerOf), not the UKG org chart level. */
export const canApprove = (s: DemoState, emp: string) =>
  !!s.actingAs && isHourly(emp) && managerOf(emp) === s.actingAs

/** Days of a period that can be approved: today and earlier. */
export const elapsed = (off: number) => periodDays(off).filter(d => d <= todayStr())

export const approvedOf = (s: DemoState, emp: string) => s.tcAppr[emp] || {}

/** Days the demo can show (both pay periods), from oldest. */
export const allDays = () => PERIODS.flatMap(periodDays)

/** Days between two dates, inclusive. A request covers the whole period, so future days count too:
    they can't be approved until they have passed, which keeps the request open until then. */
export const rangeDays = (start: string, end: string) => allDays().filter(d => d >= start && d <= end)

/** How many of a range's elapsed days carry an approval. */
export function rangeStatus(s: DemoState, emp: string, start: string, end: string) {
  const days = rangeDays(start, end), appr = approvedOf(s, emp)
  const done = days.filter(d => appr[d]).length
  return { done, total: days.length, full: days.length > 0 && done === days.length }
}

/** Approval of one pay period. */
export const periodStatus = (s: DemoState, emp: string, off: number) => {
  const days = periodDays(off)
  return rangeStatus(s, emp, days[0], days[6])
}

/** Hand-off from the approvals queue: the range the manager bar opens with. */
let preset: { from: string; to: string } | null = null
export const presetRange = (r: typeof preset) => { preset = r }
export const takePreset = () => { const r = preset; preset = null; return r }

/** Approves (or removes approval from) the given days and tells the employee. */
export function setApproval(emp: string, dates: string[], approve: boolean) {
  useDemo.getState().mutate(s => {
    const by = nameOf(s.actingAs || s.persona)
    const appr = (s.tcAppr[emp] ||= {})
    const changed = dates.filter(d => (approve ? !appr[d] && d <= todayStr() : !!appr[d]))
    if (!changed.length) return
    changed.forEach(d => (approve ? (appr[d] = by) : delete appr[d]))
    const start = changed[0], end = changed.at(-1)!
    s.audit.unshift({ ts: nowTs(), who: by, emp, what: `${approve ? "Approved" : "Removed approval from"} timecard`, detail: start === end ? start : `${start} to ${end}`, reason: "" })
    notifyPerson(s, emp, "tc_decision", approve ? "ntTcApproved" : "ntTcUnapproved", { who: by, start, end })
  })
}

/** The employee asks the direct manager to approve a range of days (a pay period or any dates). */
export function requestApproval(start: string, end: string) {
  useDemo.getState().mutate(s => {
    const emp = s.persona, name = nameOf(emp)
    const list = ((s.tcReqs ||= {})[emp] ||= [])
    // Asking again for the same dates refreshes the request instead of adding a duplicate.
    const i = list.findIndex(r => r.start === start && r.end === end)
    if (i >= 0) list.splice(i, 1)
    list.push({ start, end, at: nowTs() })
    notifyPerson(s, managerOf(emp) || "oliver", "tc_request", "ntTcRequested", { who: name, start, end })
    s.audit.unshift({ ts: nowTs(), who: name, emp, what: "Requested timecard approval", detail: start === end ? start : `${start} to ${end}`, reason: "" })
  })
}

/** The employee withdraws a pending request; it leaves the manager's queue and the manager is told. */
export function cancelRequest(start: string, end: string) {
  useDemo.getState().mutate(s => {
    const emp = s.persona, name = nameOf(emp), list = s.tcReqs?.[emp]
    const i = list?.findIndex(r => r.start === start && r.end === end) ?? -1
    if (!list || i < 0) return
    list.splice(i, 1)
    notifyPerson(s, managerOf(emp) || "oliver", "tc_request", "ntTcCancelled", { who: name, start, end })
    s.audit.unshift({ ts: nowTs(), who: name, emp, what: "Cancelled timecard approval request", detail: start === end ? start : `${start} to ${end}`, reason: "" })
  })
}

/** The manager declines a request, with the reason the employee will see. Approved days stay as they are. */
export function rejectRequest(emp: string, start: string, end: string, note: string) {
  useDemo.getState().mutate(s => {
    const r = s.tcReqs?.[emp]?.find(x => x.start === start && x.end === end)
    if (!r) return
    const by = nameOf(s.persona)
    Object.assign(r, { status: "rejected", note, by, decidedAt: nowTs() })
    notifyPerson(s, emp, "tc_decision", "ntTcRejected", { who: by, start, end, note })
    s.audit.unshift({ ts: nowTs(), who: by, emp, what: "Declined timecard approval request", detail: start === end ? start : `${start} to ${end}`, reason: note })
  })
}

/** The pay period (WeekNav offset) a date falls in. */
export const offOf = (d: string) => PERIODS.find(o => periodDays(o).includes(d)) ?? 0

/** Requests from the manager's direct reports, oldest first, with their approval progress. */
export function tcRequests(s: DemoState, mgr: string) {
  return Object.entries(s.tcReqs || {}).flatMap(([emp, list]) =>
    managerOf(emp) === mgr ? list.map(r => ({ emp, ...r, off: offOf(r.start), ...rangeStatus(s, emp, r.start, r.end) })) : [],
  ).sort((a, b) => a.at.localeCompare(b.at))
}

/** One employee's own requests, newest first. */
export const myRequests = (s: DemoState, emp: string) =>
  [...(s.tcReqs?.[emp] || [])].reverse().map(r => ({ ...r, ...rangeStatus(s, emp, r.start, r.end) }))

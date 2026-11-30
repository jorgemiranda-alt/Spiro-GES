/* DEC-070: hourly employees' project hours wait for the manager and approve themselves when nobody acts in time. Salaried hours are recorded without approval. */
import type { Draft } from "immer"
import { PERSONAS, PROJECTS, type PersonaId } from "@/data/reference-data"
import { nowTs, periodDays, periodDaysFrom, periodKey } from "@/lib/dates"
import { HOURS_AUTO_DAYS, autoDue } from "@/lib/hours-rule"
import { notifyPerson } from "@/lib/notifications"
import { useDemo } from "@/store/store"
import type { Approval, DemoState } from "@/store/types"

/** Off (DEC-109): hourly hours will be approved on the timecard, per visible period, by the direct manager. Flip to true to bring the per-line flow back. */
export const HOURS_APPROVAL = false

/** Only hourly employees' project hours go through approval; salaried hours are recorded as is. */
export const isHourly = (emp: string) => PERSONAS[emp as PersonaId]?.type !== "salary"

/** The manager's queue: hourly hours from other people. */
export const hoursQueue = (s: DemoState) => s.approvals.filter(a => a.emp !== s.persona && isHourly(a.emp))

/** The day a single-day request is for. */
const reqDate = (a: Approval) => periodDaysFrom(a.period)[a.days.findIndex(h => h > 0)] || a.period

function settle(s: Draft<DemoState>, a: Approval, status: "Approved" | "Rejected", note: string, by: string | null) {
  a.status = status
  a.note = note
  a.auto = !by
  // The employee's grid line follows the decision.
  for (const w of Object.values(s.grid[a.emp] || {})) {
    const r = w.rows.find(x => x.id === a.rowId)
    if (r) Object.assign(r, { status, note, auto: !by })
  }
  s.audit.unshift({ ts: nowTs(), who: by || "System", emp: a.emp, what: `${by ? status : "Auto-approved"} ${a.hours} h on ${a.proj}${a.task ? ` / ${a.task}` : ""}`, detail: `Week of ${a.period}${by ? "" : ` · no decision within ${HOURS_AUTO_DAYS} business days`}`, reason: note })
  const req = a.src === "Request" // a one-day request names its day, not the week
  const key = status === "Rejected" ? "Rejected" : by ? "Approved" : "AutoApproved"
  notifyPerson(s, a.emp, "ph_decision", (req ? "ntReq" : "ntHours") + key, { hours: a.hours, project: PROJECTS[a.proj]?.name || a.proj, week: a.period, date: reqDate(a), note })
}

export function decideHours(id: string, approve: boolean, note = "") {
  useDemo.getState().mutate(s => {
    const a = s.approvals.find(x => x.id === id)
    if (a?.status === "Pending") settle(s, a, approve ? "Approved" : "Rejected", note, PERSONAS[s.persona as PersonaId]?.name || s.persona)
  })
}

/** Approves pending hours whose deadline has passed. Returns true when anything changed. */
export function applyHoursRules(at = Date.now()) {
  const due = (a: Approval) => isHourly(a.emp) && a.status === "Pending" && !!a.due && new Date(a.due).getTime() <= at
  if (!useDemo.getState().s.approvals.some(due)) return false
  useDemo.getState().mutate(s => s.approvals.forEach(a => { if (due(a)) settle(s, a, "Approved", "", null) }))
  return true
}

/** An hourly employee asks for hours on one project and day; the manager approves or refuses (DEC-070, DEC-074). */
export function requestProjectHours(r: { proj: string; task: string; date: string; hours: number; reason: string }) {
  useDemo.getState().mutate(s => {
    const emp = s.persona, dates = periodDays(s.period), days = dates.map(d => (d === r.date ? r.hours : 0))
    const name = PERSONAS[emp as PersonaId].name
    s.approvals.push({ id: `a${++s.seq}`, emp, empName: name, period: periodKey(s.period), proj: r.proj, task: r.task, days, hours: r.hours, src: "Request", status: "Pending", note: "", reason: r.reason, edited: null, rowId: null, due: autoDue() })
    notifyPerson(s, PROJECTS[r.proj]?.approver || "oliver", "ph_approve", "ntHoursRequested", { who: name, hours: r.hours, project: PROJECTS[r.proj]?.name || r.proj, date: r.date })
    s.audit.unshift({ ts: nowTs(), who: name, emp, what: `Requested ${r.hours} h on ${r.proj}${r.task ? ` / ${r.task}` : ""}`, detail: r.date, reason: r.reason })
  })
}

/* Project-level leave visibility (EMEA-05). Persona leave comes from the demo's time-off requests;
   other project members get a few synthetic absences so the dashboard and booking warning show overlaps.
   Spiro has not decided who may see colleagues' leave: the Demo settings option switches between the two proposals. */
import { PERSONAS, PROJECTS, type PersonaId } from "@/data/reference-data"
import { projectPlan, visibleProjects, type TeamMember } from "@/data/project-plans"
import { addDays, todayStr, ymd } from "@/lib/dates"
import { clashes, workdaysFrom, type Absence } from "@/lib/leave-overlap"
import type { TimeOffRequest } from "@/store/types"

export type LeaveVisibility = "leads" | "project"

// [who, first day, last day (days from today), status]. Several overlap the personas' own requests in time-off.ts.
const COLLEAGUES: [string, number, number, Absence["status"]][] = [
  ["daniel", 15, 17, "Approved"], ["grace", 22, 23, "Submitted"],
  ["hannah", 9, 10, "Approved"], ["tom", 8, 8, "Approved"], ["sophie", 24, 28, "Approved"],
  ["mia", 9, 10, "Approved"], ["felix", 20, 21, "Submitted"], ["jonas", 2, 3, "Approved"],
  ["000111336", 15, 17, "Approved"], ["000095047", 22, 23, "Submitted"], ["000094682", 24, 28, "Approved"],
  ["000107681", 4, 5, "Approved"], ["000079449", 11, 11, "Submitted"], ["004009897", 18, 22, "Approved"],
  ["jan", 12, 12, "Approved"], ["piotr", 18, 19, "Approved"], ["ola", 25, 26, "Submitted"],
]

export function allAbsences(requests: TimeOffRequest[]): Absence[] {
  const day = (n: number) => ymd(addDays(new Date(), n))
  return [
    ...requests
      .filter(r => r.status === "Approved" || r.status === "Submitted")
      .map(r => ({ who: r.emp, start: r.start, end: r.end, status: r.status as Absence["status"] })),
    ...COLLEAGUES.map(([who, s, e, status]) => ({ who, start: day(s), end: day(e), status })),
  ]
}

/** Managers and the project's approver count as project leads. */
export const isLead = (persona: string, code: string) =>
  PERSONAS[persona as PersonaId]?.type === "approver" || PROJECTS[code]?.approver === persona

export const teamOf = (code: string): TeamMember[] => projectPlan(code).team.map(m => m.member)

export interface Clash extends Absence { member: TeamMember; projects: string[] }

/** Colleagues on the persona's own projects who are off during start..end, with the projects they share. */
export function bookingClashes(persona: string, requests: TimeOffRequest[], start: string, end: string): Clash[] {
  const codes = visibleProjects(persona).filter(c => teamOf(c).some(m => m.id === persona))
  const shared = new Map<string, { member: TeamMember; projects: string[] }>()
  for (const c of codes) for (const m of teamOf(c)) {
    if (m.id === persona) continue
    const entry = shared.get(m.id) || { member: m, projects: [] }
    entry.projects.push(c)
    shared.set(m.id, entry)
  }
  return clashes(allAbsences(requests), new Set(shared.keys()), persona, start, end).map(a => ({ ...a, ...shared.get(a.who)! }))
}

export const DAYS = 30 // six working weeks

/** People away in the next six weeks, as the viewer may see them. */
export function awayCount(code: string, persona: string, requests: TimeOffRequest[], mode: LeaveVisibility) {
  const { abs, rows, others } = away(code, persona, requests, mode)
  return rows.filter(m => abs.some(a => a.who === m.id)).length + new Set(others.map(a => a.who)).size
}

export function away(code: string, persona: string, requests: TimeOffRequest[], mode: LeaveVisibility) {
  const days = workdaysFrom(todayStr(), DAYS)
  const team = teamOf(code)
  const ids = new Set(team.map(m => m.id))
  const abs = allAbsences(requests).filter(a => ids.has(a.who) && a.start <= days[DAYS - 1] && days[0] <= a.end)
  const names = mode === "project" || isLead(persona, code)
  // The whole visible team, people with time off first (Jorge 2026-11-26), so leads see who is available too.
  const off = (m: TeamMember) => abs.some(a => a.who === m.id) ? 0 : 1
  const rows = team.filter(m => names || m.id === persona).sort((a, b) => off(a) - off(b))
  const others = names ? [] : abs.filter(a => a.who !== persona)
  return { days, abs, rows, others, names }
}


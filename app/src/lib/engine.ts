/* Punch, timecard and project-hours rules, ported from the original prototype as pure functions. */
import { DEMO_TASKS, ELIGIBLE_STAGES, HOLIDAYS, LABOR, PERSONAS, PROJECTS, laborTaskName, type LaborDefaults, type PersonaId } from "@/data/reference-data"
import { hm, mins, parseYmd, periodDays, periodKey, todayStr, tsDate, tsTime } from "./dates"
import type { DemoState, GridWeek, Labor, ModernEntry, Punch } from "@/store/types"
import { member, projectPlan, type ProjectPlan } from "@/data/project-plans"

export const HIDE_AHEAD_DAYS = 14

export const laborDefaults = (emp: string): Partial<LaborDefaults> => LABOR.byPersona[emp] || {}
export const laborKey = (l?: Partial<Labor> | null) => [l?.project || "", l?.task || "", l?.tc || "", l?.func || ""].join("|")
export function laborParts(l?: Partial<Labor> | null) {
  const cat = l && LABOR.opts.proj.find(x => x.v === l.project)
  return {
    title: [cat ? cat.l : l?.project || "", laborTaskName(l?.task)].filter(Boolean).join(" · ") || "—",
    detail: [l?.tc, l?.func].filter(Boolean).join(" · "),
  }
}
export const laborText = (l?: Labor | null) =>
  l ? [LABOR.opts.proj.find(x => x.v === l.project)?.l || l.project, laborTaskName(l.task), l.tc, l.func].filter(Boolean).join(" · ") : ""

/** Active projects assigned in Odoo, plus any the employee added from the catalog. */
export const assigned = (s: DemoState, emp: string) =>
  [...new Set([...(PERSONAS[emp as PersonaId]?.projects || []), ...(s.odooAssignments[emp] || [])])].filter(c => PROJECTS[c]?.active)

export function isHidden(s: DemoState, emp: string, code: string) {
  const ov = s.hidden[emp]?.[code]
  if (ov !== undefined) return ov
  const p = PROJECTS[code]
  return !p.active || (p.startIn || 0) > HIDE_AHEAD_DAYS
}
export const hiddenCount = (s: DemoState, emp: string) => assigned(s, emp).filter(c => isHidden(s, emp, c)).length
export function isPunchOdooHidden(s: DemoState, emp: string, code: string) {
  const ov = s.punchOdooHidden[emp]?.[code]
  if (ov !== undefined) return ov
  const p = PROJECTS[code]
  return !p || !p.active || (p.startIn || 0) > HIDE_AHEAD_DAYS
}
export function startNote(code: string) {
  const d = PROJECTS[code].startIn || 0
  const p = PROJECTS[code]
  return !p.active ? (p.stage === "Closed" ? "Completed" : `${p.stage} · not open for hours`)
    : p.closedFrom ? `${p.stage} since ${p.closedFrom} · closed for hours from then` : d > 0 ? `Starts in ${d} days` : ""
}

/** False on and after the day the project left an eligible stage (DEC-046). */
export const openOn = (code: string, day: string) => { const p = PROJECTS[code]; return !p?.closedFrom || day < p.closedFrom }

export function validateProject(s: DemoState, emp: string, code: string) {
  const pr = PROJECTS[code]
  if (!pr) return `${code} is not a Spiro project code. Scan again or ask your supervisor.`
  if (!pr.active) return pr.stage === "Closed" ? `${code} is closed. Select an active assigned project.`
    : `${code} is in Odoo stage "${pr.stage}". Hours are allowed only in ${ELIGIBLE_STAGES.join(", ")}.`
  if (!openOn(code, todayStr())) return `${code} moved to Odoo stage "${pr.stage}" on ${pr.closedFrom}. Hours are allowed only in ${ELIGIBLE_STAGES.join(", ")}.`
  if (!assigned(s, emp).includes(code)) return `${code} is not assigned to you. Select an active assigned project.`
  return null
}

export const dayPunches = (s: DemoState, emp: string, date: string) =>
  (s.punches[emp] || []).filter(p => tsDate(p.t) === date).sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : 0))

export type LiveStatus = "out" | "in" | "brk"
export interface LiveState {
  st: LiveStatus
  proj: string | null
  task: string | null
  labor: Labor | null
  since: string | null
  last?: Punch
  /** Start of an open shift that passed MAX_OPEN_SHIFT_H with no Punch Out. */
  staleSince?: string
  /** Start of the open shift (date + time). */
  startTs?: string
}

/** No schedules, so an open shift is closed by age, not by midnight. Matches the UKG hourly punch rule
    "Missed out 24hr" (max shift 24.5 h): a later punch pairs as the Out, past it UKG flags MISSED_OUT_PUNCH (A-121 test 11-30). */
export const MAX_OPEN_SHIFT_H = 24.5 // ponytail: one global cap; read the employee's punch rule if they differ (salaried 17 h)
/** Past this an open shift is probably a forgotten Punch Out: UKG would pair the next punch as one long shift. */
export const LONG_SHIFT_H = 12

export function liveState(s: DemoState, emp: string): LiveState {
  const ps = [...(s.punches[emp] || [])].sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : 0))
  let st: LiveStatus = "out", proj: string | null = null, task: string | null = null, labor: Labor | null = null, startTs: string | null = null
  for (const p of ps) {
    if (p.type === "IN" || p.type === "XFER") {
      if (p.type === "IN" || st === "out") startTs = p.t
      st = "in"; proj = p.proj; task = p.task; labor = p.labor || labor
    } else if (p.type === "BRK_S") st = "brk"
    else if (p.type === "BRK_E") st = "in"
    else if (p.type === "OUT") { st = "out"; startTs = null }
  }
  const last = ps[ps.length - 1]
  // Forgot to punch out: past the cap the button resets to Punch In and the open shift is flagged.
  if (st !== "out" && startTs && (Date.now() - new Date(startTs.replace(" ", "T")).getTime()) / 3.6e6 > MAX_OPEN_SHIFT_H) {
    return { st: "out", proj: null, task: null, labor: null, since: null, last, staleSince: startTs }
  }
  return { st, proj, task, labor, since: startTs ? tsTime(startTs) : null, last, startTs: startTs || undefined }
}

export interface SegEnd { t: string; kind: string; p: Punch }
export interface Segment {
  in: SegEnd
  out?: SegEnd
  proj: string | null
  task: string | null
  labor: Labor | null
  hours: number
  live?: boolean
  missing?: boolean
  /** Out punch with no in before it (MISSED_IN_PUNCH): in and out both point at the out punch. */
  missingIn?: boolean
}
export type ExceptionCode = "SHORT_BREAK" | "MISSED_IN_PUNCH" | "MISSED_OUT_PUNCH" | "LATE_IN" | "EARLY_OUT" | "UNSCHEDULED" | "UNEXCUSED_ABSENCE"
export interface DayException { code: ExceptionCode; label: string; sev: "warn" | "err"; pid?: string; msg: string }
export interface Day {
  date: string
  segs: Segment[]
  exc: DayException[]
  daily: number
  cum: number
  sched: { start: string; end: string; brk: number } | null
  /** Paycode edits on the day: holidays and approved leave (DEC-118). Their hours count in the cumulative total, not in `daily`. */
  edits: PaycodeEdit[]
}

/** A UKG paycode edit: hours paid under a non-worked paycode (Holiday, PTO, Sick...). */
export interface PaycodeEdit { code: string; label: string; hours: number; holiday?: boolean; paycode?: string; /** Set on a pay code edit a manager added on the timecard. */ id?: string }
/** UKG paycode names as they come on the paycode edit (UAT 2026-11-26). ponytail: US names only; the sync reads them per edit. */
const UKG_PAYCODE: Record<string, string> = { Holiday: "0222-HOL PAID HRS", vacation: "0250-Vacation" }

export const holidayOn = (emp: string, date: string) => HOLIDAYS[PERSONAS[emp as PersonaId]?.country || "US"]?.[date]

/** Holidays and approved leave on a date, the way UKG shows them as paycode edits.
    Weekends only get leave a request names on its own (a one-day request), and holidays that fall on a weekday. */
export function paycodeEdits(s: DemoState, emp: string, date: string): PaycodeEdit[] {
  const weekend = [0, 6].includes(parseYmd(date).getDay())
  const hol = holidayOn(emp, date)
  const out: PaycodeEdit[] = hol && !weekend ? [{ code: "Holiday", label: hol, hours: 8, holiday: true, paycode: UKG_PAYCODE.Holiday }] : []
  for (const r of s.timeOff?.requests || []) {
    if (r.emp !== emp || r.status !== "Approved" || date < r.start || date > r.end || (weekend && r.start !== r.end) || hol) continue
    out.push({ code: r.type, label: r.type, paycode: UKG_PAYCODE[r.type], hours: r.duration === "Hours" ? Number(r.hours || 0) : r.duration === "Full Day" ? 8 : 4 })
  }
  const mine = (s.pcEdits?.[emp] || []).filter(e => e.date === date), replaced = new Set(mine.map(e => e.replaces))
  // ponytail: a removed holiday/leave row is a hidden 0-hour replacement, so it cannot be restored from the grid; add an undo if managers ask.
  for (const e of mine) if (e.hours || !e.replaces) out.push({ code: e.paycode, label: e.paycode, paycode: e.paycode, hours: e.hours, id: e.id })
  return out.filter(e => e.id || !replaced.has(e.code))
}

/** I18N keys for each exception code. */
const EXC_LABEL: Record<ExceptionCode, string> = {
  SHORT_BREAK: "shortBrk", MISSED_IN_PUNCH: "missedIn", MISSED_OUT_PUNCH: "missed", LATE_IN: "late", EARLY_OUT: "early", UNSCHEDULED: "unsched", UNEXCUSED_ABSENCE: "absent",
}

/** UKG-style segments and exceptions for one day. */
export function buildDay(s: DemoState, emp: string, date: string): Day {
  const P = PERSONAS[emp as PersonaId], ps = dayPunches(s, emp, date), segs: Segment[] = [], exc: DayException[] = []
  let open: Segment | null = null, lastProj: string | null = null, lastTask: string | null = null, lastLabor: Labor | null = null
  let brkStart: string | null = null, firstIn: string | null = null, lastOut: string | null = null
  const add = (code: ExceptionCode, sev: "warn" | "err", msg: string, pid?: string) => exc.push({ code, label: EXC_LABEL[code], sev, msg, pid })
  const close = (p: Punch, kind: string) => {
    if (!open) return
    open.out = { t: tsTime(p.t), kind, p }
    open.hours = (mins(open.out.t) - mins(open.in.t)) / 60
    segs.push(open)
    open = null
  }
  for (const p of ps) {
    const t = tsTime(p.t)
    // A break or out punch with nothing open before it: the in punch is missing.
    if (!open && !firstIn && !brkStart && (p.type === "OUT" || p.type === "BRK_S")) {
      add("MISSED_IN_PUNCH", "err", "No in punch recorded", p.id)
      segs.push({ in: { t, kind: "In", p }, out: { t, kind: p.type === "OUT" ? "Out" : "Break", p }, proj: p.proj, task: p.task, labor: p.labor || null, hours: 0, missingIn: true })
    }
    if (p.type === "IN") {
      if (open) close(p, "Out")
      open = { in: { t, kind: "In", p }, proj: p.proj, task: p.task, labor: p.labor || null, hours: 0 }
      lastProj = p.proj; lastTask = p.task; lastLabor = p.labor || null
      firstIn ||= t
    } else if (p.type === "XFER") {
      if (open) close(p, "Transfer")
      lastLabor = p.labor || lastLabor
      open = { in: { t, kind: "Transfer", p }, proj: p.proj, task: p.task, labor: lastLabor, hours: 0 }
      lastProj = p.proj; lastTask = p.task
      firstIn ||= t
    } else if (p.type === "BRK_S") {
      close(p, "Break")
      brkStart = t
    } else if (p.type === "BRK_E") {
      if (brkStart && P?.sched && mins(t) - mins(brkStart) < P.sched.brk)
        add("SHORT_BREAK", "warn", `Break ${mins(t) - mins(brkStart)} min (minimum ${P.sched.brk})`, p.id)
      brkStart = null
      open = { in: { t, kind: "Break end", p }, proj: lastProj, task: lastTask, labor: lastLabor, hours: 0 }
    } else if (p.type === "OUT") {
      close(p, "Out")
      lastOut = t
    }
  }
  const isToday = date === todayStr(), past = date < todayStr()
  const pending = open as Segment | null
  if (pending) {
    if (isToday) {
      pending.live = true
      pending.hours = Math.max(0, (mins(hm(new Date())) - mins(pending.in.t)) / 60)
      segs.push(pending)
    } else {
      pending.missing = true
      pending.hours = 0
      segs.push(pending)
      add("MISSED_OUT_PUNCH", "err", "No out punch recorded")
    }
  }
  const dow = parseYmd(date).getDay(), sched = P?.sched && P.sched.days.includes(dow) ? P.sched : null
  if (sched && firstIn && mins(firstIn) > mins(sched.start) + 5)
    add("LATE_IN", "warn", `In at ${firstIn}, scheduled ${sched.start}`, ps.find(p => p.type === "IN" || p.type === "XFER")?.id)
  if (sched && lastOut && !pending && mins(lastOut) < mins(sched.end) - 5)
    add("EARLY_OUT", "warn", `Out at ${lastOut}, scheduled ${sched.end}`, [...ps].reverse().find(p => p.type === "OUT")?.id)
  if (!sched && ps.length) add("UNSCHEDULED", "warn", "Worked on a day with no schedule")
  const edits = paycodeEdits(s, emp, date)
  if (sched && !ps.length && past && !edits.length) add("UNEXCUSED_ABSENCE", "err", "Scheduled but no punches")
  const daily = segs.reduce((a, x) => a + (x.hours || 0), 0)
  return { date, segs, exc, daily, cum: 0, sched, edits }
}

/** A missed-punch exception UKG reports on a past day that has no fix requested or approved yet (DEC-041). */
export interface PunchGap { emp: string; date: string; code: "MISSED_IN_PUNCH" | "MISSED_OUT_PUNCH"; type: "IN" | "OUT"; near: string }

/** Open missed-punch exceptions for one employee over the previous and current period, up to yesterday.
    ponytail: reads the demo's own exceptions; the real sync reads UKG timecard EXCEPTIONS for a rolling window. */
export function punchGaps(s: DemoState, emp: string): PunchGap[] {
  const today = todayStr()
  return [...periodDays(-1), ...periodDays(0)].filter(d => d < today).flatMap(date => {
    const ps = dayPunches(s, emp, date)
    return buildDay(s, emp, date).exc.flatMap((e): PunchGap[] => {
      if (e.code !== "MISSED_IN_PUNCH" && e.code !== "MISSED_OUT_PUNCH") return []
      const out = e.code === "MISSED_OUT_PUNCH"
      // The punch the fix has to fit around: the last one before a missing out, the first one after a missing in.
      const near = out ? [...ps].reverse().find(p => p.type !== "OUT") : ps[0]
      return [{ emp, date, code: e.code, type: out ? "OUT" : "IN", near: near ? tsTime(near.t) : "" }]
    })
  }).filter(g => !(s.missedPunches || []).some(r => r.emp === emp && r.date === g.date && r.type === g.type && (r.status === "Submitted" || r.status === "Approved")))
}

export const buildPeriod = (s: DemoState, emp: string, off: number) => buildDays(s, emp, periodDays(off))

export function buildDays(s: DemoState, emp: string, dates: string[]): Day[] {
  let cum = 0
  return dates.map(d => {
    const b = buildDay(s, emp, d)
    cum += b.daily + b.edits.reduce((a, e) => a + e.hours, 0)
    b.cum = cum
    return b
  })
}

/* ---------- Project hours grid ---------- */

export const num = (v: string | number | null | undefined) => {
  if (v === "" || v == null) return 0
  const n = Number(String(v).trim().replace(",", "."))
  return Number.isNaN(n) ? NaN : n
}

/** Tasks assigned to this employee on a project (DEC-016: employees pick only tasks assigned through Odoo).
 * ponytail: UAT has no Odoo task assignments yet (C-01), so the demo assigns a stable sample subset per person; swap for the Odoo assignment feed. */
export function tasksFor(emp: string, code: string): string[] {
  const p = PROJECTS[code]
  if (!p) return []
  if (DEMO_TASKS[`${emp}|${code}`]) return DEMO_TASKS[`${emp}|${code}`]
  if (p.nonBill || p.tasks.length <= 2) return p.tasks
  const h = (t: string) => [...`${emp}|${code}|${t}`].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
  const mine = p.tasks.filter(t => h(t) % 3 === 0)
  return mine.length ? mine : [p.tasks.reduce((a, b) => (h(a) <= h(b) ? a : b))]
}

/** The week's grid, auto-populated from visible assignments the first time it is opened (GR-02). */
export function gridWeekOf(s: DemoState, emp: string, off: number): GridWeek {
  return s.grid[emp]?.[periodKey(off)] ?? {
    rows: assigned(s, emp).filter(c => !isHidden(s, emp, c)).map(c => ({
      id: `auto-${c}`, proj: c, task: PROJECTS[c].taskReq ? "" : tasksFor(emp, c)[0], h: Array(7).fill(""),
      status: "Draft" as const, note: "", archived: false,
    })),
    auto: true,
  }
}

export interface GridValidation {
  errs: string[]
  bad: Set<string>
  badTask: Set<string>
  dayBad: Set<number>
  dayTot: number[]
}

export function gridValidate(g: GridWeek, strict: boolean, days: string[], dayLabel: (d: string) => string): GridValidation {
  const errs: string[] = [], bad = new Set<string>(), badTask = new Set<string>(), dayBad = new Set<number>()
  const dayTot = Array(7).fill(0) as number[]
  g.rows.filter(r => !r.archived).forEach(r => {
    r.h.forEach((v, i) => {
      const n = num(v)
      if (v !== "" && (Number.isNaN(n) || n < 0)) {
        bad.add(`${r.id}:${i}`)
        errs.push(`${r.proj}: "${v}" is not a valid number of hours.`)
      } else if (v !== "" && !/^\d+([.,]\d{1,2})?$/.test(String(v).trim())) {
        bad.add(`${r.id}:${i}`)
        errs.push(`${r.proj}: use at most 2 decimals.`)
      } else dayTot[i] += n || 0
    })
    const rt = r.h.reduce((a, v) => a + (num(v) || 0), 0)
    if (strict && rt > 0 && PROJECTS[r.proj].taskReq && !r.task && r.status !== "Approved") {
      badTask.add(r.id)
      errs.push(`${r.proj} needs a task. Choose one before submitting.`)
    }
  })
  dayTot.forEach((v, i) => {
    if (v > 24) {
      dayBad.add(i)
      errs.push(`${dayLabel(days[i])}: day total cannot exceed 24 hours.`)
    }
  })
  return { errs: [...new Set(errs)], bad, badTask, dayBad, dayTot }
}

export const rowTotal = (h: string[]) => h.reduce((a, x) => a + (num(x) || 0), 0)

/* ---------- Project estimates ---------- */

/** Project hours entered in this demo session, by person and task. Approved and salaried hours count as actual. */
export interface LiveHours { emp: string; name: string; task: string; hours: number; pending: boolean }
export function liveHours(s: DemoState, code: string): LiveHours[] {
  const out: LiveHours[] = s.approvals.filter(a => a.proj === code && (a.status === "Approved" || a.status === "Pending"))
    .map(a => ({ emp: a.emp, name: a.empName, task: a.task, hours: a.hours, pending: a.status === "Pending" }))
  for (const [emp, weeks] of Object.entries(s.grid)) for (const w of Object.values(weeks)) for (const r of w.rows) {
    if (!r.live || r.proj !== code || r.status !== "Recorded") continue
    out.push({ emp, name: PERSONAS[emp as PersonaId]?.name ?? emp, task: r.task, hours: r.h.reduce((a, h) => a + (num(h) || 0), 0), pending: false })
  }
  // Punched time on the project: a closed segment with a punch made in this session is in UKG as actual hours.
  for (const [emp, ps] of Object.entries(s.punches)) {
    const dates = [...new Set(ps.filter(p => p.sync !== "seed").map(p => p.t.slice(0, 10)))]
    for (const d of dates) for (const seg of buildDay(s, emp, d).segs) {
      if (seg.proj !== code || !seg.out || !seg.hours || (seg.in.p.sync === "seed" && seg.out.p.sync === "seed")) continue
      out.push({ emp, name: PERSONAS[emp as PersonaId]?.name ?? emp, task: seg.task || "", hours: seg.hours, pending: false })
    }
  }
  return out
}

export function burn(s: DemoState, code: string) {
  const p = PROJECTS[code], live = liveHours(s, code)
  const used = p.used + live.filter(x => !x.pending).reduce((a, x) => a + x.hours, 0)
  const pend = live.filter(x => x.pending).reduce((a, x) => a + x.hours, 0)
  return { est: p.est, used, pend, pct: p.est ? (used / p.est) * 100 : 0 }
}

/** The dashboard plan with this session's actual hours added to the person and task they were entered for. */
export function livePlan(s: DemoState, code: string): ProjectPlan & { pending: number } {
  const plan: ProjectPlan = structuredClone(projectPlan(code))
  const live = liveHours(s, code)
  for (const x of live.filter(x => !x.pending && x.hours)) {
    const task = plan.tasks.find(t => t.name === x.task) || plan.tasks[0]
    if (!task) break
    const sub = task.subtasks.find(st => st.people.some(a => a.member === x.emp)) || task.subtasks[0]
    const a = sub.people.find(a => a.member === x.emp)
    if (a) a.actual += x.hours
    else sub.people.push({ member: x.emp, scoped: 0, actual: x.hours })
    sub.actual += x.hours; task.actual += x.hours; plan.actual += x.hours
    const m = plan.team.find(m => m.member.id === x.emp)
    if (m) m.actual += x.hours
    else plan.team.push({ member: { ...member(x.emp), name: x.name }, scoped: 0, actual: x.hours })
  }
  return { ...plan, pending: live.filter(x => x.pending).reduce((a, x) => a + x.hours, 0) }
}

/* ---------- Modern hourly timecard ---------- */

/** Project codes worked on a day, in the order they first appear. */
export function projectsOnDay(day: Day) {
  return [...new Set(day.segs.map(x => x.proj).filter((p): p is string => !!p))]
}

/** Start, end and break for one project on one day, derived from punches when nothing was typed. */
export function derivedEntry(day: Day, code: string): ModernEntry {
  const segs = day.segs.filter(x => x.proj === code && !x.missing)
  if (!segs.length) return { start: "", end: "", brk: "", show: true }
  const start = segs[0].in.t
  const lastSeg = segs[segs.length - 1]
  const end = lastSeg.out?.t || (lastSeg.live ? hm(new Date()) : "")
  const worked = segs.reduce((a, x) => a + x.hours * 60, 0)
  const span = end ? mins(end) - mins(start) : 0
  const brk = end ? Math.max(0, Math.round(span - worked)) : 0
  return { start, end, brk: brk ? `${Math.floor(brk / 60)}:${String(brk % 60).padStart(2, "0")}` : "0:00", show: true }
}

/** Break is entered as "H:MM" (or plain minutes). Returns minutes, or NaN when unreadable. */
export function breakMinutes(v: string) {
  const s = v.trim()
  if (!s) return 0
  if (/^\d+$/.test(s)) return Number(s)
  const m = /^(\d+):([0-5]\d)$/.exec(s)
  return m ? Number(m[1]) * 60 + Number(m[2]) : NaN
}

/** Hours for a Start/End/Break entry, or null when the entry is incomplete or invalid. */
export function entryHours(e: Pick<ModernEntry, "start" | "end" | "brk">) {
  if (!/^\d{2}:\d{2}$/.test(e.start) || !/^\d{2}:\d{2}$/.test(e.end)) return null
  const b = breakMinutes(e.brk)
  if (Number.isNaN(b)) return null
  const worked = mins(e.end) - mins(e.start) - b
  return worked > 0 ? worked / 60 : null
}

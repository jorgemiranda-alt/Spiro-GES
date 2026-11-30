/* ---------- Project plans (Odoo Project → Task → Subtask, UKG actuals) ----------
   Ava's and Maya's projects are UAT Odoo projects: name, dates, tasks (order line descriptions) and
   subtasks (their order lines) are real. The persona's actual hours are real UKG where UAT has them; colleagues
   and budgets are sample (see BUDGET_SAMPLE). */
import { ORG } from "@/data/org.generated"
import { DEMO_TASKS, JOSEPH_MORE, ODOO_DETAILS, PERSONAS, PFIZER, PROJECTS } from "@/data/reference-data"

export interface TeamMember { id: string; name: string; initials: string; role: string }
export interface Assignment { member: string; scoped: number; actual: number }
export interface Subtask { id: string; name: string; budget: number; actual: number; people: Assignment[] }
export interface PlanTask { id: string; name: string; budget: number; actual: number; subtasks: Subtask[] }
export interface MemberTotals { member: TeamMember; scoped: number; actual: number }
export interface ProjectPlan { code: string; budget: number; actual: number; tasks: PlanTask[]; team: MemberTotals[] }

const PEOPLE: Record<string, [string, string]> = {
  priya: ["Priya Shah", "Booth Technician"], marcus: ["Marcus Lee", "Graphic Designer"], daniel: ["Ryan Ortiz", PERSONAS.maya.role],
  grace: ["Grace Kim", "Account Executive"], mia: ["Mia Hoffmann", "Stand Builder"], felix: ["Felix Braun", "Electrician"],
  jonas: ["Jonas Richter", "Warehouse Lead"], jan: ["Jan Nowak", "Install Technician"], ola: ["Ola Wiśniewska", "Detailer"],
  piotr: ["Piotr Zieliński", "Site Supervisor"], hannah: ["Hannah Price", "Strategist"], tom: ["Tom Ellis", "Designer"],
  sophie: ["Sophie Turner", "Account Director"],
}
/** Which UKG job titles work each kind of Odoo task line on the persona projects; a task matching no rule is open to anyone. */
const TASK_ROLES: [RegExp, string[]][] = [
  [/Pull and Prep|Warehouse/i, [PERSONAS.ava.role, "Spiro Senior Detailer"]],
  [/Account Serv|ACCTSERV/i, [PERSONAS.maya.role, "Strategic Project Manager", "Spiro Strategic Manager Operations"]],
  [/Custom Development/i, ["Production Foreman", "Carpenter CNC Lead"]],
  [/Design|counter/i, ["Spiro Graphics Project Manager", "Graphics Layout Specialist", "Graphics Layout Lead"]],
  [/Electrical|ELEC|Audio Visual/i, ["Spiro Senior Operations Coordinator", "Spiro Operation Coordinator"]],
]

/** Sample colleagues next to each persona; the first two of each persona's Odoo projects go on the dashboard. */
const COLLEAGUES: Record<string, string[]> = {
  ava: ["priya", "marcus", "daniel", "grace"], maya: ["tom", "sophie", "hannah"],
}
/** Everyone who bills time to each project; the persona is listed first. */
const TEAMS: Record<string, string[]> = {
  // Sample projects with no persona on them: the people whose hours wait in the approval queue (store/seed.ts).
  "PRJ-4821": ["priya", "daniel", "grace"], "PRJ-4908": ["marcus", "mia", "felix"],
  "PL-8804": ["jan", "ola", "piotr"], "PL-8810": ["jan", "jonas"],
}
// Persona projects are staffed with real UKG employees (person numbers, Spiro UAT roster), picked by UKG job title to fit each
// Odoo task line (Jorge 2026-11-26). Names come from ORG: real only in the local build, generated in the public one.
// Pfizer projects (over 100 h): Daniel, Joseph on ASCO, and several people per role; anyone whose role fits no task drops off.
for (const c of PERSONAS.ava.projects) TEAMS[c] = ["ava", c === PFIZER ? "000063548" : "000098170", ...(c === PFIZER ? ["000098170", "maya"] : []), "000111336", "000095047", "000079449", "000108517", "000107681", "000134061"]
// Joseph's larger projects: him plus several people per role (detailers only stay where Odoo has Warehouse Services).
for (const c of Object.keys(JOSEPH_MORE)) TEAMS[c] = ["maya", "000111336", "000095047", "000107681", "000134061", "000079449", "000108517", "000063548", "000098170"]
// AVMA and Novartis: everyone whose role fits a task works it, like a real crew; people with no fitting task drop off.
const FULL_CREW = new Set(["922851157", "922851153"])
for (const c of FULL_CREW) TEAMS[c] = ["maya", "000111336", "000095047", "000095051", "000094682", "000107681", "000134061", "000134057", "000133900", "000079449", "000108517", "004013609", "000133621", "004009897", "000133869"]
/** Projects where people only work the tasks their role does (TASK_ROLES). */
const ROLE_TEAMS = new Set([...PERSONAS.ava.projects, ...Object.keys(JOSEPH_MORE)])
for (const [id, mates] of Object.entries(COLLEAGUES)) {
  const codes = [...PERSONAS[id as keyof typeof PERSONAS].projects].filter(c => ODOO_DETAILS[c])
    .sort((a, b) => (PROJECTS[b].ukgHours ?? 0) - (PROJECTS[a].ukgHours ?? 0))
  // Skip projects another persona already leads, so each persona's real hours stay theirs.
  codes.filter(c => !TEAMS[c]).slice(0, 2).forEach((c, i) => { TEAMS[c] = [id, ...mates.slice(0, i ? 2 : 4)] })
}

const SUBTASKS: Record<string, string[]> = {
  "Client delivery": ["Kickoff & briefing", "On-site delivery", "Wrap report"],
  "Booth install": ["Pre-build", "On-site install", "Dismantle"],
  "Project management": ["Planning", "Client reporting"],
  "Production support": ["Preparation", "Floor support"],
  Graphics: ["Design", "Print production"],
  Build: ["Structure", "Electrics", "Finishing"],
  "Load-out": ["Dismantle", "Transport"],
  Kitting: ["Picking", "Assembly"],
  Packing: ["Packing", "Dispatch"],
  Detailing: ["Drawings", "Revisions"],
  Install: ["Install", "Snagging"],
  Supervision: ["Site supervision", "Handover"],
  "Supplier calls": ["Sourcing", "Follow-up"],
  "Quality checks": ["Inspection", "Sign-off"],
  "Concept development": ["Research", "Concepts", "Presentation"],
  "Client workshop": ["Preparation", "Workshop", "Follow-up"],
  Strategy: ["Analysis", "Recommendations"],
}

/** Small deterministic hash so the sample data is stable between reloads. */
function hash(text: string) {
  let h = 2166136261
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return (h >>> 0) / 4294967295
}
/** Relative burn rate of each team member, in team order. */
const PACE = [1.18, 0.97, 0.8, 0.66, 1.06]
const half = (v: number) => Math.round(v * 10) / 10 // tenths: small Odoo projects have many ~1 h subtasks
const sum = <T,>(items: T[], pick: (x: T) => number) => items.reduce((a, x) => a + pick(x), 0)

export function member(id: string): TeamMember {
  const persona = PERSONAS[id as keyof typeof PERSONAS]
  const ukg = ORG.find(p => p.pn === id)
  const [name, role] = persona ? [persona.name, persona.role] : ukg ? [ukg.name, ukg.job] : PEOPLE[id] ?? [id, "Team member"]
  return { id, name, role, initials: name.split(" ").map(w => w[0]).join("").slice(0, 2) }
}

/** Splits a total into parts by weight, in tenths of an hour, with the last part absorbing rounding. */
function split(total: number, weights: number[]) {
  const w = sum(weights, x => x)
  const parts = weights.map(x => half((total * x) / w))
  parts[parts.length - 1] = half(total - sum(parts.slice(0, -1), x => x))
  return parts
}

/** Team for any other ongoing project: the personas assigned to it, then two sample colleagues. */
function teamOf(code: string) {
  if (!TEAMS[code]) {
    const own = Object.keys(PERSONAS).filter(id => PERSONAS[id as keyof typeof PERSONAS].type !== "approver" && PERSONAS[id as keyof typeof PERSONAS].projects.includes(code))
    const mates = (COLLEAGUES[own[0]] ?? ["hannah", "tom", "sophie"]).filter(m => !own.includes(m))
    TEAMS[code] = [...own, ...mates.slice(0, 2)]
  }
  return TEAMS[code]
}

function buildPlan(code: string): ProjectPlan {
  const p = PROJECTS[code], ids = teamOf(code)
  let slot = 0
  // Real UKG hours have no Odoo task, so the persona is on every subtask with a rotating colleague, scoped in
  // proportion to their share of the project's hours.
  const real = !!p.ukgHours, matched = real || ROLE_TEAMS.has(code)
  const taskBudgets = split(p.est, p.tasks.map((t, i) => 1 + hash(code + t + i)))
  // Real projects: people only on tasks their role does (TASK_ROLES) and their own assigned tasks (DEMO_TASKS).
  const fits = (m: string, t: string) => (DEMO_TASKS[`${m}|${code}`]?.includes(t) ?? true) && (TASK_ROLES.find(([re]) => re.test(t))?.[1].includes(member(m).role) ?? true)
  // The persona's share of each of their subtasks, so their scoped hours land near the project's burn rate.
  const ownBudget = sum(p.tasks.filter(t => fits(ids[0], t)), t => taskBudgets[p.tasks.indexOf(t)])
  const f = real && ownBudget ? Math.min(0.85, (p.ukgHours! * p.est) / p.used / ownBudget) : 0
  const draft = p.tasks.map((taskName, ti) => {
    // Odoo subtasks are the task's order lines; sample names where the project has none.
    const lines = ODOO_DETAILS[code]?.lines.filter(l => l[3] === taskName) ?? []
    const names = lines.length ? lines.map(l => `${l[0]} · ${l[2].replace(/^\[[^\]]+\]\s*/, "")}${l[4] > 1 ? ` ×${l[4]}` : ""}`) : SUBTASKS[taskName] || ["Planning", "Delivery"]
    const taskBudget = taskBudgets[ti]
    const fit = ids.filter(m => fits(m, taskName)), mates = (fit.length ? fit : ids.slice(1)).filter(m => m !== ids[0])
    const budgets = split(taskBudget, names.map(n => 1 + hash(code + taskName + n)))
    const subtasks = names.map((name, si) => {
      const lead = ids[slot % ids.length], second = ids[(slot + 1) % ids.length]
      slot++
      const pair = [mates[(slot - 1) % mates.length], mates[slot % mates.length]]
      const crew = FULL_CREW.has(code) ? (fit.length ? fit : ids) : !matched ? (budgets[si] >= 24 && lead !== second ? [lead, second] : [lead])
        : fit.includes(ids[0]) ? [ids[0], pair[0]] : [...new Set(pair)]
      const scoped = FULL_CREW.has(code) ? split(budgets[si], crew.map((m, i) => 1 / (i + 1.5) + hash(code + name + m) * 0.2)) : real && crew[0] === ids[0] ? split(budgets[si], [f, 1 - f]) : crew.length > 1 ? split(budgets[si], [65, 35]) : [budgets[si]]
      const people = crew.map((m, i) => {
        // People burn faster or slower than the project's overall pace, so some run hot and some don't.
        const pace = PACE[ids.indexOf(m) % PACE.length] * (0.94 + hash(code + name + m) * 0.12)
        return { member: m, scoped: scoped[i], actual: scoped[i] * pace }
      })
      return { id: `${code}-${ti}-${si}`, name, budget: budgets[si], people }
    })
    return { id: `${code}-${ti}`, name: taskName, budget: taskBudget, subtasks }
  })
  // Scale so the project total matches the actual hours shown on Home. With real UKG hours, the persona's share is
  // exactly those hours and the colleagues share the rest.
  const all = draft.flatMap(t => t.subtasks.flatMap(s => s.people))
  const own = p.ukgHours == null ? 0 : sum(all.filter(x => x.member === ids[0]), x => x.actual)
  const rest = sum(all, x => x.actual) - own
  const kOwn = own ? p.ukgHours! / own : 0, k = rest ? (p.used - (own ? p.ukgHours! : 0)) / rest : 0
  const scaled = draft.map(t => ({ ...t, subtasks: t.subtasks.map(st => ({
    ...st, people: st.people.map(x => ({ ...x, actual: own && x.member === ids[0] ? x.actual * kOwn : half(x.actual * k) })), // real hours: no rounding, they sum exactly
  })) }))
  // Rounding to tenths drifts from the project total Home shows; the largest sample share absorbs the difference.
  const shares = scaled.flatMap(t => t.subtasks.flatMap(st => st.people))
  const fix = shares.filter(x => !(own && x.member === ids[0])).sort((a, b) => b.actual - a.actual)[0]
  if (fix) fix.actual = half(fix.actual + p.used - sum(shares, x => x.actual))
  const tasks: PlanTask[] = scaled.map(t => {
    const subtasks = t.subtasks.map(st => {
      const people = st.people
      return { ...st, people, actual: sum(people, x => x.actual) }
    })
    return { ...t, subtasks, actual: sum(subtasks, x => x.actual) }
  })
  const team = ids.map(id => {
    const rows = tasks.flatMap(t => t.subtasks.flatMap(s => s.people.filter(x => x.member === id)))
    return { member: member(id), scoped: sum(rows, x => x.scoped), actual: sum(rows, x => x.actual) }
  }).filter(m => m.scoped > 0) // more people than subtasks: drop anyone with nothing scoped
  return { code, budget: p.est, actual: sum(tasks, x => x.actual), tasks, team }
}

const cache = new Map<string, ProjectPlan>()
export function projectPlan(code: string) {
  if (!cache.has(code)) cache.set(code, buildPlan(code))
  return cache.get(code)!
}

/**
 * Ongoing projects a persona sees, the same list on Home and the project dashboard: those assigned to them
 * (plus ones added from Odoo this session), or for a manager, those they approve. Completed and not-yet-started
 * projects are left out (DEC-049).
 */
export function visibleProjects(persona: string, added: string[] = []) {
  const codes = PERSONAS[persona as keyof typeof PERSONAS]?.type === "approver"
    ? Object.keys(PROJECTS).filter(c => PROJECTS[c].approver === persona)
    : [...new Set([...(PERSONAS[persona as keyof typeof PERSONAS]?.projects || []), ...added])]
  return codes.filter(c => PROJECTS[c]?.active && !PROJECTS[c].startIn)
}

/** Beth's thresholds: green 1–74 %, yellow 75–90 %, red 91 % and above of scoped hours. */
/** Hours are pooled by role (Odoo estimates roles, not people), so alerts and attention work per role (DEC-053). */
export interface RoleTotals { role: string; people: TeamMember[]; scoped: number; actual: number }
export function rolesOf(plan: ProjectPlan): RoleTotals[] {
  const by = new Map<string, RoleTotals>()
  for (const m of plan.team) {
    const r = by.get(m.member.role) || { role: m.member.role, people: [], scoped: 0, actual: 0 }
    r.people.push(m.member); r.scoped += m.scoped; r.actual += m.actual
    by.set(m.member.role, r)
  }
  return [...by.values()]
}
/** One role's pooled hours on a subtask. Odoo has no per-person budget, so the estimate is the role's; people show actual hours only (DEC-113). */
export interface RoleSlice { role: string; scoped: number; actual: number; people: { member: TeamMember; actual: number }[] }
export function rolesOn(sub: Subtask, team: MemberTotals[]): RoleSlice[] {
  const by = new Map<string, RoleSlice>()
  for (const a of sub.people) {
    const member = team.find(m => m.member.id === a.member)?.member
    if (!member) continue
    const r = by.get(member.role) ?? { role: member.role, scoped: 0, actual: 0, people: [] }
    r.scoped += a.scoped; r.actual += a.actual; r.people.push({ member, actual: a.actual })
    by.set(member.role, r)
  }
  return [...by.values()]
}
/** The same role can work under several tasks: one row per task, with that task's pooled role estimate. */
export function roleTasks(plan: ProjectPlan, role: string) {
  return plan.tasks.map(t => {
    const lines = t.subtasks.flatMap(s => rolesOn(s, plan.team).filter(r => r.role === role).map(r => ({ id: s.id, name: s.name, scoped: r.scoped, actual: r.actual, people: r.people })))
    const people = new Map<string, { member: TeamMember; actual: number }>()
    for (const l of lines) for (const p of l.people) people.set(p.member.id, { member: p.member, actual: (people.get(p.member.id)?.actual ?? 0) + p.actual })
    return { id: t.id, name: t.name, scoped: sum(lines, l => l.scoped), actual: sum(lines, l => l.actual), lines, people: [...people.values()].sort((a, b) => b.actual - a.actual) }
  }).filter(x => x.scoped || x.actual)
}
/** Alert tier a role has reached: one alert each at 75, 91 and 100 %, none in the green range (DEC-039, DEC-053). */
export const alertTier = (pct: number) => (pct >= 100 ? 100 : pct >= 91 ? 91 : pct >= 75 ? 75 : 0)

export type Level = "none" | "ok" | "yellow" | "orange" | "red"
/** Hours with nothing scoped count as over scope, not as not started. */
export const pctOf = (actual: number, budget: number) => (budget ? Math.round((actual / budget) * 100) : actual > 0 ? 100 : 0)
/** Below 75 % has no colour (DEC-053); yellow 75–90, orange 91–99, red 100+. */
export const levelOf = (pct: number): Level => (pct <= 0 ? "none" : pct < 75 ? "ok" : pct < 91 ? "yellow" : pct < 100 ? "orange" : "red")

/* ---------- Project plans (Odoo Project → Task → Subtask, UKG actuals) ----------
   Ava's and Maya's projects are UAT Odoo projects: name, dates, tasks (order line descriptions) and
   subtasks (their order lines) are real. The persona's actual hours are real UKG where UAT has them; colleagues
   and budgets are sample (see BUDGET_SAMPLE). */
import { ODOO_DETAILS, PERSONAS, PROJECTS } from "@/data/reference-data"

export interface TeamMember { id: string; name: string; initials: string; role: string }
export interface Assignment { member: string; scoped: number; actual: number }
export interface Subtask { id: string; name: string; budget: number; actual: number; people: Assignment[] }
export interface PlanTask { id: string; name: string; budget: number; actual: number; subtasks: Subtask[] }
export interface MemberTotals { member: TeamMember; scoped: number; actual: number }
export interface ProjectPlan { code: string; budget: number; actual: number; tasks: PlanTask[]; team: MemberTotals[] }

const PEOPLE: Record<string, [string, string]> = {
  priya: ["Priya Shah", "Booth Technician"], marcus: ["Marcus Lee", "Graphic Designer"], daniel: ["Daniel Ortiz", "Project Manager"],
  grace: ["Grace Kim", "Account Executive"], mia: ["Mia Hoffmann", "Stand Builder"], felix: ["Felix Braun", "Electrician"],
  jonas: ["Jonas Richter", "Warehouse Lead"], jan: ["Jan Nowak", "Install Technician"], ola: ["Ola Wiśniewska", "Detailer"],
  piotr: ["Piotr Zieliński", "Site Supervisor"], hannah: ["Hannah Price", "Strategist"], tom: ["Tom Ellis", "Designer"],
  sophie: ["Sophie Turner", "Account Director"],
}

/** Sample colleagues next to each persona; the first two of each persona's Odoo projects go on the dashboard. */
const COLLEAGUES: Record<string, string[]> = {
  ava: ["priya", "marcus", "daniel", "grace"], maya: ["tom", "sophie", "hannah"],
}
/** Everyone who bills time to each project; the persona is listed first. */
const TEAMS: Record<string, string[]> = {
}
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

function member(id: string): TeamMember {
  const persona = PERSONAS[id as keyof typeof PERSONAS]
  const [name, role] = persona ? [persona.name, persona.role] : PEOPLE[id]
  return { id, name, role, initials: name.split(" ").map(w => w[0]).join("").slice(0, 2) }
}

/** Splits a total into parts by weight, in tenths of an hour, with the last part absorbing rounding. */
function split(total: number, weights: number[]) {
  const w = sum(weights, x => x)
  const parts = weights.map(x => half((total * x) / w))
  parts[parts.length - 1] = half(total - sum(parts.slice(0, -1), x => x))
  return parts
}

function buildPlan(code: string): ProjectPlan {
  const p = PROJECTS[code], ids = TEAMS[code]
  let slot = 0
  // Real UKG hours have no Odoo task, so the persona is on every subtask with a rotating colleague, scoped in
  // proportion to their share of the project's hours.
  const real = !!p.ukgHours
  const draft = p.tasks.map((taskName, ti) => {
    // Odoo subtasks are the task's order lines; sample names where the project has none.
    const lines = ODOO_DETAILS[code]?.lines.filter(l => l[3] === taskName) ?? []
    const names = lines.length ? lines.map(l => `${l[0]} · ${l[2].match(/^\[([^\]]+)\]/)?.[1] ?? l[2]}${l[4] > 1 ? ` ×${l[4]}` : ""}`) : SUBTASKS[taskName] || ["Planning", "Delivery"]
    const taskBudget = split(p.est, p.tasks.map((t, i) => 1 + hash(code + t + i)))[ti]
    const budgets = split(taskBudget, names.map(n => 1 + hash(code + taskName + n)))
    const subtasks = names.map((name, si) => {
      const lead = ids[slot % ids.length], second = ids[(slot + 1) % ids.length]
      slot++
      const crew = real ? [ids[0], ids[1 + ((slot - 1) % (ids.length - 1))]] : budgets[si] >= 24 && lead !== second ? [lead, second] : [lead]
      const scoped = real ? split(budgets[si], [p.ukgHours!, p.used - p.ukgHours!]) : crew.length > 1 ? split(budgets[si], [65, 35]) : [budgets[si]]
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
  const tasks: PlanTask[] = draft.map(t => {
    const subtasks = t.subtasks.map(st => {
      const people = st.people.map(x => ({ ...x, actual: own && x.member === ids[0] ? x.actual * kOwn : half(x.actual * k) })) // real hours: no rounding, they sum exactly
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

export const PLAN_CODES = Object.keys(TEAMS)
const cache = new Map<string, ProjectPlan>()
export function projectPlan(code: string) {
  if (!cache.has(code)) cache.set(code, buildPlan(code))
  return cache.get(code)!
}

/** Projects a persona can open: those they bill to, or for a manager, those they approve. */
export function visibleProjects(persona: string) {
  return PLAN_CODES.filter(code => TEAMS[code].includes(persona) || PROJECTS[code].approver === persona)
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
/** Alert tier a role has reached: one alert each at 75, 91 and 100 %, none in the green range (DEC-039, DEC-053). */
export const alertTier = (pct: number) => (pct >= 100 ? 100 : pct >= 91 ? 91 : pct >= 75 ? 75 : 0)

export type Level = "none" | "ok" | "yellow" | "orange" | "red"
export const pctOf = (actual: number, budget: number) => (budget ? Math.round((actual / budget) * 100) : 0)
/** Below 75 % has no colour (DEC-053); yellow 75–90, orange 91–99, red 100+. */
export const levelOf = (pct: number): Level => (pct <= 0 ? "none" : pct < 75 ? "ok" : pct < 91 ? "yellow" : pct < 100 ? "orange" : "red")

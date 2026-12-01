import { useState } from "react"
import { Bell, BellRing, ChevronRight, Clock, FolderKanban } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { MetaPill, PageHeader } from "@/components/app/common"
import { burn, livePlan } from "@/lib/engine"
import { useUI } from "@/store/ui"
import { StatusPill, type Tone } from "@/components/app/status"
import { ODOO_DETAILS, PERSONAS, PROJECTS, SALARY_PROJECTS, balancesOnly } from "@/data/reference-data"
import { levelOf, pctOf, roleTasks, rolesOf, rolesOn, visibleProjects, type Level, type PlanTask, type RoleSlice, type TeamMember } from "@/data/project-plans"
import { locale } from "@/lib/dates"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { useDemo } from "@/store/store"
import { WhoIsAway } from "./who-is-away"

const BAR: Record<Level, string> = { none: "bg-muted-foreground/30", ok: "bg-success", yellow: "bg-yellow-400", orange: "bg-orange-500", red: "bg-destructive" }
const TONE: Record<Level, Tone> = { none: "neutral", ok: "neutral", yellow: "warning", orange: "warning", red: "danger" }
const LABEL: Record<Level, string> = { none: "pdNotStarted", ok: "pdGreen", yellow: "pdYellow", orange: "pdOrange", red: "pdRed" }

/** A role on a subtask: pooled actual / estimate on the chip; the people and their actual hours in a popover (DEC-113). */
function RoleChip({ r, subtask, persona, fmt }: { r: RoleSlice; subtask: string; persona: string; fmt: (v: number) => string }) {
  const { at } = useT()
  const pct = pctOf(r.actual, r.scoped)
  const level = levelOf(pct)
  const left = r.scoped - r.actual
  const you = r.people.some(p => p.member.id === persona)
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`${r.role} · ${subtask} · ${fmt(r.actual)}/${fmt(r.scoped)} h`}
          className={cn(
            "inline-flex h-6 items-center gap-1.5 rounded-full bg-card px-2 text-xs ring-1 ring-border outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/60 data-[state=open]:ring-2 data-[state=open]:ring-primary/40",
            you && "ring-citron",
          )}
        >
          <span className={cn("size-1.5 rounded-full", BAR[level])} aria-hidden />
          <b className="font-semibold">{r.role}</b>
          <span className="text-muted-foreground tabular-nums">{fmt(r.actual)}/{fmt(r.scoped)} h</span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 space-y-3 p-4">
        <header className="min-w-0">
          <p className="truncate font-semibold">{r.role}</p>
          <p className="truncate text-sm text-muted-foreground">{subtask}</p>
        </header>
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span>{at("pdProgress")}</span>
            <span className="shrink-0 tabular-nums text-muted-foreground">{pct}%</span>
          </div>
          <Meter actual={r.actual} budget={r.scoped} label={`${fmt(r.actual)} / ${fmt(r.scoped)} h`} />
        </div>
        <dl className="grid grid-cols-3 gap-2 text-center">
          {[
            [at("pdRoleEstimate"), `${fmt(r.scoped)} h`],
            [at("pdActual"), `${fmt(r.actual)} h`],
            [left >= 0 ? at("pdRemaining") : at("pdOver"), `${fmt(Math.abs(left))} h`],
          ].map(([k, v], i) => (
            <div key={k} className="rounded-lg bg-muted px-2 py-1.5">
              <dt className="text-[11px] text-muted-foreground">{k}</dt>
              <dd className={cn("text-sm font-semibold tabular-nums", i === 2 && left < 0 && "text-destructive")}>{v}</dd>
            </div>
          ))}
        </dl>
        <PeopleActual people={r.people} persona={persona} fmt={fmt} />
        <StatusPill tone={TONE[level]}>{at(LABEL[level])}</StatusPill>
      </PopoverContent>
    </Popover>
  )
}

/** Each person's actual hours from their timecard; never a personal budget. */
function PeopleActual({ people, persona, fmt }: { people: { member: TeamMember; actual: number }[]; persona: string; fmt: (v: number) => string }) {
  const { at } = useT()
  return (
    <div>
      <h4 className="text-xs font-medium text-muted-foreground">{at("pdPeopleActual")}</h4>
      <ul className="mt-1.5 space-y-1.5">
        {people.map(p => (
          <li key={p.member.id} className="flex items-center gap-2.5 text-sm">
            <Initials text={p.member.initials} you={p.member.id === persona} small />
            <span className="min-w-0 flex-1 truncate">{p.member.name}{p.member.id === persona && <span className="ml-2 rounded-full bg-citron/40 px-2 py-0.5 text-xs font-medium">{at("pdYou")}</span>}</span>
            <b className="font-semibold tabular-nums">{fmt(p.actual)} h</b>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Progress bar coloured by Beth's thresholds; ticks mark 75 % and 91 %. */
function Meter({ actual, budget, label, className }: { actual: number; budget: number; label: string; className?: string }) {
  const pct = pctOf(actual, budget)
  return (
    <div role="img" aria-label={label} className={cn("relative h-2 overflow-hidden rounded-full bg-muted", className)}>
      <span className={cn("absolute inset-y-0 left-0 rounded-full transition-[width] duration-500", BAR[levelOf(pct)])} style={{ width: `${Math.min(100, pct)}%` }} />
      <i className="absolute inset-y-0 left-3/4 w-px bg-card/90" aria-hidden />
      <i className="absolute inset-y-0 left-[91%] w-px bg-card/90" aria-hidden />
    </div>
  )
}

function Initials({ text, you, small }: { text: string; you?: boolean; small?: boolean }) {
  return <span aria-hidden className={cn("grid shrink-0 place-items-center rounded-full font-semibold", small ? "size-7 text-[11px]" : "size-9 text-[13px]", you ? "bg-citron text-nav" : "bg-secondary text-secondary-foreground")}>{text}</span>
}

export default function ProjectsView() {
  const s = useDemo(st => st.s)
  const persona = s.persona
  const { lang, t, at } = useT()
  const codes = visibleProjects(persona, s.odooAssignments[persona])
  // A project link on Home opens that project here.
  const [picked, setPicked] = useState(() => { const f = useUI.getState().projectFocus; useUI.getState().focusProject(null); return f ?? DASHBOARD_DEFAULT[persona] ?? codes[0] })
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const fmt = (v: number) => v.toLocaleString(locale(lang), { maximumFractionDigits: 1 })
  const statusText = (actual: number, budget: number) => {
    const pct = pctOf(actual, budget)
    return `${fmt(actual)} / ${fmt(budget)} h, ${pct}%. ${at(LABEL[levelOf(pct)])}.`
  }

  if (!codes.length) {
    return (
      <div className="space-y-6">
        <PageHeader title={t("projects")} />
        <div className="rounded-3xl border bg-card p-8 text-center shadow-soft">
          <FolderKanban className="mx-auto size-8 text-muted-foreground" aria-hidden />
          <h2 className="mt-3 font-semibold">{at("pdNoProjects")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{at("pdNoProjectsHelp")}</p>
        </div>
      </div>
    )
  }

  const code = codes.includes(picked) ? picked : codes[0]
  const project = PROJECTS[code], plan = livePlan(s, code)
  const pct = pctOf(plan.actual, plan.budget), level = levelOf(pct)
  const remaining = plan.budget - plan.actual
  const roles = rolesOf(plan).sort((a, b) => pctOf(b.actual, b.scoped) - pctOf(a.actual, a.scoped))
  const isOpen = (t: PlanTask, i: number) => open[t.id] ?? i === 0
  // A-183: employees jump to where they enter hours; approvers have no time entry here.
  const entryView = PERSONAS[persona].type === "approver" ? null : PERSONAS[persona].views.includes("grid") ? "grid" : "timecard"

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("projects")}
        pill={<MetaPill tone="neutral">{at(ODOO_DETAILS[code] ? "pdDataContext" : "pdSampleContext")}</MetaPill>}
        description={at("pdIntro")}
        hideDescriptionOnMobile
        actions={
          <label className="block max-sm:w-full sm:min-w-80">
            <span className="sr-only">{at("pdProject")}</span>
            <Select value={code} onValueChange={setPicked}>
              <SelectTrigger className="!h-11 w-full rounded-xl bg-card shadow-soft"><SelectValue /></SelectTrigger>
              <SelectContent>
                {codes.map(c => {
                  const pl = burn(s, c)
                  return (
                    <SelectItem key={c} value={c}>
                      <span className={cn("size-2 rounded-full", BAR[levelOf(Math.round(pl.pct))])} aria-hidden />
                      {PROJECTS[c].name} <span className="text-muted-foreground tabular-nums">{c}</span>
                    </SelectItem>
                  )
                })}
              </SelectContent>
            </Select>
          </label>
        }
      />

      <section aria-labelledby="pd-summary" className="rounded-3xl border bg-card p-5 shadow-soft sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="pd-summary" className="text-lg font-semibold">{project.name}</h2>
            <p className="text-sm text-muted-foreground">{project.client}{project.show !== "—" ? ` · ${project.show}` : ""} · {at("pdPeople", { n: plan.team.length })}</p>
          </div>
          <div className="flex items-center gap-2 max-sm:w-full">
            <AlertBell key={`${persona}:${code}`} persona={persona} code={code} name={project.name} />
            {entryView && (
              <Button variant="outline" className="h-10 max-sm:flex-1" onClick={() => useDemo.getState().go(entryView)}>
                <Clock aria-hidden />{at("pdEnterHours")}
              </Button>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-end gap-x-8 gap-y-3">
          <div><div className="text-xs text-muted-foreground">{at("pdActual")}</div><div className="text-3xl font-semibold tabular-nums">{fmt(plan.actual)}<span className="text-base text-muted-foreground"> h</span></div>{plan.pending > 0 && <div className="text-xs text-muted-foreground tabular-nums">+{fmt(plan.pending)} h awaiting approval</div>}</div>
          <div><div className="text-xs text-muted-foreground">{at("pdBudget")}</div><div className="text-3xl font-semibold text-muted-foreground tabular-nums">{fmt(plan.budget)}<span className="text-base"> h</span></div></div>
          <div className="ml-auto text-right"><div className="text-xs text-muted-foreground">{remaining >= 0 ? at("pdRemaining") : at("pdOver")}</div><div className="text-xl font-semibold tabular-nums">{fmt(Math.abs(remaining))} h</div></div>
        </div>
        <Meter actual={plan.actual} budget={plan.budget} label={statusText(plan.actual, plan.budget)} className="mt-3 h-2.5" />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <StatusPill tone={TONE[level]}>{at(LABEL[level])} · {pct}%</StatusPill>
          <Legend at={at} />
        </div>

      </section>

      <Tabs defaultValue="roles" className="gap-4">
        <TabsList className="h-11 w-full sm:w-auto">
          <TabsTrigger value="roles" className="px-4">{at("pdRoles")}</TabsTrigger>
          <TabsTrigger value="tasks" className="px-4">{at("pdTasks")}</TabsTrigger>
          {!balancesOnly(persona) && <TabsTrigger value="away" className="px-4">{at("pdAway")}</TabsTrigger>}
        </TabsList>

        <TabsContent value="away">
          <WhoIsAway code={code} persona={persona} />
        </TabsContent>

        <TabsContent value="roles" className="space-y-3">
          <section className="overflow-hidden rounded-3xl border bg-card shadow-soft" aria-label={at("pdRoles")}>
            <div className={cn("hidden gap-4 border-b bg-muted/60 px-5 py-2.5 text-xs font-medium tracking-wide text-muted-foreground uppercase md:grid", COLS)}>
              <span>{at("pdRoleTask")}</span><span className="text-right">{at("pdRoleEstimate")}</span><span className="text-right">{at("pdActual")}</span><span>{at("pdProgress")}</span>
            </div>
            <ul>
              {roles.map((r, i) => {
                const key = `role:${r.role}`, shown = open[key] ?? i === 0
                const tasks = roleTasks(plan, r.role)
                return (
                  <li key={r.role} className="border-b last:border-b-0">
                    <button
                      type="button"
                      onClick={() => setOpen(o => ({ ...o, [key]: !shown }))}
                      aria-expanded={shown}
                      className={cn("grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-5 py-4 text-left transition-colors hover:bg-muted/50", COLS)}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <ChevronRight className={cn("size-4 shrink-0 text-muted-foreground transition-transform", shown && "rotate-90")} aria-hidden />
                        <span className="min-w-0">
                          <span className="block truncate font-semibold">{r.role}</span>
                          <span className="block text-xs text-muted-foreground">{r.people.length === 1 ? at("pdPerson1") : at("pdPeopleIn", { n: r.people.length })} · {tasks.length === 1 ? at("pdTask1") : at("pdTasksN", { n: tasks.length })}</span>
                        </span>
                      </span>
                      <Hours actual={r.actual} budget={r.scoped} fmt={fmt} />
                      <Progress actual={r.actual} budget={r.scoped} label={statusText(r.actual, r.scoped)} />
                    </button>
                    {shown && (
                      <ul className="border-t bg-muted/30">
                        {tasks.map(x => (
                          <li key={x.id} className="border-b last:border-b-0">
                            <div className={cn("grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-3 pr-5 pl-11", COLS)}>
                              <span className="min-w-0">
                                <span className="block truncate text-[15px] font-medium">{x.name}</span>
                                {x.lines.length === 1 && <span className="block truncate text-xs text-muted-foreground">{x.lines[0].name}</span>}
                                <span className="mt-1 flex flex-wrap gap-1.5">
                                  {x.people.map(p => (
                                    <span key={p.member.id} className={cn("inline-flex h-6 items-center gap-1.5 rounded-full bg-card px-2 text-xs ring-1 ring-border", p.member.id === persona && "ring-citron")}>
                                      <b className="font-semibold">{p.member.name}</b>
                                      <span className="text-muted-foreground tabular-nums">{fmt(p.actual)} h</span>
                                    </span>
                                  ))}
                                </span>
                              </span>
                              <Hours actual={x.actual} budget={x.scoped} fmt={fmt} />
                              <Progress actual={x.actual} budget={x.scoped} label={statusText(x.actual, x.scoped)} />
                            </div>
                            {x.lines.length > 1 && <ul className="pb-2">
                              {x.lines.map(l => (
                                <li key={l.id} className={cn("grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-1.5 pr-5 pl-16 text-sm text-muted-foreground", COLS)}>
                                  <span className="min-w-0 truncate">{l.name}</span>
                                  <Hours actual={l.actual} budget={l.scoped} fmt={fmt} />
                                  <Progress actual={l.actual} budget={l.scoped} label={statusText(l.actual, l.scoped)} />
                                </li>
                              ))}
                            </ul>}
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        </TabsContent>

        <TabsContent value="tasks">
          <section className="overflow-hidden rounded-3xl border bg-card shadow-soft" aria-label={at("pdTasks")}>
            <div className="hidden grid-cols-[minmax(0,1fr)_88px_88px_200px] gap-4 border-b bg-muted/60 px-5 py-2.5 text-xs font-medium tracking-wide text-muted-foreground uppercase md:grid">
              <span>{at("pdTaskSubtask")}</span><span className="text-right">{at("pdBudget")}</span><span className="text-right">{at("pdActual")}</span><span>{at("pdProgress")}</span>
            </div>
            <ul>
              {plan.tasks.map((task, i) => (
                <li key={task.id} className="border-b last:border-b-0">
                  <button
                    type="button"
                    onClick={() => setOpen(o => ({ ...o, [task.id]: !isOpen(task, i) }))}
                    aria-expanded={isOpen(task, i)}
                    className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-5 py-4 text-left transition-colors hover:bg-muted/50 md:grid-cols-[minmax(0,1fr)_88px_88px_200px]"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <ChevronRight className={cn("size-4 shrink-0 text-muted-foreground transition-transform", isOpen(task, i) && "rotate-90")} aria-hidden />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{task.name}</span>
                        <span className="block text-xs text-muted-foreground">{task.subtasks.length === 1 ? at("pdSubtask1") : at("pdSubtasks", { n: task.subtasks.length })}</span>
                      </span>
                    </span>
                    <Hours actual={task.actual} budget={task.budget} fmt={fmt} />
                    <Progress actual={task.actual} budget={task.budget} label={statusText(task.actual, task.budget)} />
                  </button>
                  {isOpen(task, i) && (
                    <ul className="border-t bg-muted/30">
                      {task.subtasks.map(sub => (
                        <li key={sub.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 border-b py-3 pr-5 pl-11 last:border-b-0 md:grid-cols-[minmax(0,1fr)_88px_88px_200px]">
                          <span className="min-w-0">
                            <span className="block truncate text-[15px]">{sub.name}</span>
                            <span className="mt-1 flex flex-wrap gap-1.5">
                              {rolesOn(sub, plan.team).map(r => <RoleChip key={r.role} r={r} subtask={sub.name} persona={persona} fmt={fmt} />)}
                            </span>
                          </span>
                          <Hours actual={sub.actual} budget={sub.budget} fmt={fmt} />
                          <Progress actual={sub.actual} budget={sub.budget} label={statusText(sub.actual, sub.budget)} />
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </TabsContent>
      </Tabs>
    </div>
  )
}

/** DEC-144 (proposed): opt-in hours alerts per user and project, at 91 % and 100 % of a role's budget. Off by default. */
function AlertBell({ persona, code, name }: { persona: string; code: string; name: string }) {
  const key = `spiro.alerts.${persona}.${code}`
  // ponytail: per-browser localStorage; the real app stores the subscription server-side.
  const [on, setOn] = useState(() => { try { return localStorage.getItem(key) === "1" } catch { return false } })
  const set = (v: boolean) => {
    setOn(v)
    try { v ? localStorage.setItem(key, "1") : localStorage.removeItem(key) } catch { /* private mode */ }
  }
  const toggle = () => {
    const v = !on
    set(v)
    toast(v ? `Hours alerts on for ${name}` : `Hours alerts off for ${name}`, {
      description: v ? "You'll be alerted when a role reaches 91% and 100% of its budgeted hours." : undefined,
      action: { label: "Undo", onClick: () => set(!v) },
    })
  }
  const tip = on ? "Hours alerts on. Click to turn off" : "Get hours alerts for this project"
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={tip}
          aria-pressed={on}
          onClick={toggle}
          className={cn("size-10 shrink-0", on && "text-success hover:text-success")}
        >
          {on ? <BellRing className="fill-current" aria-hidden /> : <Bell aria-hidden />}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{tip}</TooltipContent>
    </Tooltip>
  )
}

/** Project the dashboard opens on per persona (falls back to the first assigned project). */
const DASHBOARD_DEFAULT: Record<string, string> = { maya: SALARY_PROJECTS.nov, mayaEmea: SALARY_PROJECTS.nov }

/** Roles table columns: role/task, role estimate, actual, progress. */
const COLS = "md:grid-cols-[minmax(0,1fr)_112px_88px_200px]"

type At = (key: string, vars?: Record<string, string | number>) => string

function Legend({ at }: { at: At }) {
  const items: [Level, string][] = [["ok", "<75%"], ["yellow", "75–90%"], ["orange", "91–99%"], ["red", "100%+"]]
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
      {at("pdLegend")}:
      {items.map(([l, range]) => <span key={l} className="inline-flex items-center gap-1.5"><span className={cn("size-2 rounded-full", BAR[l])} aria-hidden />{range}</span>)}
    </span>
  )
}

/** Budget and actual columns on desktop; one "actual / budget" figure on phones. */
function Hours({ actual, budget, fmt }: { actual: number; budget: number; fmt: (v: number) => string }) {
  return (
    <>
      <span className="text-right text-sm tabular-nums md:hidden"><b>{fmt(actual)}</b> / {fmt(budget)} h</span>
      <span className="hidden text-right text-sm text-muted-foreground tabular-nums md:block">{fmt(budget)} h</span>
      <span className="hidden text-right text-sm font-semibold tabular-nums md:block">{fmt(actual)} h</span>
    </>
  )
}

function Progress({ actual, budget, label }: { actual: number; budget: number; label: string }) {
  return (
    <span className="col-span-2 flex items-center gap-3 md:col-span-1">
      <Meter actual={actual} budget={budget} label={label} className="flex-1" />
      <span className="w-10 text-right text-xs font-medium tabular-nums">{pctOf(actual, budget)}%</span>
    </span>
  )
}

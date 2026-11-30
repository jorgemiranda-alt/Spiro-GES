/* Manager team view: direct and indirect reports from UKG reporting lines (DEC-026, tracker EMEA-06 / US-17)
   and the team's leave (DEC-028). Hierarchy, balances and time off are a snapshot of the Spiro UAT app; names are generated. */
import { useMemo, useState } from "react"
import { ChevronDown, ChevronRight, ChevronsDownUp, ChevronsUpDown, Clock, Search, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { PageHeader, MetaPill, Toolbar, ToolbarDivider } from "@/components/app/common"
import { ResponsivePanel } from "@/components/app/responsive-panel"
import { MetaTag, Notice, StatusPill } from "@/components/app/status"
import { PERSONAS, type PersonaId } from "@/data/reference-data"
import { LEAVE_SYNCED, ORG, ORG_BALANCES, ORG_ENTRIES, ORG_LEAVE, ORG_SYNCED, type OrgPerson } from "@/data/org.generated"
import { addDays, todayStr, ymd } from "@/lib/dates"
import { childrenOf, reportsOf } from "@/lib/org-tree"
import { cn } from "@/lib/utils"
import { useDemo } from "@/store/store"

const BY = new Map(ORG.map(p => [p.pn, p]))
const KIDS = childrenOf(ORG)
const LOW_PTO = 8 // hours; one working day or less left
// UKG accrual balances in hours: [available, taken, planned] per code (see ORG_BALANCES).
const CODES = [["Vacation", 0], ["Personal Care", 3], ["Volunteer Time Off", 6], ["Milestone", 12]] as const
const leave = (pn: string) => ({ pto: ORG_BALANCES[pn]?.[0] ?? 0 })
const TYPE_LABEL = { vacation: "Vacation", personalCare: "Personal Care", vto: "Volunteer Time Off", milestone: "Milestone", other: "Time off" }
const TODAY = todayStr(), SOON = ymd(addDays(new Date(), 30))
/** Approved and submitted leave from today on, per person. */
const upcoming = (pn: string) => ORG_LEAVE.filter(l => l[0] === pn && l[2] >= TODAY)
const awaySoon = (pn: string) => upcoming(pn).find(l => l[1] <= SOON)
const fmtD = (d: string) => new Date(d + "T00:00:00").toLocaleDateString([], { month: "short", day: "numeric" })
const fmtSpan = (a: string, b: string) => a === b ? fmtD(a) : `${fmtD(a)} – ${fmtD(b)}`
const directKids = (pn: string) => new Set((KIDS[pn] || []).map(p => p.pn))
const initials = (n: string) => n.split(" ").map(w => w[0]).join("")
const fmtTime = (iso: string) => iso ? new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) : "—"

export default function TeamView() {
  const persona = useDemo(st => st.s.persona)
  const me = PERSONAS[persona].pn || ""
  const [focus, setFocus] = useState(me)
  const [scope, setScope] = useState<"direct" | "all">("all")
  const [pay, setPay] = useState<"any" | "hourly" | "salary">("any")
  const [lowOnly, setLowOnly] = useState(false)
  const [q, setQ] = useState("")
  const [expanded, setExpanded] = useState(() => directKids(me))
  const [open, setOpen] = useState<OrgPerson | null>(null)

  const all = useMemo(() => reportsOf(KIDS, focus), [focus])
  const direct = all.filter(r => r.lvl === 1).length
  const managers = all.filter(r => KIDS[r.p.pn]).length
  const low = all.filter(r => leave(r.p.pn).pto <= LOW_PTO).length
  const away = all.filter(r => awaySoon(r.p.pn)).length
  const filtering = !!q || pay !== "any" || lowOnly
  // Tree when browsing the whole team; a flat list (with "reports to") once a filter is on, so matches never hide in a collapsed branch.
  const tree = scope === "all" && !filtering
  const rows = tree
    ? reportsOf(KIDS, focus, expanded)
    : all
        .filter(r => scope === "all" || r.lvl === 1)
        .filter(r => pay === "any" || r.p.pay === pay)
        .filter(r => !lowOnly || leave(r.p.pn).pto <= LOW_PTO)
        .filter(r => !q || `${r.p.name} ${r.p.job} ${r.p.pn}`.toLowerCase().includes(q.toLowerCase()))
  // Breadcrumb from the signed-in manager down to the focused one; never above the manager (DEC-026).
  const trail: OrgPerson[] = []
  for (let p = BY.get(focus); p; p = p.pn === me ? undefined : BY.get(p.to)) trail.unshift(p)

  const drill = (pn: string) => { setFocus(pn); setQ(""); setExpanded(directKids(pn)); setOpen(null) }
  const toggle = (pn: string) => setExpanded(s => { const n = new Set(s); if (!n.delete(pn)) n.add(pn); return n })
  const allOpen = all.every(r => !KIDS[r.p.pn] || expanded.has(r.p.pn))

  if (!me || !BY.get(me)) return <Notice>This persona has no team. Switch to a manager persona.</Notice>
  return (
    <div className="space-y-5">
      <PageHeader
        title="My team"
        pill={<MetaPill tone="neutral">{all.length} people</MetaPill>}
        hideDescriptionOnMobile
        description="Your direct reports and everyone below them, following the UKG reporting lines. Open a person to see their leave, projects and recent hours."
        actions={<MetaTag>UKG via CloudApper UAT · synced {ORG_SYNCED}</MetaTag>}
      />

      <nav aria-label="Team path" className="flex flex-wrap items-center gap-1 text-sm">
        {trail.map((p, i) => (
          <span key={p.pn} className="flex items-center gap-1">
            {i > 0 && <ChevronRight className="size-3.5 text-muted-foreground" aria-hidden />}
            <button type="button" onClick={() => drill(p.pn)} disabled={p.pn === focus} aria-current={p.pn === focus ? "page" : undefined}
              className="rounded-md px-1.5 py-0.5 hover:bg-muted disabled:font-semibold disabled:hover:bg-transparent">
              {p.pn === me ? "My team" : p.name}
            </button>
          </span>
        ))}
      </nav>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-5">
        <Stat label="Direct reports" value={direct} />
        <Stat label="Indirect reports" value={all.length - direct} />
        <Stat label="Managers in team" value={managers} />
        <Stat label={`Low PTO (≤ ${LOW_PTO} h)`} value={low} tone={low ? "warning" : undefined}
          pressed={lowOnly} onClick={low ? () => setLowOnly(v => !v) : undefined} />
        <Stat label="Away · next 30 days" value={away} className="col-span-2 sm:col-span-1" />
      </dl>

      <Toolbar className="flex-wrap">
        <label className="relative min-w-56 flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={q} onChange={e => setQ(e.target.value)} placeholder="Search name, job or person number" className="h-10 border-transparent bg-muted/50 pl-9 shadow-none hover:bg-muted" aria-label="Search team" />
        </label>
        <ToolbarDivider className="max-md:hidden" />
        <ToggleGroup type="single" value={scope} onValueChange={v => v && setScope(v as typeof scope)} aria-label="Who to show">
          <ToggleGroupItem value="direct" className="h-10 px-3">Direct ({direct})</ToggleGroupItem>
          <ToggleGroupItem value="all" className="h-10 px-3">Direct + indirect ({all.length})</ToggleGroupItem>
        </ToggleGroup>
        <ToolbarDivider className="max-md:hidden" />
        <ToggleGroup type="single" value={pay} onValueChange={v => v && setPay(v as typeof pay)} aria-label="Pay type">
          <ToggleGroupItem value="any" className="h-10 px-3">All</ToggleGroupItem>
          <ToggleGroupItem value="hourly" className="h-10 px-3">Hourly</ToggleGroupItem>
          <ToggleGroupItem value="salary" className="h-10 px-3">Salaried</ToggleGroupItem>
        </ToggleGroup>
      </Toolbar>

      <div className="flex min-h-8 flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <p aria-live="polite">
          {tree ? `${all.length} people in ${focus === me ? "your team" : `${BY.get(focus)?.name}'s team`}` : `${rows.length} of ${scope === "all" ? all.length : direct} shown`}
          {lowOnly && " · low PTO only"}
        </p>
        {tree && managers > 0 && (
          <Button variant="ghost" size="sm" onClick={() => setExpanded(allOpen ? new Set() : new Set(all.filter(r => KIDS[r.p.pn]).map(r => r.p.pn)))}>
            {allOpen ? <ChevronsDownUp aria-hidden /> : <ChevronsUpDown aria-hidden />} {allOpen ? "Collapse all" : "Expand all"}
          </Button>
        )}
        {filtering && (
          <Button variant="ghost" size="sm" onClick={() => { setQ(""); setPay("any"); setLowOnly(false) }}>Clear filters</Button>
        )}
      </div>

      <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
        {rows.length === 0 && <li className="p-6 text-center text-sm text-muted-foreground">No one matches. Try clearing the filters.</li>}
        {rows.map(({ p, lvl }) => {
          const team = KIDS[p.pn]?.length || 0
          const pto = leave(p.pn).pto
          const off = awaySoon(p.pn)
          const isOpen = expanded.has(p.pn)
          return (
            <li key={p.pn} className="flex items-center gap-2 py-2.5 pr-3 sm:pr-4" style={{ paddingLeft: tree ? 8 + (lvl - 1) * 24 : 12 }}>
              {tree && (team > 0
                ? <button type="button" onClick={() => toggle(p.pn)} aria-expanded={isOpen} aria-label={`${isOpen ? "Hide" : "Show"} ${p.name}'s team`}
                    className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground">
                    {isOpen ? <ChevronDown className="size-4" aria-hidden /> : <ChevronRight className="size-4" aria-hidden />}
                  </button>
                : <span className="size-7 shrink-0" aria-hidden />)}
              <button type="button" onClick={() => setOpen(p)} className="flex min-w-0 flex-1 items-center gap-3 rounded-lg py-0.5 text-left">
                <span className={cn("grid size-9 shrink-0 place-items-center rounded-full text-xs font-semibold", lvl === 1 ? "bg-primary-soft text-primary" : "bg-muted")}>{initials(p.name)}</span>
                <span className="min-w-0">
                  <span className="block truncate font-medium">{p.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {p.job} · {p.pn}{!tree && lvl > 1 && ` · reports to ${BY.get(p.to)?.name}`}
                  </span>
                </span>
              </button>
              {!tree && lvl > 1 && <MetaTag className="hidden md:inline-flex">Indirect · L{lvl}</MetaTag>}
              <span className="hidden sm:inline"><StatusPill icon={false}>{p.pay === "hourly" ? "Hourly" : "Salaried"}</StatusPill></span>
              {off && <StatusPill tone={off[5] === "Approved" ? "info" : "neutral"} icon={false} className="hidden sm:inline-flex">Away {fmtSpan(off[1], off[2])}</StatusPill>}
              {pto <= LOW_PTO
                ? <StatusPill tone="warning">{pto} h PTO</StatusPill>
                : <span className="hidden w-[4.5rem] text-right text-xs text-muted-foreground tabular-nums lg:inline">{pto} h PTO</span>}
              {team > 0 && (
                <button type="button" onClick={() => drill(p.pn)} title={`Open ${p.name}'s team`} aria-label={`Open ${p.name}'s team (${team} direct)`}
                  className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-primary hover:bg-primary-soft">
                  <Users className="size-3.5" aria-hidden /> {team}
                </button>
              )}
            </li>
          )
        })}
      </ul>
      <p className="text-xs text-muted-foreground">
        Managers see direct and indirect reports and the projects they work on; employees who are not managers see only their assigned projects and the people on them (DEC-026).
        Leave balances and time off are UKG data from the Spiro UAT snapshot of {LEAVE_SYNCED}; shown by UKG subtype.
      </p>

      <PersonPanel p={open} onClose={() => setOpen(null)} onDrill={drill} />
    </div>
  )
}

function Stat({ label, value, tone, pressed, onClick, className }: { label: string; value: number; tone?: "warning"; pressed?: boolean; onClick?: () => void; className?: string }) {
  const body = <>
    <dt className="text-xs text-muted-foreground">{label}</dt>
    <dd className={cn("text-2xl font-semibold tabular-nums", tone === "warning" && "text-warning")}>{value}</dd>
  </>
  return onClick
    ? <button type="button" onClick={onClick} aria-pressed={pressed} title={pressed ? "Show everyone" : "Show only these people"}
        className={cn("bg-card px-4 py-3 text-left transition-colors hover:bg-muted", pressed && "bg-warning-soft hover:bg-warning-soft")}>{body}</button>
    : <div className={cn("bg-card px-4 py-3", className)}>{body}</div>
}

function PersonPanel({ p, onClose, onDrill }: { p: OrgPerson | null; onClose: () => void; onDrill: (pn: string) => void }) {
  const mine = p ? ORG_ENTRIES.filter(e => e.pn === p.pn) : []
  const entries = mine.slice(-10).reverse()
  const total = entries.reduce((s, e) => s + e.hours, 0)
  const projects = Object.entries(mine.reduce<Record<string, number>>((m, e) => (e.project && (m[e.project] = (m[e.project] || 0) + e.hours), m), {}))
    .sort((a, b) => b[1] - a[1])
  const below = p ? reportsOf(KIDS, p.pn) : []
  // Only people with demo hours can be opened; the rest come from the UKG org chart alone.
  const hoursId = p ? (Object.keys(PERSONAS) as PersonaId[]).find(id => PERSONAS[id].pn === p.pn) : undefined
  const actAs = useDemo(st => st.actAs)
  const bal = p ? ORG_BALANCES[p.pn] || [] : null
  const next = p ? upcoming(p.pn) : []
  return (
    <ResponsivePanel open={!!p} onOpenChange={o => !o && onClose()} title={p?.name} description={p && `${p.job} · ${p.pn}`}>
      {p && bal && (
        <div className="space-y-6 text-sm">
          <dl className="grid grid-cols-2 gap-3">
            <div><dt className="text-xs text-muted-foreground">Pay type</dt><dd>{p.pay === "hourly" ? "Hourly" : "Salaried"}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Reports to</dt><dd>{BY.get(p.to)?.name || p.to}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Site</dt><dd>{p.site || "—"}</dd></div>
            <div><dt className="text-xs text-muted-foreground">Access profile</dt><dd>{p.profile || "—"}</dd></div>
          </dl>

          {hoursId && (
            <Button className="w-full" onClick={() => { onClose(); actAs(hoursId) }}>
              <Clock aria-hidden /> Open {p.pay === "hourly" ? "timecard" : "project hours"}
            </Button>
          )}

          {below.length > 0 && (
            <section className="flex items-center justify-between gap-3 rounded-xl bg-muted px-3 py-2.5">
              <p>Manages <b>{below.filter(r => r.lvl === 1).length}</b> direct and <b>{below.filter(r => r.lvl > 1).length}</b> indirect reports</p>
              <Button size="sm" variant="outline" onClick={() => onDrill(p.pn)}><Users aria-hidden /> Open team</Button>
            </section>
          )}

          <section className="space-y-3">
            <h3 className="flex items-center gap-2 font-semibold">Leave balance <MetaTag>UKG · {LEAVE_SYNCED}</MetaTag></h3>
            {CODES.map(([label, i]) => {
              const avail = bal[i] ?? 0, taken = bal[i + 1] ?? 0, planned = bal[i + 2] ?? 0
              return (
                <div key={label} className="space-y-1">
                  <div className="flex justify-between gap-3">
                    <span>{label}</span>
                    <span className="tabular-nums"><b>{avail} h</b> <span className="text-muted-foreground">available · {taken} h taken{planned > 0 && ` · ${planned} h booked`}</span></span>
                  </div>
                  <Progress value={avail + taken + planned > 0 ? (Math.max(avail, 0) / (avail + taken + planned)) * 100 : 0} aria-label={`${label} balance`}
                    className={cn("h-1.5", i === 0 && avail <= LOW_PTO && "[&>*]:bg-warning")} />
                </div>
              )
            })}
          </section>

          <section className="space-y-2">
            <h3 className="font-semibold">Upcoming leave</h3>
            {next.length === 0
              ? <p className="text-muted-foreground">No approved or pending leave from today on.</p>
              : <ul className="divide-y divide-border rounded-xl border border-border">
                  {next.map(([, a, b, h, type, status]) => (
                    <li key={a} className="flex items-center justify-between gap-3 px-3 py-2">
                      <span>{fmtSpan(a, b)}</span>
                      <span className="text-xs text-muted-foreground">{TYPE_LABEL[type]}{h < 8 && ` · ${h} h/day`}</span>
                      <StatusPill tone={status === "Approved" ? "success" : "warning"}>{status === "Approved" ? "Approved" : "Pending"}</StatusPill>
                    </li>
                  ))}
                </ul>}
          </section>

          {projects.length > 0 && (
            <section className="space-y-2">
              <h3 className="font-semibold">Projects worked on</h3>
              <ul className="flex flex-wrap gap-1.5">
                {projects.map(([code, h]) => <li key={code}><MetaTag>{code} · {h.toFixed(1)} h</MetaTag></li>)}
              </ul>
            </section>
          )}

          <section className="space-y-2">
            <h3 className="font-semibold">Recent hours</h3>
            {entries.length === 0
              ? <p className="text-muted-foreground">No timecard spans synced for this person yet.</p>
              : <>
                  <ul className="divide-y divide-border rounded-xl border border-border">
                    {entries.map(e => (
                      <li key={e.start} className="flex items-center justify-between gap-3 px-3 py-2">
                        <span>{e.day} · {fmtTime(e.start)}–{fmtTime(e.end)}</span>
                        <span className="text-xs text-muted-foreground">{e.project ? `Project ${e.project}` : "No project"} {e.sub && `· ${e.sub}`}</span>
                        <span className="font-medium tabular-nums">{e.hours.toFixed(2)} h</span>
                      </li>
                    ))}
                  </ul>
                  <p className="text-xs text-muted-foreground">Last {entries.length} spans: {total.toFixed(2)} h</p>
                </>}
          </section>
        </div>
      )}
    </ResponsivePanel>
  )
}

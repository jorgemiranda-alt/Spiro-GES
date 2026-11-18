import { useState } from "react"
import { ArrowLeft, Check, ChevronsUpDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { PERSONAS, type PersonaId } from "@/data/reference-data"
import { ORG } from "@/data/org.generated"
import { childrenOf, reportsOf } from "@/lib/org-tree"
import { isManager } from "@/features/time-off/time-off-model"
import { useDemo } from "@/store/store"

/** UKG lists people as "Last, First". */
const lastFirst = (name: string) => { const w = name.split(" "); return w.length > 1 ? `${w.at(-1)}, ${w.slice(0, -1).join(" ")}` : name }

const kind = (id: PersonaId) => { const P = PERSONAS[id]; return [P.pn, P.type === "salary" ? "Salaried" : P.type === "approver" ? "Manager" : "Hourly"].filter(Boolean).join(" · ") }

/** Initials disc in the sidebar profile's colours. */
const Initials = ({ of, small }: { of: string; small?: boolean }) => (
  <span aria-hidden className={`grid shrink-0 place-items-center rounded-full bg-citron font-semibold text-nav ${small ? "size-7 text-[11px]" : "size-9 text-[13px]"}`}>{of}</span>
)

const ORG_BY = new Map(ORG.map(p => [p.pn, p]))
const ORG_KIDS = childrenOf(ORG)

/** Demo people a manager can open hours for: everyone below them in the UKG reporting lines (DEC-026) who has demo hours. */
export function hoursTeam(mgr: PersonaId) {
  const level = new Map(reportsOf(ORG_KIDS, PERSONAS[mgr].pn || "").map(r => [r.p.pn, r.lvl]))
  return (Object.keys(PERSONAS) as PersonaId[])
    .filter(id => id !== mgr && level.has(PERSONAS[id].pn || ""))
    .map(id => ({ id, lvl: level.get(PERSONAS[id].pn!)!, via: ORG_BY.get(ORG_BY.get(PERSONAS[id].pn!)!.to)?.name || "" }))
    .sort((a, b) => lastFirst(PERSONAS[a.id].name).localeCompare(lastFirst(PERSONAS[b.id].name)))
}

/** First name of the employee a manager is working for, or null on the manager's own screens. */
export function useActingFor() {
  const persona = useDemo(st => st.s.persona)
  const stored = useDemo(st => st.s.actingAs)
  return stored && stored !== persona ? PERSONAS[persona].name.split(" ")[0] : null
}

/** UKG-style employee bar: a manager picks someone in their team and works on their hours. */
export function EmployeeSwitcher() {
  const persona = useDemo(st => st.s.persona)
  const stored = useDemo(st => st.s.actingAs)
  const actAs = useDemo(st => st.actAs)
  const [pickOpen, setPickOpen] = useState(false)
  const actingAs = stored && stored !== persona ? stored : null
  const mgr = actingAs || (isManager(persona) ? persona : null)
  if (!mgr) return null
  const team = hoursTeam(mgr)
  if (!team.length) return null
  // The manager comes first, like UKG's own timecard in the employee list; then direct, then indirect reports.
  const groups: [string, { id: PersonaId; note?: string }[]][] = [
    ["", [{ id: mgr }]],
    ["Direct reports", team.filter(r => r.lvl === 1).map(r => ({ id: r.id }))],
    ["Indirect reports", team.filter(r => r.lvl > 1).map(r => ({ id: r.id, note: `via ${r.via}` }))],
  ]
  const P = PERSONAS[persona]
  const open = (id: PersonaId) => actAs(id === mgr ? null : id)

  return (
    <section aria-label="Employee" className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b pb-3">
      <div className="flex min-w-0 items-center gap-2.5 max-sm:flex-1">
        {/* Searchable like UKG's employee lookup: by name or person number. */}
        <Popover open={pickOpen} onOpenChange={setPickOpen}>
          <PopoverTrigger asChild>
            {/* Same shape as the sidebar profile card, on the light page surface. */}
            <button
              type="button"
              role="combobox"
              aria-expanded={pickOpen}
              aria-label="Choose employee"
              className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl border bg-card p-2 pr-3 text-left shadow-soft outline-none transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 data-[state=open]:ring-2 data-[state=open]:ring-primary/40 sm:w-72 sm:flex-none"
            >
              <Initials of={P.initials} />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate font-medium">{lastFirst(P.name)}{persona === mgr ? " (me)" : ""}</span>
                <span className="block truncate text-[13px] text-muted-foreground tabular-nums">{kind(persona)}</span>
              </span>
              <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-72 p-0">
            <Command>
              <CommandInput placeholder="Search name or person number" />
              <CommandList>
                <CommandEmpty>No employee found.</CommandEmpty>
                {groups.filter(([, g]) => g.length).map(([heading, g]) => (
                  <CommandGroup key={heading || "me"} heading={heading || undefined}>
                    {g.map(({ id, note }) => (
                      <CommandItem key={id} value={`${PERSONAS[id].name} ${lastFirst(PERSONAS[id].name)} ${PERSONAS[id].pn || ""}`} onSelect={() => { setPickOpen(false); open(id) }}>
                        <Initials of={PERSONAS[id].initials} small />
                        <span className="min-w-0 flex-1 leading-tight">
                          <span className="block truncate">{lastFirst(PERSONAS[id].name)}{id === mgr ? " (me)" : ""}</span>
                          <span className="block truncate text-xs text-muted-foreground tabular-nums">{kind(id)}{note && ` · ${note}`}</span>
                        </span>
                        {id === persona && <Check className="text-primary" />}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                ))}
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </div>

      <div className="ml-auto flex items-center gap-3">
        {actingAs && (
          <Button variant="ghost" size="sm" className="h-8" onClick={() => actAs(null)} title={`Edits are logged under ${PERSONAS[mgr].name}`}>
            <ArrowLeft /> My timecard
          </Button>
        )}
      </div>
    </section>
  )
}

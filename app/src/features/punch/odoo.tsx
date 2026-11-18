import { useState } from "react"
import { Check, ChevronsUpDown, Plus, Search, Settings2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Switch } from "@/components/ui/switch"
import { ResponsivePanel } from "@/components/app/responsive-panel"
import { StatusPill } from "@/components/app/status"
import { ODOO_DETAILS, PERSONAS, PROJECTS } from "@/data/reference-data"
import { assigned, HIDE_AHEAD_DAYS, isPunchOdooHidden, startNote } from "@/lib/engine"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { useDemo } from "@/store/store"

/** Optional Odoo project for the next Punch In, searchable (PU-05). */
export function OdooProjectPicker({ codes, value, onChange, onManage }: { codes: string[]; value: string; onChange: (code: string) => void; onManage: () => void }) {
  const [open, setOpen] = useState(false)
  const { t } = useT()
  const p = value ? PROJECTS[value] : null
  return (
    <div className="space-y-1.5">
      <span className="text-sm font-medium" id="odoo-project-label">{t("odooProject")} <span className="font-normal text-muted-foreground">{t("optional")}</span></span>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            role="combobox"
            aria-expanded={open}
            aria-labelledby="odoo-project-label"
            className="flex h-11 w-full items-center gap-2 rounded-lg border border-input bg-card px-3 text-left text-[15px] data-[state=open]:border-ring"
          >
            <span className={cn("min-w-0 flex-1 truncate", !p && "text-muted-foreground")}>{p ? `${value} · ${p.name}` : t("noProject")}</span>
            <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[--radix-popover-trigger-width] min-w-72 rounded-2xl p-0">
          <Command>
            <CommandInput placeholder="Search projects" />
            <CommandList>
              <CommandEmpty>No matching active projects.</CommandEmpty>
              <CommandGroup>
                <CommandItem value="__none" onSelect={() => { onChange(""); setOpen(false) }}>
                  <Check className={cn("size-4", value ? "opacity-0" : "opacity-100")} /> {t("noProject")}
                </CommandItem>
                {codes.map(c => (
                  <CommandItem key={c} value={`${c} ${PROJECTS[c].name} ${PROJECTS[c].client}`} onSelect={() => { onChange(c); setOpen(false) }} className="items-start">
                    <Check className={cn("mt-0.5 size-4", value === c ? "opacity-100" : "opacity-0")} />
                    <span className="min-w-0">
                      <span className="block font-medium">{c} · {PROJECTS[c].name}</span>
                      <span className="block text-xs text-muted-foreground">{PROJECTS[c].client}</span>
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
              <CommandSeparator />
              <CommandGroup>
                <CommandItem value="__manage" onSelect={() => { setOpen(false); onManage() }}>
                  <Settings2 className="size-4" /> Manage Odoo projects
                </CommandItem>
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  )
}

const odooText = (code: string) => {
  const o = ODOO_DETAILS[code]
  return o ? [o.stage, o.type, o.booth, o.job, o.division, ...o.lines.flatMap(l => [l[0], l[2], l[3]])].join(" ") : ""
}

/** Odoo project details and order lines, from the UAT snapshot (no customer, salesperson, PO or prices). */
function OdooDetails({ code }: { code: string }) {
  const o = ODOO_DETAILS[code]
  if (!o) return null
  const facts: [string, string][] = [["Stage", o.stage], ["Project type", o.type], ["Booth", o.booth], ["Job type", o.job], ["Division", o.division],
    ["Event dates", o.start ? `${o.start} – ${o.end}` : ""], ["Deadline", o.deadline], ["Probability", `${o.probability}%`]]
  return (
    <details className="mt-1 group">
      <summary className="cursor-pointer text-xs font-medium text-primary">Odoo details · {o.lines.length} order lines</summary>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
        {facts.filter(([, v]) => v).map(([k, v]) => <div key={k} className="contents"><dt className="text-muted-foreground">{k}</dt><dd>{v}</dd></div>)}
      </dl>
      <ul className="mt-2 divide-y rounded-lg border text-xs">
        {o.lines.map((l, i) => (
          <li key={i} className="flex gap-2 px-2 py-1.5">
            <span className="min-w-0 flex-1"><span className="block truncate">{l[3] || l[2]}</span><span className="block truncate text-muted-foreground">{l[0]} · {l[1]} · {l[2]}</span></span>
            <span className="shrink-0 tabular-nums">{l[4]} {l[5]}</span>
          </li>
        ))}
      </ul>
    </details>
  )
}

/** Choose which Odoo projects appear in the Punch list, and add more from the catalog. */
export function ManageOdooPanel({ open, onOpenChange, onAdded }: { open: boolean; onOpenChange: (v: boolean) => void; onAdded: (code: string) => void }) {
  const s = useDemo(st => st.s)
  const setHidden = useDemo(st => st.setPunchOdooHidden)
  const addOdoo = useDemo(st => st.addOdooProject)
  const [catalog, setCatalog] = useState(false)
  const [q, setQ] = useState("")
  const emp = s.persona
  // DEC-016: projects come from Odoo assignments; only managers (or a manager acting for an employee) add from the catalog. Admins work in the CloudApper app (DEC-038).
  const canAdd = PERSONAS[s.actingAs || s.persona]?.type === "approver"
  const list = assigned(s, emp)
  const inList = new Set(list)
  const query = q.trim().toLocaleLowerCase()
  const matches = Object.entries(PROJECTS).filter(([code, p]) =>
    ODOO_DETAILS[code] && (p.startIn || 0) <= HIDE_AHEAD_DAYS && !inList.has(code) &&
    (!query || [code, p.name, p.client, p.show, p.umbrella, odooText(code)].join(" ").toLocaleLowerCase().includes(query)))
  const group = (title: string, codes: string[], empty: string) => (
    <section className="space-y-2">
      <h3 className="flex items-center gap-2 text-sm font-semibold">{title} <StatusPill icon={false}>{codes.length}</StatusPill></h3>
      {codes.length ? (
        <ul className="divide-y rounded-2xl border bg-card">
          {codes.map(c => {
            const on = !isPunchOdooHidden(s, emp, c), note = startNote(c)
            return (
              <li key={c}>
                <label className="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-3">
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="block font-medium">{c} · {PROJECTS[c].name}</span>
                    <span className="block truncate text-muted-foreground">{PROJECTS[c].client}{note ? ` · ${note}` : ""}</span>
                  </span>
                  <Switch checked={on} onCheckedChange={v => setHidden(c, !v)} aria-label={`Show ${c} in the Punch project list`} />
                </label>
              </li>
            )
          })}
        </ul>
      ) : <p className="text-sm text-muted-foreground">{empty}</p>}
    </section>
  )
  return (
    <ResponsivePanel
      open={open}
      onOpenChange={v => { onOpenChange(v); if (!v) { setCatalog(false); setQ("") } }}
      title={catalog ? "Add projects from Odoo" : "Manage Odoo projects"}
      description={catalog ? "Search all Odoo projects synced to UAT. Open a project to see its Odoo details and order lines." : "Choose which active Odoo projects appear in the Punch project list."}
      footer={
        <>
          {catalog && <Button variant="outline" size="lg" onClick={() => setCatalog(false)}>Back</Button>}
          <Button size="lg" onClick={() => onOpenChange(false)}>Done</Button>
        </>
      }
    >
      {catalog && canAdd ? (
        <div className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input type="search" autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Project, event, division, order, or product" aria-label="Search Odoo projects" className="pl-9" />
          </div>
          <ul className="divide-y rounded-2xl border">
            {matches.map(([code, p]) => (
              <li key={code} /* not open for hours: badge drops under the details on phones */ className={p.active ? "flex items-center gap-3 px-4 py-3" : "flex flex-col items-start gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-3"}>
                <div className="min-w-0 flex-1 self-stretch text-sm sm:self-auto">
                  <div className="font-medium">{code} · {p.name}</div>
                  <div className="truncate text-muted-foreground">{p.client}{p.show !== "—" ? ` · ${p.show}` : ""}</div>
                  <OdooDetails code={code} />
                </div>
                {p.active
                  ? <Button size="sm" onClick={() => { if (addOdoo(code)) { onAdded(code); toast.success(`${code} added and selected for this punch.`) } }}><Plus /> Add</Button>
                  : <StatusPill icon={false}>{p.stage} · not open for hours</StatusPill>}
              </li>
            ))}
            {!matches.length && <li className="px-4 py-3 text-sm text-muted-foreground">{q ? "No projects match your search." : "No additional projects are available in the demo catalog."}</li>}
          </ul>
        </div>
      ) : (
        <div className="space-y-5">
          {canAdd
            ? <Button variant="outline" className="w-full" onClick={() => setCatalog(true)}><Plus /> Add projects from Odoo</Button>
            : <p className="text-sm text-muted-foreground">Projects come from your Odoo assignments. Ask your manager if a project is missing.</p>}
          {group("Visible", list.filter(c => !isPunchOdooHidden(s, emp, c)), "No visible projects.")}
          {group("Hidden", list.filter(c => isPunchOdooHidden(s, emp, c)), "Nothing is hidden.")}
        </div>
      )}
    </ResponsivePanel>
  )
}

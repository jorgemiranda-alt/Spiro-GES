import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Check } from "lucide-react"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { ResponsivePanel } from "@/components/app/responsive-panel"
import { Notice } from "@/components/app/status"
import { ACTIVITIES, OTHER_TIME, PAYCODES } from "@/data/reference-data"
import { gridWeekOf, laborDefaults } from "@/lib/engine"
import { cn } from "@/lib/utils"
import { useT } from "@/lib/i18n"
import { useDemo } from "@/store/store"

/** Every activity as one flat entry; the value is what the grid row stores ("Group › Activity"). */
const ACTIVITY_LIST = ACTIVITIES.flatMap(g => g.items.length
  ? g.items.map(i => ({ v: `${g.group} › ${i.name}`, group: g.group, name: i.name, def: i.def }))
  : [{ v: g.group, group: "", name: g.group, def: g.def || "" }])

/**
 * Searchable, always-open list: 30 activities are too many for a plain dropdown, and three
 * share the name "Travel", so each row carries its group and definition. Recently used first.
 */
function ActivityPicker({ value, onChange, recent, onWeek }: { value: string; onChange: (v: string) => void; recent: string[]; onWeek: Set<string> }) {
  const row = (a: (typeof ACTIVITY_LIST)[number], key: string) => {
    const taken = onWeek.has(a.v)
    return (
      <CommandItem
        key={key}
        value={`${key} ${a.group} ${a.name} ${a.def}`}
        disabled={taken}
        onSelect={() => onChange(a.v)}
        className={cn("min-h-12 items-start gap-2.5 rounded-lg py-2", value === a.v && "bg-accent")}
      >
        <Check className={cn("mt-0.5 size-4 shrink-0 text-primary", value === a.v ? "opacity-100" : "opacity-0")} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{a.name}</span>
          {a.def && <span className="block text-xs leading-snug text-muted-foreground">{a.def}</span>}
        </span>
        {taken && <span className="shrink-0 text-xs text-muted-foreground">On timecard</span>}
      </CommandItem>
    )
  }
  const recentItems = recent.map(v => ACTIVITY_LIST.find(a => a.v === v)).filter(a => !!a)
  return (
    <Command className="rounded-xl border bg-card" loop filter={(value, search) => (value.toLowerCase().includes(search.trim().toLowerCase()) ? 1 : 0)}>
      {/* Focus search on desktop only: on phones the keyboard would cover the list. */}
      <CommandInput placeholder="Search activities, e.g. training, travel" aria-label="Search activities" autoFocus={typeof window !== "undefined" && window.matchMedia("(min-width: 640px)").matches} />
      <CommandList className="max-h-[min(22rem,45dvh)] scroll-py-2 p-1">
        <CommandEmpty>No activity matches. Try a broader word, like meeting.</CommandEmpty>
        {recentItems.length > 0 && (
          <CommandGroup heading="Recently used">{recentItems.map(a => row(a, `recent:${a.v}`))}</CommandGroup>
        )}
        {ACTIVITIES.map(g => (
          <CommandGroup key={g.group} heading={g.items.length ? g.group : undefined}>
            {ACTIVITY_LIST.filter(a => a.v === g.group || a.group === g.group).map(a => row(a, a.v))}
          </CommandGroup>
        ))}
      </CommandList>
    </Command>
  )
}

/** "Other time": a non-billable activity row (projects are added from the project search). */
export function AddRowPanel({ open, onOpenChange, onAdded }: { open: boolean; onOpenChange: (v: boolean) => void; onAdded: (id: string) => void }) {
  const s = useDemo(st => st.s)
  const addRow = useDemo(st => st.addGridRow)
  const { t } = useT()
  const emp = s.persona
  const d = laborDefaults(emp)
  const [task, setTask] = useState("")
  const paycode = PAYCODES[0]
  const tc = d.tc || ""
  const func = d.func || ""
  const [err, setErr] = useState("")
  const [busy, setBusy] = useState(false)
  const [opened, setOpened] = useState(open)
  if (open !== opened) { setOpened(open); if (open) { setTask(""); setErr("") } }
  // Recent = last week's activities not yet on this week; ones already on this week can't be added twice.
  const weekRows = (off: number) => gridWeekOf(s, emp, s.period + off).rows.filter(r => r.proj === OTHER_TIME && !r.archived && r.task)
  const onWeek = new Set(weekRows(0).map(r => r.task))
  const recent = [...new Set(weekRows(-1).map(r => r.task))].filter(v => !onWeek.has(v)).slice(0, 3)

  const apply = () => {
    if (!task) { setErr("Choose an activity."); return }
    setBusy(true)
    setErr("")
    // UKG validates the labor entry before the row appears.
    setTimeout(() => {
      const problem = addRow({ proj: OTHER_TIME, task, paycode, tc, func })
      setBusy(false)
      if (problem) { setErr(problem); return }
      toast.success(`${task} added as non-billable time.`)
      onOpenChange(false)
      setTask("")
      const week = useDemo.getState().s.grid[emp]
      const rows = week ? Object.values(week).flatMap(w => w.rows) : []
      const added = rows.filter(r => r.proj === OTHER_TIME).at(-1)
      if (added) onAdded(added.id)
    }, 500)
  }

  return (
    <ResponsivePanel
      open={open}
      onOpenChange={onOpenChange}
      title="Add time"
      description="Non-billable work that isn't part of a client project, like meetings, training or admin."
      footer={
        <>
          <Button variant="outline" size="lg" onClick={() => onOpenChange(false)}>{t("cancel")}</Button>
          <Button size="lg" onClick={apply} disabled={busy}>{busy ? "Checking with UKG…" : "Add activity"}</Button>
        </>
      }
    >
      <div className="space-y-4">
        {err && <Notice tone="danger">{err}</Notice>}
        <div className="space-y-1.5">
          <span className="text-sm font-medium">Activity<span className="text-destructive"> *</span></span>
          <ActivityPicker value={task} onChange={v => { setTask(v); setErr("") }} recent={recent} onWeek={onWeek} />
        </div>
      </div>
    </ResponsivePanel>
  )
}

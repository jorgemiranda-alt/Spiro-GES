import { Fragment, useState } from "react"
import { CircleMinus, Plus } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover"
import { LABOR, laborTaskName } from "@/data/reference-data"
import { useDemo } from "@/store/store"
import { fmtClock, fmtDay, fmtH, parseYmd, todayStr, tsTime } from "@/lib/dates"
import { laborDefaults, laborKey, laborParts, type Day, type PaycodeEdit, type Segment } from "@/lib/engine"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import type { Labor, Punch, TimecardChange } from "@/store/types"

const SEARCH = "?search"

export interface DetailsProps {
  title: string
  rows: [string, string][]
  labor?: Partial<Labor>
}

/** The details panel UKG opens on a timecard cell (Punch actions, Paycode actions, Transfer). */
export function Details({ title, rows, labor }: DetailsProps) {
  const fields = labor && [labor.project && (LABOR.opts.proj.find(x => x.v === labor.project)?.l || labor.project), laborTaskName(labor.task), labor.tc, labor.func].filter(Boolean)
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold">{title}</h3>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="font-medium">{v}</dd>
          </div>
        ))}
      </dl>
      {fields && (
        <div className="rounded-xl bg-muted px-3 py-2.5 text-sm">
          <div className="mb-0.5 text-xs font-medium text-muted-foreground">Labor category</div>
          {fields.length ? fields.join(", ") : <span className="text-muted-foreground">No labor category recorded.</span>}
        </div>
      )}
    </div>
  )
}

type Field = "in" | "out" | "xfer" | "pc" | "amt" // pc and amt only open details; they are not editable
/** One grid row: a punched segment, a pay code edit, or a new row (an empty day or one added with +). */
interface Row { key: string; date: string; seg?: Segment; pay?: PaycodeEdit }

const toLabor = (l: Partial<Labor>): Labor => ({ project: l.project || "", task: l.task || "", tc: l.tc || "", func: l.func || "" })
/** ponytail: rounds to the nearest 15 minutes; UKG rounds by each pay rule, read it from UKG when the sync is built. */
const rounded = (hm: string) => { const [h, m] = hm.split(":").map(Number), q = Math.round((h * 60 + m) / 15) * 15; return `${String(Math.floor(q / 60) % 24).padStart(2, "0")}:${String(q % 60).padStart(2, "0")}` }

const cellInput = "h-9 w-full rounded-md border border-transparent bg-transparent px-2 tabular-nums outline-none hover:border-border focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-40"
const selectCls = "h-9 w-full rounded-md border bg-background px-2 text-sm"

/** Edited mark: the small corner triangle UKG puts on an edited cell. */
const EditedMark = () => <span role="img" aria-label="Edited" title="Edited" className="pointer-events-none absolute top-0 right-0 size-0 border-t-[7px] border-l-[7px] border-t-primary border-l-transparent" />

/** A manager edits a timecard (a report's or their own) in place, as in the UKG timecard: type over In/Out, pick a transfer,
    add a row with +, delete a punch row with ⊖, right-click a cell for its details, then send it all with one Save.
    Pay codes and amounts are read-only (DEC-127). */
export function ManagerGrid({ emp, days, who }: { emp: string; days: Day[]; who: string | null }) {
  const { lang, t } = useT()
  const save = useDemo(st => st.managerSaveTimecard)
  const today = todayStr()
  const [vals, setVals] = useState<Record<string, string>>({})
  const [added, setAdded] = useState<Row[]>([])
  const [del, setDel] = useState<Record<string, boolean>>({})
  const [found, setFound] = useState<Labor[]>([])
  const [search, setSearch] = useState<{ row: Row; l: Labor } | null>(null)
  const [ctx, setCtx] = useState<{ x: number; y: number; d: DetailsProps } | null>(null)

  /** Transfers to choose from: the employee's default, the ones on this period, and any found with Search. */
  const def = laborDefaults(emp)
  const labors = new Map<string, Labor>()
  for (const l of [def, ...days.flatMap(d => d.segs.map(s => s.labor)), ...found]) if (l) labors.set(laborKey(l), toLabor(l))

  const original = (r: Row, f: Field) =>
    r.seg ? (f === "in" ? (r.seg.missingIn ? "" : tsTime(r.seg.in.p.t)) : f === "out" ? (r.seg.out && !r.seg.missing && !r.seg.live ? tsTime(r.seg.out.p.t) : "") : f === "xfer" ? laborKey(r.seg.labor || def) : "")
    : ""

  const rowsOf = (d: Day): Row[] => {
    const rows: Row[] = [...d.segs.map((seg, i) => ({ key: `${d.date}:s${i}`, date: d.date, seg })), ...d.edits.map((pay, i) => ({ key: `${d.date}:e${pay.id || i}`, date: d.date, pay }))]
    return [...(rows.length ? rows : [{ key: `${d.date}:blank`, date: d.date }]), ...added.filter(r => r.date === d.date)]
  }
  const all = days.flatMap(rowsOf)
  const get = (r: Row, f: Field) => vals[`${r.key}:${f}`] ?? original(r, f)
  const set = (r: Row, f: Field, v: string) => setVals(x => ({ ...x, [`${r.key}:${f}`]: v }))
  const changed = (r: Row, f: Field) => get(r, f) !== original(r, f)

  const error = (r: Row): string => {
    if (del[r.key]) return ""
    const i = get(r, "in"), o = get(r, "out")
    if (i && o && o <= i) return "Out must be after In."
    if (!r.seg && !r.pay && (i || o) && !(i && o)) return "Enter both In and Out."
    return ""
  }

  /** Everything the Save sends, merged by punch (a transfer punch ends one row and starts the next). */
  const changes = (): TimecardChange[] => {
    const punches = new Map<string, TimecardChange>(), out: TimecardChange[] = []
    const punch = (p: Punch, patch: { time?: string; labor?: Labor }) =>
      punches.set(p.id, { kind: "punch", id: p.id, date: p.t.slice(0, 10), type: p.type, time: tsTime(p.t), ...punches.get(p.id), ...patch } as TimecardChange)
    const xfer = (r: Row) => (get(r, "xfer") ? labors.get(get(r, "xfer")) : undefined)
    for (const r of all) {
      const s = r.seg
      if (s) {
        if (del[r.key]) { if (!s.missingIn) punch(s.in.p, { time: "" }); if (s.out && !s.missing) punch(s.out.p, { time: "" }); continue }
        const labor = changed(r, "xfer") ? xfer(r) : undefined
        if (s.missingIn) { if (changed(r, "in")) out.push({ kind: "punch", date: r.date, type: "IN", time: get(r, "in"), proj: s.proj, task: s.task, labor: labor || s.labor }) }
        else if (changed(r, "in") || labor) punch(s.in.p, { time: get(r, "in"), ...(labor && { labor }) })
        if (changed(r, "out")) s.out && !s.missing ? punch(s.out.p, { time: get(r, "out") }) : out.push({ kind: "punch", date: r.date, type: "OUT", time: get(r, "out"), proj: s.proj, task: s.task, labor: labor || s.labor })
      } else if (!r.pay) {
        const labor = xfer(r)
        if (get(r, "in") && get(r, "out")) out.push({ kind: "punch", date: r.date, type: "IN", time: get(r, "in"), labor }, { kind: "punch", date: r.date, type: "OUT", time: get(r, "out"), labor })
      }
    }
    return [...punches.values(), ...out].filter(c => c.kind === "punch" && (c.time || c.id))
  }

  const errors = all.map(error).filter(Boolean).length
  const pending = changes()
  const discard = () => { setVals({}); setAdded([]); setDel({}) }
  const onSave = () => {
    if (errors || !pending.length) return
    save(emp, pending)
    discard()
    toast.success(`Saved to UKG: ${pending.length} ${pending.length === 1 ? "change" : "changes"}.`)
  }
  const addRow = (date: string) => setAdded(a => [...a, { key: `${date}:n${Date.now()}`, date }])
  const removeRow = (r: Row) => {
    if (r.seg) setDel(x => ({ ...x, [r.key]: !x[r.key] }))
    else setAdded(a => a.filter(x => x.key !== r.key))
  }

  /** What right-click shows on a cell, as UKG's Punch actions / Transfer / Paycode actions panels. */
  const info = (r: Row, f: Field, d: Day): DetailsProps | null => {
    const s = r.seg, date: [string, string] = ["Date", fmtDay(d.date, lang)]
    if (s && (f === "in" || f === "out")) {
      const p = f === "in" ? (!s.missingIn && s.in.p) : (s.out && !s.missing && s.out.p)
      if (!p) return { title: "Punch actions", rows: [date, ["Exceptions", f === "in" ? t("missedIn") : t("missed")]] }
      const exc = d.exc.filter(e => e.pid === p.id).map(e => t(e.label)).join(", ")
      return {
        title: "Punch actions",
        rows: [date, ["Time", fmtClock(tsTime(p.t), lang)], ["Rounded time", fmtClock(rounded(tsTime(p.t)), lang)], ["Override", f === "in" ? (s.in.kind === "Transfer" ? "Transfer punch" : "In punch") : "Out punch"],
          ["Exceptions", exc || "None"], ["Source", p.src], ["Edited", p.edited ? "Yes" : "No"]],
      }
    }
    if (s && f === "xfer") return { title: "Transfer", rows: [date, ["Time", `${fmtClock(s.in.t, lang)} – ${s.out ? fmtClock(s.out.t, lang) : s.live ? "In progress" : t("missed")}`]], labor: s.labor || def }
    if (r.pay && (f === "pc" || f === "amt"))
      return { title: "Paycode actions", rows: [date, ["Pay code", r.pay.holiday ? `${r.pay.label} (${r.pay.paycode})` : r.pay.paycode || r.pay.code], ["Amount", fmtH(r.pay.hours, lang)], ["Source", r.pay.holiday ? "Holiday" : r.pay.id ? "Manager edit" : "Approved time-off request"]] }
    return null
  }
  const onCtx = (r: Row, f: Field, d: Day) => (e: React.MouseEvent<HTMLElement>) => {
    const details = info(r, f, d)
    if (!details) return
    e.preventDefault()
    const b = e.currentTarget.getBoundingClientRect()
    setCtx({ x: e.clientX || b.left, y: e.clientY || b.bottom, d: details })
  }

  const timeCell = (r: Row, f: "in" | "out", d: Day, edited?: boolean) => {
    const live = f === "out" && r.seg?.live
    return (
      <td className="relative px-1 py-1" onContextMenu={onCtx(r, f, d)}>
        {live ? <span className="px-2 text-sm text-success">In progress</span> : !r.pay && (
          <input type="time" aria-label={`${f === "in" ? t("in") : t("out")} ${fmtDay(r.date, lang)}`} value={get(r, f)} disabled={!!del[r.key]}
            onChange={e => set(r, f, e.target.value)}
            className={cn(cellInput, changed(r, f) && "bg-primary-soft", r.seg && !get(r, f) && "border-dashed border-destructive/60")} />
        )}
        {edited && !changed(r, f) && <EditedMark />}
      </td>
    )
  }

  const xferCell = (r: Row, d: Day) => {
    if (r.pay) return <td />
    const s = r.seg, v = get(r, "xfer")
    return (
      <td className="relative px-1 py-1" onContextMenu={onCtx(r, "xfer", d)}>
        <select aria-label={`${t("transfer")} ${fmtDay(r.date, lang)}`} value={v} disabled={!!del[r.key]}
          onChange={e => e.target.value === SEARCH ? setSearch({ row: r, l: toLabor(labors.get(v) || def) }) : set(r, "xfer", e.target.value)}
          className={cn(cellInput, "max-w-56 truncate text-sm", changed(r, "xfer") && "bg-primary-soft", !s && !v && "text-muted-foreground")}>
          {!s && <option value="">Choose:</option>}
          {[...labors].map(([k, l]) => <option key={k} value={k} title={laborParts(l).detail}>{laborParts(l).title}</option>)}
          <option value={SEARCH}>Search…</option>
        </select>
      </td>
    )
  }

  const applySearch = () => {
    if (!search) return
    setFound(f => [...f, search.l])
    set(search.row, "xfer", laborKey(search.l))
    setSearch(null)
  }
  const proj = search && LABOR.opts.proj.find(p => p.v === search.l.project)
  const pick = (k: keyof Labor, label: string, opts: string[], show = (o: string) => o) => search && (
    <label className="grid gap-1 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <select className={selectCls} value={search.l[k]} onChange={e => setSearch({ ...search, l: { ...search.l, [k]: e.target.value, ...(k === "project" && { task: "" }) } })}>
        <option value="" />
        {opts.map(o => <option key={o} value={o}>{show(o)}</option>)}
      </select>
    </label>
  )

  return (
    <div className="hidden overflow-hidden rounded-2xl border bg-card shadow-soft sm:block">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
        <p className="text-sm text-muted-foreground">
          Editing {who ? `${who}'s` : "your"} timecard. Right-click a cell for its details. Changes go to UKG when you save.
          {errors > 0 ? <span className="ml-2 font-medium text-destructive" role="alert">Fix {errors} {errors === 1 ? "row" : "rows"} before saving.</span>
            : pending.length > 0 && <span className="ml-2 font-medium text-foreground">{pending.length} unsaved {pending.length === 1 ? "change" : "changes"}</span>}
        </p>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={discard} disabled={!pending.length && !added.length && !Object.keys(del).length}>Discard</Button>
          <Button size="sm" onClick={onSave} disabled={!!errors || !pending.length}>Save</Button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1120px] border-collapse text-sm">
          <thead className="bg-muted/60 text-left text-xs font-medium text-muted-foreground">
            <tr>
              <th scope="col" className="w-20 px-2 py-3"><span className="sr-only">Add or delete row</span></th>
              <th scope="col" className="px-3 py-3">{t("date")}</th>
              <th scope="col" className="w-32 px-3 py-3">{t("in")}</th>
              <th scope="col" className="w-32 px-3 py-3">{t("out")}</th>
              <th scope="col" className="w-56 px-3 py-3">{t("transfer")}</th>
              <th scope="col" className="w-60 px-3 py-3">Pay code</th>
              <th scope="col" className="w-24 px-3 py-3">Amount</th>
              <th scope="col" className="px-3 py-3 text-right">{t("hours")}</th>
              <th scope="col" className="px-3 py-3 text-right">{t("daily")}</th>
              <th scope="col" className="px-3 py-3 text-right">{t("cum")}</th>
            </tr>
          </thead>
          <tbody>
            {days.map(d => {
              const rows = rowsOf(d), hol = d.edits.find(e => e.holiday)?.label, dow = parseYmd(d.date).getDay(), paid = d.daily + d.edits.reduce((a, e) => a + e.hours, 0)
              return (
                <Fragment key={d.date}>
                  {rows.map((r, i) => {
                    const first = i === 0, last = i === rows.length - 1, err = error(r), s = r.seg
                    const fromRequest = !!r.pay && !r.pay.id && !r.pay.holiday
                    return (
                      <tr key={r.key} className={cn("border-b border-border/70", first && "border-t border-t-border", (dow === 0 || dow === 6) && "bg-muted/40", d.date === today && "bg-primary-soft/50", del[r.key] && "opacity-50 [&_input]:line-through [&_select]:line-through")}>
                        <td className="px-2 py-1">
                          <span className="flex items-center">
                            <Button variant="ghost" size="icon" className="size-9 text-primary" aria-label={`Add row on ${fmtDay(d.date, lang)}`} onClick={() => addRow(d.date)}><Plus className="size-4" /></Button>
                            <Button variant="ghost" size="icon" className="size-9" disabled={!s && !added.includes(r)}
                              aria-label={del[r.key] ? "Restore row" : "Delete row"} onClick={() => removeRow(r)}>
                              <CircleMinus className="size-4" />
                            </Button>
                          </span>
                        </td>
                        <th scope="row" className="px-3 py-1 text-left font-medium whitespace-nowrap">
                          {first && fmtDay(d.date, lang)}
                          {first && hol && <span className="block text-[11px] leading-tight font-normal text-muted-foreground">{hol}</span>}
                          {err && <span className="block text-xs font-normal text-destructive" role="alert">{err}</span>}
                        </th>
                        {timeCell(r, "in", d, s && !s.missingIn && s.in.p.edited)}
                        {timeCell(r, "out", d, s?.out && !s.missing && s.out.p.edited)}
                        {xferCell(r, d)}
                        <td className={cn("px-3 py-1", fromRequest && "text-info")} onContextMenu={onCtx(r, "pc", d)}>
                          {r.pay && (r.pay.holiday ? r.pay.label : r.pay.paycode || r.pay.code)}
                        </td>
                        <td className={cn("px-3 py-1 text-right tabular-nums", fromRequest && "text-info")} onContextMenu={onCtx(r, "amt", d)}>
                          {r.pay && fmtH(r.pay.hours, lang)}
                        </td>
                        <td className="px-3 py-1 text-right tabular-nums">{s?.hours ? fmtH(s.hours, lang) : ""}</td>
                        <td className="px-3 py-1 text-right font-medium tabular-nums">{last && paid ? fmtH(paid, lang) : ""}</td>
                        <td className="px-3 py-1 text-right text-muted-foreground tabular-nums">{last && d.cum && d.date <= today ? fmtH(d.cum, lang) : ""}</td>
                      </tr>
                    )
                  })}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>

      <Popover open={!!ctx} onOpenChange={o => !o && setCtx(null)}>
        <PopoverAnchor asChild><span className="fixed size-0" style={{ left: ctx?.x, top: ctx?.y }} /></PopoverAnchor>
        <PopoverContent align="start" className="w-80 rounded-2xl p-4 shadow-raised">{ctx && <Details {...ctx.d} />}</PopoverContent>
      </Popover>

      <Dialog open={!!search} onOpenChange={o => !o && setSearch(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Transfer</DialogTitle></DialogHeader>
          <div className="grid gap-3">
            {pick("project", "Project", LABOR.opts.proj.map(p => p.v), v => LABOR.opts.proj.find(p => p.v === v)?.l || v)}
            {!!proj?.tasks.length && pick("task", "Task", proj.tasks, laborTaskName)}
            {pick("tc", "Timecard Code", LABOR.opts.tc)}
            {pick("func", "Function", LABOR.opts.func)}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setSearch(null)}>Cancel</Button>
            <Button onClick={applySearch} disabled={!search?.l.project || (!!proj?.taskReq && !search?.l.task)}>Apply</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

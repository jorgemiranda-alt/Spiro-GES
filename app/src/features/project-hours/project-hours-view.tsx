import { useEffect, useMemo, useState } from "react"
import { CalendarDays, Coffee, Plus, Save, Send, Trash2 } from "lucide-react"
import { typeLabel } from "@/features/time-off/time-off-model"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Highlightable, JourneyTags } from "@/components/app/common"
import { LayoutToggle } from "@/components/app/layout-toggle"
import { MetaTag, Notice, StatusPill, rowTone } from "@/components/app/status"
import { WeekNav } from "@/components/app/week-nav"
import { LABOR, OTHER_TIME, PERSONAS, PROJECTS } from "@/data/reference-data"
import { fmtClock, fmtDay, fmtDayShort, fmtH, fmtWeekday, hm, parseYmd, periodDays, todayStr } from "@/lib/dates"
import { holidayOn, openOn, paycodeEdits, tasksFor, gridValidate, gridWeekOf, isHidden, rowTotal, type GridValidation } from "@/lib/engine"
import { appText, useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { EmployeeSwitcher, useActingFor } from "@/components/app/employee-switcher"
import { useDemo } from "@/store/store"
import type { GridRow } from "@/store/types"
import { AddRowPanel } from "./panels"
import { ProjectSearch } from "./project-search"

interface RowProps {
  row: GridRow
  days: string[]
  editable: boolean
  v: GridValidation
  onHours: (rowId: string, i: number, value: string) => void
}

function HoursInput({ row, i, days, editable, v, onHours, className }: RowProps & { i: number; className?: string }) {
  const { lang, t } = useT()
  const bad = v.bad.has(`${row.id}:${i}`) || (v.dayBad.has(i) && row.h[i] !== "")
  // Days on or after the project left Forecast are read-only; hours already there stay, marked for the approver.
  const closed = !openOn(row.proj, days[i])
  // No hours on days that have not started yet.
  const future = days[i] > todayStr()
  return (
    <input
      inputMode="decimal"
      autoComplete="off"
      value={row.h[i]}
      disabled={!editable || closed || future}
      title={closed ? `Closed for hours: ${row.proj} left Forecast on ${PROJECTS[row.proj].closedFrom}` : future ? "Future day: hours can be entered once the day starts" : undefined}
      aria-invalid={bad || undefined}
      aria-label={`${row.proj} ${fmtDay(days[i], lang)} ${t("hours")}`}
      placeholder="0"
      onChange={e => onHours(row.id, i, e.target.value)}
      onFocus={e => e.target.select()}
      className={cn(
        "h-11 w-full min-w-0 rounded-lg border border-input bg-card px-1 text-center text-base tabular-nums transition-colors outline-none placeholder:text-muted-foreground",
        "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40",
        "disabled:border-transparent disabled:bg-muted/60 disabled:text-muted-foreground",
        days[i] === todayStr() && "border-primary/50",
        bad && "border-destructive bg-destructive-soft text-destructive",
        closed && row.h[i] !== "" && "disabled:bg-warning-soft disabled:text-warning",
        className,
      )}
    />
  )
}

/** Shown on a project that left Forecast this week: from when hours are closed, and any hours already entered after that. */
function StageNote({ proj, lines, days }: { proj: string; lines: GridRow[]; days: string[] }) {
  const { lang } = useT()
  const forName = useActingFor() // a manager working on this employee's hours is the approver
  const p = PROJECTS[proj]
  if (!p.closedFrom) return null
  const after = lines.reduce((a, r) => a + r.h.reduce((b, x, i) => b + (openOn(proj, days[i]) ? 0 : Number(String(x).replace(",", ".")) || 0), 0), 0)
  return (
    <Notice tone="warning" className="mt-2 text-sm">
      Odoo moved this project to <b>{p.stage}</b> on {fmtDay(p.closedFrom, lang)}. Days from then on are closed for hours.
      {after > 0 && (forName
        ? <> <b>{fmtH(after, lang)} h</b> were entered after that date (highlighted). Check them before approving.</>
        : <> {fmtH(after, lang)} h entered after that date stay on the line and go to the approver for review.</>)}
    </Notice>
  )
}

function TaskSelect({ row, siblings = [], editable, invalid, quiet }: { row: GridRow; siblings?: GridRow[]; editable: boolean; invalid: boolean; quiet?: boolean }) {
  const setTask = useDemo(st => st.setGridTask)
  const { t } = useT()
  const p = PROJECTS[row.proj], mine = tasksFor(useDemo(st => st.s.persona), row.proj)
  // A task already on another line of this project is not offered twice.
  const options = [...new Set([...(row.task ? [row.task] : []), ...mine])].filter(x => x === row.task || !siblings.some(r => r.id !== row.id && r.task === x))
  if (p.tasks.length < 2 && !p.taskReq) return row.task ? (quiet ? <span className="truncate text-sm text-muted-foreground">{row.task}</span> : <MetaTag>{t("task")}: {row.task}</MetaTag>) : null
  // Each line is one task, chosen when the line is added; only a line still missing its task needs a picker.
  if (row.task) {
    // Other time stores "Group › Activity": lead with the activity, keep the group as context.
    const [group, name] = row.task.includes(" › ") ? row.task.split(" › ") : ["", row.task]
    return (
      <span className={cn("min-w-0 truncate", quiet ? "text-sm font-medium" : "font-medium")} title={row.task}>
        {name}{group && <span className="font-normal text-muted-foreground"> · {group}</span>}
      </span>
    )
  }
  return (
    <Select value={row.task} onValueChange={v => setTask(row.id, v)} disabled={!editable}>
      <SelectTrigger size="sm" aria-label={`${row.proj} ${t("task")}`} aria-invalid={invalid || undefined} className={cn(
        "max-w-full",
        quiet
          ? "-ml-2 h-8 w-auto min-w-0 gap-1 border-transparent *:data-[slot=select-value]:!block *:data-[slot=select-value]:min-w-0 *:data-[slot=select-value]:truncate bg-transparent px-2 text-sm text-muted-foreground shadow-none hover:bg-muted hover:text-foreground data-[size=sm]:h-8"
          : "h-8 rounded-md text-xs data-[size=sm]:h-8",
      )}>
        <SelectValue placeholder={`Choose a ${t("task").toLowerCase()}`} />
      </SelectTrigger>
      <SelectContent>{options.map(x => <SelectItem key={x} value={x}>{x}</SelectItem>)}</SelectContent>
    </Select>
  )
}

/** Removes one line after a confirmation; Undo in the toast restores it with its hours. Approved or locked lines can't be removed. */
function RemoveLineButton({ row, editable }: { row: GridRow; editable: boolean }) {
  const setRemoved = useDemo(st => st.setGridRowRemoved)
  const { lang, t } = useT()
  const [open, setOpen] = useState(false)
  if (!editable) return null
  const label = row.task ? (row.task.split(" › ").at(-1) as string) : row.proj
  const h = rowTotal(row.h)
  const where = PROJECTS[row.proj].nonBill ? "Other time" : `${row.proj} · ${PROJECTS[row.proj].name}`
  const remove = () => {
    setOpen(false)
    setRemoved(row.id, true)
    toast(`Removed ${label}${h ? ` · ${fmtH(h, lang)} h` : ""}.`, { action: { label: "Undo", onClick: () => setRemoved(row.id, false) } })
  }
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="size-9 shrink-0 text-muted-foreground hover:bg-destructive-soft hover:text-destructive"
        aria-label={`Remove ${label}`}
        title={`Remove ${label}`}
        onClick={() => setOpen(true)}
      >
        <Trash2 />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent role="alertdialog" className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Remove {label}?</DialogTitle>
            <DialogDescription>
              {h
                ? <>This removes the line from {where} for this week, including <b className="font-semibold text-foreground tabular-nums">{fmtH(h, lang)} h</b> you entered.</>
                : <>This removes the line from {where} for this week. No hours are entered on it.</>}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" size="lg" onClick={() => setOpen(false)} autoFocus>{t("cancel")}</Button>
            <Button variant="destructive" size="lg" onClick={remove}>Remove line</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

/** Lines grouped by project in first-seen order: each task is its own line, and the project gets a total. */
function byProject(rows: GridRow[]) {
  const groups = new Map<string, GridRow[]>()
  rows.forEach(r => groups.set(r.proj, [...(groups.get(r.proj) || []), r]))
  return [...groups.entries()]
    .sort(([a], [b]) => Number(!!PROJECTS[a].nonBill) - Number(!!PROJECTS[b].nonBill))
    .map(([proj, lines]) => ({ proj, lines, total: lines.reduce((a, r) => a + rowTotal(r.h), 0) }))
}

/** Text label, not color alone, so billable and non-billable read the same for everyone. */
/** Non-billable time is charged to the employee's own department / cost center, i.e. their UKG primary labor account (DEC-057). */
function DeptNote() {
  const { at } = useT()
  const loc = LABOR.byPersona[useDemo(st => st.s.persona)]?.location
  return <>{at("nbCharged", { dept: loc ?? "—" })}</>
}

const BillTag = ({ proj }: { proj: string }) => PROJECTS[proj].nonBill
  ? <span className="ml-2 inline-flex rounded-full border border-dashed px-2 py-0.5 align-middle text-xs font-medium text-muted-foreground">Non-billable</span>
  : null

/** Adds a line for a task not yet on this project, picked from a short menu. */
function AddTaskButton({ proj, lines, disabled, onOther }: { proj: string; lines: GridRow[]; disabled: boolean; onOther?: () => void }) {
  const addTask = useDemo(st => st.addGridTask)
  const { at } = useT()
  const mine = tasksFor(useDemo(st => st.s.persona), proj)
  // Other time has 30 activities: open the searchable panel instead of a long menu.
  if (PROJECTS[proj].nonBill) return onOther ? <Button variant="ghost" size="sm" className="-ml-2 text-primary" disabled={disabled} onClick={onOther}><Plus /> Add activity</Button> : null
  const free = mine.filter(x => !lines.some(r => r.task === x))
  if (mine.length < 2 || !free.length) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="-ml-2 text-primary" disabled={disabled}><Plus /> {at("addTask")}</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {free.map(x => <DropdownMenuItem key={x} onSelect={() => addTask(proj, x)}>{x}</DropdownMenuItem>)}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** "Hide" toggle that takes a project off the list (display preference; hours stay on the timecard). */
function ShowSwitch({ proj, total, inline }: { proj: string; total: number; inline?: boolean }) {
  const setHidden = useDemo(st => st.setProjectHidden)
  const { at } = useT()
  if (PROJECTS[proj].nonBill) return null
  return (
    <label className={cn("flex shrink-0 items-center gap-2 font-medium", inline ? "text-xs text-muted-foreground" : "text-sm")}>
      <span>{at("hide")}</span>
      <Switch
        checked={false}
        aria-label={at("hideProject", { code: proj })}
        onCheckedChange={() => {
          setHidden(proj, true)
          toast(total ? `${proj} hidden from your list. Its hours stay on the timecard.` : `${proj} hidden from your timecard.`, { action: { label: "Undo", onClick: () => setHidden(proj, false) } })
        }}
      />
    </label>
  )
}

/** The week's paycode edits from UKG (holidays, approved leave), one read-only line per paycode (DEC-118). */
function useWeekEdits(days: string[]) {
  const s = useDemo(st => st.s)
  return useMemo(() => {
    const lines = new Map<string, { code: string; holiday: boolean; paycode?: string; h: number[] }>()
    days.forEach((d, i) => paycodeEdits(s, s.persona, d).forEach(e => {
      const l = lines.get(e.code) ?? { code: e.code, holiday: !!e.holiday, paycode: e.paycode, h: Array(7).fill(0) }
      l.h[i] += e.hours
      lines.set(e.code, l)
    }))
    const rows = [...lines.values()]
    return { rows, byDay: days.map((_, i) => rows.reduce((a, l) => a + l.h[i], 0)) }
  }, [s, days])
}
const editName = (lang: string, l: { code: string; holiday: boolean; paycode?: string }) => l.paycode || (l.holiday ? "Holiday" : typeLabel(lang, l.code))

function ClassicGrid({ rows, days, editable, v, onHours, locked, onOther }: { rows: GridRow[]; days: string[]; editable: (r: GridRow) => boolean; v: GridValidation; onHours: RowProps["onHours"]; locked: boolean; onOther: () => void }) {
  const { lang, t, at } = useT()
  const cols = days.map((d, i) => ({ d, i }))
  const emp = useDemo(st => st.s.persona)
  const edits = useWeekEdits(days)
  return (
    <div className="overflow-hidden rounded-2xl border bg-card shadow-soft">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <thead className="bg-muted/60 text-xs font-medium text-muted-foreground">
            <tr>
              <th scope="col" className="sticky left-0 z-10 min-w-56 bg-muted px-4 py-3 text-left">{t("project")} / {t("task")}</th>
              {cols.map(({ d }) => (
                <th key={d} scope="col" className={cn("px-1.5 py-3 text-center", d === todayStr() && "text-primary")}>
                  {fmtWeekday(d, lang)} <span className="tabular-nums">{parseYmd(d).getDate()}</span>
                  {holidayOn(emp, d) && <span className="block text-[10px] leading-tight font-normal text-primary">{holidayOn(emp, d)}</span>}
                </th>
              ))}
              <th scope="col" className="px-4 py-3 text-right">{at("total")}</th>
            </tr>
          </thead>
          <tbody>
            {byProject(rows).flatMap(({ proj, lines, total }) => [
              // The project has its own line, so each task line below lines up with its own hours.
              <tr key={`${proj}-head`} data-project={proj} className="border-t outline-none">
                <th scope="rowgroup" colSpan={cols.length + 2} className="sticky left-0 bg-card px-4 pt-3 pb-1 text-left font-semibold">
                  <div className="flex items-center justify-between gap-3">
                    <span>{proj === OTHER_TIME ? PROJECTS[proj].name : <>{proj} <span className="font-normal text-muted-foreground">{PROJECTS[proj].name}</span></>}<BillTag proj={proj} />{PROJECTS[proj].nonBill && <span className="block text-xs font-normal text-muted-foreground"><DeptNote /></span>}</span>
                    <ShowSwitch proj={proj} total={total} inline />
                  </div>
                  <StageNote proj={proj} lines={lines} days={days} />
                </th>
              </tr>,
              ...lines.map(r => (
                <tr key={r.id} data-row={r.id} className={cn(r.status === "Rejected" && "bg-destructive-soft/40")}>
                  <th scope="row" className="sticky left-0 z-10 bg-card py-1.5 pr-4 pl-7 text-left align-middle font-normal">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <TaskSelect row={r} siblings={lines} editable={editable(r)} invalid={v.badTask.has(r.id)} />
                      {r.status !== "Draft" && r.status !== "Recorded" && <StatusPill tone={rowTone(r.status)}>{r.auto ? appText(lang, "phAutoApproved") : r.status}</StatusPill>}
                      <span className="ml-auto"><RemoveLineButton row={r} editable={editable(r)} /></span>
                    </div>
                    {r.note && <p className="mt-1.5 text-xs text-destructive"><b>Note from approver:</b> {r.note}</p>}
                  </th>
                  {cols.map(({ i }) => (
                    <td key={i} className="px-1 py-1.5 align-middle">
                      <HoursInput row={r} i={i} days={days} editable={editable(r)} v={v} onHours={onHours} />
                    </td>
                  ))}
                  <td className={cn("px-4 py-1.5 text-right align-middle tabular-nums", lines.length === 1 && "font-semibold")}>{fmtH(rowTotal(r.h), lang)}</td>
                </tr>
              )),
              <tr key={`${proj}-total`} className="text-sm">
                <th scope="row" className="sticky left-0 z-10 bg-card py-1 pr-4 pl-7 text-left align-middle font-normal">
                  <AddTaskButton proj={proj} lines={lines} disabled={locked} onOther={onOther} />
                </th>
                <td colSpan={cols.length} className="px-1 py-1 text-right align-middle text-muted-foreground">{lines.length > 1 ? (PROJECTS[proj].nonBill ? "Non-billable total" : at("projectTotal")) : ""}</td>
                <td className="px-4 py-1 text-right align-middle font-semibold tabular-nums">{lines.length > 1 ? fmtH(total, lang) : ""}</td>
              </tr>,
            ])}
            {!rows.length && <tr><td colSpan={cols.length + 2} className="px-4 py-6 text-center text-muted-foreground">No rows. Choose Add project to start.</td></tr>}
            {edits.rows.length > 0 && <>
              <tr className="border-t">
                <th scope="rowgroup" colSpan={cols.length + 2} className="sticky left-0 bg-card px-4 pt-3 pb-1 text-left font-semibold">
                  Holidays and leave <span className="font-normal text-muted-foreground">From the UKG timecard, read only</span>
                </th>
              </tr>
              {edits.rows.map(l => (
                <tr key={l.code} className="text-muted-foreground">
                  <th scope="row" className="sticky left-0 z-10 bg-card py-2 pr-4 pl-7 text-left font-normal">
                    <StatusPill tone="info" icon={CalendarDays}>{editName(lang, l)}</StatusPill>
                  </th>
                  {cols.map(({ i }) => <td key={i} className="px-1 py-2 text-center tabular-nums">{l.h[i] ? fmtH(l.h[i], lang) : ""}</td>)}
                  <td className="px-4 py-2 text-right tabular-nums">{fmtH(l.h.reduce((a, b) => a + b, 0), lang)}</td>
                </tr>
              ))}
            </>}
          </tbody>
          <tfoot className="border-t bg-muted/40 text-sm font-medium">
            <tr>
              <th scope="row" className="sticky left-0 z-10 bg-muted px-4 py-3 text-left">{at("dayTotal")}</th>
              {cols.map(({ i }) => (
                <td key={i} className={cn("px-1 py-3 text-center tabular-nums", v.dayBad.has(i) && "text-destructive")}>{fmtH(v.dayTot[i] + edits.byDay[i], lang)}</td>
              ))}
              <td className="px-4 py-3 text-right font-semibold tabular-nums">{fmtH([...v.dayTot, ...edits.byDay].reduce((a, b) => a + b, 0), lang)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}

function ModernCards({ rows, days, editable, v, onHours, locked, onOther }: { rows: GridRow[]; days: string[]; editable: (r: GridRow) => boolean; v: GridValidation; onHours: RowProps["onHours"]; locked: boolean; onOther: () => void }) {
  const { lang, at } = useT()
  const edits = useWeekEdits(days)
  return (
    <ul className="space-y-3">
      {byProject(rows).map(({ proj, lines, total }) => {
        const p = PROJECTS[proj]
        return (
          <li key={proj} data-project={proj} className={cn("rounded-2xl border bg-card p-4 shadow-soft outline-none sm:p-5",lines.some(r => r.status === "Rejected") && "border-destructive/40")}>
            <div className="flex items-start gap-3">
              <span className={cn("mt-2 size-2 shrink-0 rounded-full", total ? "bg-success" : "bg-input")} aria-hidden />
              <div className="min-w-0 flex-1">
                <h3 className="text-[15px] leading-snug font-semibold">{proj === OTHER_TIME ? p.name : <><span className="tabular-nums">{proj}</span> · {p.name}</>}<BillTag proj={proj} /></h3>
                <p className="truncate text-sm text-muted-foreground">{p.nonBill ? <DeptNote /> : [p.client, p.show !== "—" && p.show].filter(Boolean).join(" · ")}</p>
              </div>
              <ShowSwitch proj={proj} total={total} />
            </div>
            <StageNote proj={proj} lines={lines} days={days} />
            {/* One line per task, each with its own week strip; the project total sums the lines. */}
            {lines.map((r, li) => {
              const ed = editable(r)
              return (
                <div key={r.id} data-row={r.id} className={cn(li > 0 && "mt-3 border-t pt-3")}>
                  {r.note && <Notice tone="danger" className="mt-3"><b>Note from approver:</b> {r.note}</Notice>}
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <div className="flex min-w-0 flex-1 items-center gap-1.5">
                      <TaskSelect row={r} siblings={lines} editable={ed} invalid={v.badTask.has(r.id)} quiet />
                      {/* Draft and Recorded (salaried time needs no approval) say nothing new, so only a decision earns a pill. */}
                      {r.status !== "Draft" && r.status !== "Recorded" && <StatusPill tone={rowTone(r.status)}>{r.auto ? appText(lang, "phAutoApproved") : r.status}</StatusPill>}
                    </div>
                    <div className="-mr-2 flex shrink-0 items-center gap-1">
                      <output className="text-sm font-medium tabular-nums">{fmtH(rowTotal(r.h), lang)} h</output>
                      <RemoveLineButton row={r} editable={ed} />
                    </div>
                  </div>
                  {/* The whole week, Monday to Sunday, in one row — like a native week strip. */}
                  <div className="mt-2 grid grid-cols-7 gap-1 sm:gap-2">
                    {days.map((d, i) => (
                      <div key={i} className="min-w-0 space-y-1">
                        <div className={cn(
                          "flex flex-col items-center text-[11px] leading-tight font-medium sm:flex-row sm:justify-center sm:gap-1 sm:text-xs",
                          d === todayStr() ? "text-primary" : i > 4 ? "text-muted-foreground/70" : "text-muted-foreground",
                        )}>
                          <span>{fmtWeekday(d, lang)}</span>
                          <span className={cn("tabular-nums", d === todayStr() && "rounded-full bg-primary px-1.5 text-primary-foreground")}>{parseYmd(d).getDate()}</span>
                        </div>
                        <HoursInput row={r} i={i} days={days} editable={ed} v={v} onHours={onHours} className={cn("px-0", i > 4 && "bg-muted/40")} />
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
            <div className="mt-3 flex min-h-9 items-center justify-between gap-3 border-t pt-2">
              <AddTaskButton proj={proj} lines={lines} disabled={locked} onOther={onOther} />
              <p className="ml-auto shrink-0 text-sm text-muted-foreground">
                {p.nonBill ? "Non-billable total" : at("projectTotal")} <output className="ml-1 text-base font-semibold text-foreground tabular-nums">{fmtH(total, lang)} h</output>
              </p>
            </div>
          </li>
        )
      })}
      {edits.rows.length > 0 && (
        <li className="rounded-2xl border bg-card p-4 shadow-soft sm:p-5">
          <h3 className="text-[15px] font-semibold">Holidays and leave</h3>
          <p className="text-sm text-muted-foreground">From the UKG timecard, read only</p>
          {edits.rows.map(l => (
            <div key={l.code} className="mt-3 border-t pt-3">
              <div className="flex items-center justify-between gap-3">
                <StatusPill tone="info" icon={CalendarDays}>{editName(lang, l)}</StatusPill>
                <output className="text-sm font-medium tabular-nums">{fmtH(l.h.reduce((a, b) => a + b, 0), lang)} h</output>
              </div>
              <div className="mt-2 grid grid-cols-7 gap-1 text-center text-sm tabular-nums sm:gap-2">
                {days.map((d, i) => (
                  <div key={d} className="min-w-0">
                    <div className="text-[11px] font-medium text-muted-foreground">{fmtWeekday(d, lang)}</div>
                    <div className={cn("rounded-md py-1.5", l.h[i] ? "bg-primary-soft text-primary" : "text-muted-foreground")}>{l.h[i] ? fmtH(l.h[i], lang) : "–"}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </li>
      )}
    </ul>
  )
}

export default function ProjectHoursView() {
  const s = useDemo(st => st.s)
  const setHours = useDemo(st => st.setGridHours)
  const saveGrid = useDemo(st => st.saveGrid)
  const { lang, t, at } = useT()
  const emp = s.persona, off = s.period, P = PERSONAS[emp]
  const modern = s.settings.layout === "modern"
  const days = periodDays(off)
  const g = gridWeekOf(s, emp, off)
  const locked = off !== 0 // only the current pay period is editable
  const editable = (r: GridRow) => !locked && r.status !== "Approved" && !r.archived
  const saveDraft = useDemo(st => st.saveGridDraft)
  const addGridTask = useDemo(st => st.addGridTask)
  const [strict, setStrict] = useState(false)
  const [addOpen, setAddOpen] = useState(false)

  useEffect(() => { setStrict(false) }, [emp, off])

  const v = useMemo(() => gridValidate(g, strict, days, d => fmtDayShort(d, lang)), [g, strict, days, lang])
  const rows = g.rows.filter(r => !r.archived)
  // Hidden projects leave the list even with hours; their hours still count in the day and week totals.
  const visible = rows.filter(r => PROJECTS[r.proj].nonBill || !isHidden(s, emp, r.proj))
  const weekTotal = v.dayTot.reduce((a, b) => a + b, 0)
  const nonBillTotal = rows.filter(r => PROJECTS[r.proj].nonBill).reduce((a, r) => a + rowTotal(r.h), 0)
  // Unsent changes live on the lines, so leaving the screen never loses them or marks them as sent.
  const unsent = rows.filter(r => r.unsent && r.status !== "Approved").length

  const onHours = (rowId: string, i: number, value: string) => setHours(rowId, i, value)
  const draft = () => {
    saveDraft()
    toast.success(at("draftSavedToast"))
  }
  const save = () => {
    setStrict(true)
    const result = saveGrid()
    if (!result.ok) { toast.error(result.message); return }
    setStrict(false)
    if (result.message.startsWith("Nothing")) toast(result.message)
    else toast.success(result.message)
  }
  const isSal = P.type === "salary"
  const forName = useActingFor()
  const projectCount = new Set(visible.filter(r => !PROJECTS[r.proj].nonBill).map(r => r.proj)).size
  const loadedAt = g.savedAt ? `${at("saved")} ${g.savedAt}` : `Loaded ${fmtClock(hm(new Date()), lang)}`
  // Phone: the week stepper spans the row so both arrows stay in thumb reach.
  const controls = (
    <div className="flex flex-wrap items-center gap-3 max-sm:w-full">
      {/* Past weeks are read-only; eight back covers a month-end look-back plus a pay-period correction. */}
      <WeekNav min={-8} max={1} className="max-sm:w-full max-sm:[&>div:first-child]:flex-1 max-sm:[&>div:first-child]:justify-between" />
      <LayoutToggle className="max-sm:hidden" />
    </div>
  )

  return (
    <div className="space-y-6">
      <EmployeeSwitcher />
      {forName ? (
        // The employee bar above already names whose hours these are, so the week and layout toggle share one row.
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <h1 className="sr-only">{forName}'s project hours</h1>
          {controls}
        </div>
      ) : (
        <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <div className="min-w-0 space-y-2">
            <div className="flex items-center justify-between gap-3">
              <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold tracking-tight md:text-[1.75rem]">
                {t("grid")} <JourneyTags ids="GR-01,GR-02" />
              </h1>
              <LayoutToggle className="sm:hidden" />
            </div>
            <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-success-soft px-2.5 py-0.5 font-semibold text-success tabular-nums">
                <span className="size-1.5 rounded-full bg-success" aria-hidden />
                {fmtH(weekTotal, lang)} h logged
              </span>
              <span className="max-sm:hidden">
                {projectCount} {projectCount === 1 ? "project" : "projects"} · {isSal ? "Salaried hours are recorded without approval." : "Saved rows go to the project approver."}
              </span>
            </p>
          </div>
          {controls}
        </header>
      )}

      {g.rows.some(r => r.status === "Rejected") && (
        <Notice tone="danger"><b>An approver returned a line.</b> Read the note on the highlighted project, fix it, then save again.</Notice>
      )}
      {locked && <Notice tone="neutral">{off < 0 ? "This week is closed. Lines are read-only." : "Next week opens on Monday. You can review your projects now."}</Notice>}

      {/* One toolbar: find or add a project, log non-billable time, and see when the week was loaded. */}
      <div className="flex items-center gap-1.5 rounded-2xl border bg-card p-1.5 shadow-soft">
        <h2 className="sr-only">{at("assignedProjects")}</h2>
        <ProjectSearch bare emp={emp} isShown={c => visible.some(r => r.proj === c)} onAdd={locked ? undefined : c => !!addGridTask(c)} className="min-w-0 flex-1" />
        <span className="h-6 w-px shrink-0 bg-border max-sm:hidden" aria-hidden />
        <Button variant="ghost" onClick={() => setAddOpen(true)} disabled={locked} className="text-primary max-sm:size-11 max-sm:px-0" aria-label="Add other time">
          <Coffee /> <span className="max-sm:sr-only">Add other time</span>
        </Button>
        <span className="h-6 w-px shrink-0 bg-border max-md:hidden" aria-hidden />
        <span className="shrink-0 px-3 text-sm whitespace-nowrap text-muted-foreground tabular-nums max-md:hidden">{loadedAt}</span>
      </div>

      <Highlightable hl="grid">
        {modern ? (
          <ModernCards rows={visible} days={days} editable={editable} v={v} onHours={onHours} locked={locked} onOther={() => setAddOpen(true)} />
        ) : (
          <>
            {/* Phone: the wide grid can't fit, so Classic shows the same week cards as Modern. */}
            <div className="sm:hidden"><ModernCards rows={visible} days={days} editable={editable} v={v} onHours={onHours} locked={locked} onOther={() => setAddOpen(true)} /></div>
            <div className="max-sm:hidden"><ClassicGrid rows={visible} days={days} editable={editable} v={v} onHours={onHours} locked={locked} onOther={() => setAddOpen(true)} /></div>
          </>
        )}
        {modern && !visible.length && (
          <div className="rounded-2xl border border-dashed bg-card px-6 py-10 text-center">
            <h3 className="font-semibold">{at("noProjectsShown")}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{at("noProjectsShownHelp")}</p>
          </div>
        )}
      </Highlightable>


      {v.errs.length > 0 && (
        <Notice tone="danger">
          <ul className="list-disc space-y-0.5 pl-4">{v.errs.map(e => <li key={e}>{e}</li>)}</ul>
        </Notice>
      )}

      <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-20 lg:bottom-4">
        <Highlightable hl="grid-submit" className="flex items-center gap-x-3 gap-y-3 sm:flex-wrap sm:gap-x-6 rounded-2xl border bg-card/95 p-3 pl-4 shadow-raised backdrop-blur-md">
          <div className="min-w-0">
            <div className="text-xs text-muted-foreground">{at("weekTotal")}</div>
            <div className="text-base font-semibold tabular-nums">{fmtH(weekTotal, lang)} h</div>
            {nonBillTotal > 0 && <div className="text-xs text-muted-foreground tabular-nums sm:whitespace-nowrap">incl. {fmtH(nonBillTotal, lang)} h non-billable</div>}
          </div>
          <p className="hidden flex-1 text-xs text-muted-foreground md:block">
            {unsent
              ? g.draftAt ? at("draftSavedAt", { time: g.draftAt }) : at("unsaved")
              : isSal ? "Submitted hours are recorded in UKG." : "Submitted hours go to the project approver."}
          </p>
          {/* Save draft keeps the work without sending it; Submit is the only step that reaches UKG. */}
          <div className="ml-auto flex shrink-0 gap-2">
            {/* Phone: icon only, so the bar stays one line above the tab bar. */}
            <Button size="lg" variant="outline" className="max-sm:px-3" onClick={draft} disabled={locked || !unsent} aria-label={at("saveDraft")} title={at("saveDraft")}>
              <Save /> <span className="max-sm:hidden">{at("saveDraft")}</span>
            </Button>
            <Button size="lg" onClick={save} disabled={locked || !unsent}>
              <Send /> {unsent ? at(isSal ? "submitToUkg" : "submitForApproval") : at("submitted")}
            </Button>
          </div>
        </Highlightable>
      </div>

      <AddRowPanel
        open={addOpen}
        onOpenChange={setAddOpen}
        onAdded={id => setTimeout(() => [...document.querySelectorAll<HTMLElement>(`[data-row="${id}"]`)].find(el => el.offsetParent)?.scrollIntoView({ behavior: "smooth", block: "center" }), 80)}
      />
    </div>
  )
}

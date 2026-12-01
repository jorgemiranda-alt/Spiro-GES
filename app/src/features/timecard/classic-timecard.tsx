import { useState } from "react"
import { ArrowRightLeft, CalendarDays, CircleCheck, Pencil } from "lucide-react"
import { useActingFor } from "@/components/app/employee-switcher"
import { Details, ManagerGrid, type DetailsProps } from "./manager-grid"
import { isManager } from "@/features/time-off/time-off-model"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Highlightable, JourneyTags } from "@/components/app/common"
import { StatusPill } from "@/components/app/status"
import { MissedPill } from "@/features/missed-punch/request-panel"
import { PROJECTS, laborTaskName } from "@/data/reference-data"
import { fmtClock, fmtDay, fmtH, parseYmd, todayStr, tsTime } from "@/lib/dates"
import { laborDefaults, type Day, type PaycodeEdit, type Segment } from "@/lib/engine"
import { typeLabel } from "@/features/time-off/time-off-model"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import type { Punch } from "@/store/types"

function Cell({ children, details, className, label }: { children: React.ReactNode; details: DetailsProps; className?: string; label: string }) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={label}
          className={cn("flex min-h-11 w-full items-center gap-1.5 rounded-lg px-2.5 text-left tabular-nums transition-colors hover:bg-primary-soft data-[state=open]:bg-primary-soft data-[state=open]:ring-2 data-[state=open]:ring-ring/40", className)}
        >
          {children}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 rounded-2xl p-4 shadow-raised">
        <Details {...details} />
      </PopoverContent>
    </Popover>
  )
}

/** Exceptions (late in, early out, short break…) are deliberately not shown on My Timecard. */
/** Approved days carry a soft tint and a check (UKG shows them shaded), but stay editable (DEC-110). */
function ApprovedMark({ by }: { by: string }) {
  const { at } = useT()
  const label = at("tcaApprovedBy", { who: by })
  return <CircleCheck className="size-4 shrink-0 text-success" role="img" aria-label={label}><title>{label}</title></CircleCheck>
}

const editHours = (d: Day) => d.edits.reduce((a, e) => a + e.hours, 0)
/** The holiday name in small print under the date (DEC-118). */
const editName = (lang: string, e: PaycodeEdit) => (e.holiday ? e.label : typeLabel(lang, e.code))
const holidayOf = (d: Day) => d.edits.find(e => e.holiday)?.label

/** A paycode edit row's label: the paycode, and the holiday name when it differs. */
function EditPill({ e, className }: { e: PaycodeEdit; className?: string }) {
  const { lang } = useT()
  return <StatusPill tone="info" icon={CalendarDays} className={className}>{e.paycode || typeLabel(lang, e.code)}</StatusPill>
}

export function ClassicTimecard({ emp, days, locked, approved = {} }: { emp: string; days: Day[]; locked: boolean; approved?: Record<string, string> }) {
  const { lang, t } = useT()
  const today = todayStr()
  // A manager edits a report's timecard, or their own, in place, as in UKG (DEC-125, DEC-127).
  const actingFor = useActingFor()
  const punchLabel = (p: Punch) => ({ IN: t("punchIn"), OUT: t("punchOut"), XFER: t("transfer"), BRK_S: t("startBreak"), BRK_E: t("endBreak") }[p.type] || p.type)

  const rows = days.flatMap(d => {
    // Paycode edits (holidays, approved leave) follow the punched segments as their own rows, as in UKG.
    const items: ({ s: Segment | null; e?: PaycodeEdit })[] = [...d.segs.map(s => ({ s })), ...d.edits.map(e => ({ s: null, e }))]
    const segs = items.length ? items : [{ s: null }]
    const hol = holidayOf(d), paid = d.daily + editHours(d)
    const dow = parseYmd(d.date).getDay(), weekend = dow === 0 || dow === 6, isToday = d.date === today, by = approved[d.date]
    return segs.map(({ s, e }, i) => {
      const first = i === 0, last = i === segs.length - 1
      const inP = s?.in.p, outP = s?.out?.p
      const labor = (s && (s.labor || laborDefaults(emp))) || {}
      const lob = labor.task ? laborTaskName(labor.task) : ""
      const punchDetails = (p: Punch): DetailsProps => ({
        title: "Punch details",
        rows: [["Date", fmtDay(d.date, lang)], ["Time", fmtClock(tsTime(p.t), lang)], ["Punch", punchLabel(p)]],
        labor,
      })
      const transferLabel = [s?.proj, s?.task, lob && lob !== s?.task ? lob : ""].filter(Boolean).join(" · ")
      return (
        <tr
          key={`${d.date}-${i}`}
          className={cn(
            "border-b border-border/70 last:border-b-0",
            first && "border-t border-t-border",
            weekend && "bg-muted/40",
            isToday && "bg-primary-soft/50",
            by && "bg-success-soft/70",
          )}
        >
          <th scope="row" className={cn("sticky left-0 z-10 h-13 w-36 px-3 py-1 text-left align-middle font-medium whitespace-nowrap", by ? "bg-[color-mix(in_oklab,var(--success-soft)_70%,var(--card))]" : isToday ? "bg-[color-mix(in_oklab,var(--primary-soft)_50%,var(--card))]" : weekend ? "bg-[color-mix(in_oklab,var(--muted)_40%,var(--card))]" : "bg-card")}>
            {first && (
              <span className="flex items-center gap-2">
                {fmtDay(d.date, lang)}
                {isToday && <span className="size-1.5 rounded-full bg-primary" aria-label={t("today")} />}
                {by && <ApprovedMark by={by} />}
              </span>
            )}
            {first && hol && <span className="block text-[11px] leading-tight font-normal text-muted-foreground">{hol}</span>}
          </th>
          <td className="px-1 py-1">
            {s?.missingIn ? <MissedPill type="IN" date={d.date} after={s.out!.t} locked={locked} className="ml-2" /> : s && inP && (
              <Cell label={`${punchLabel(inP)} ${fmtClock(s.in.t, lang)}. Open punch details`} details={punchDetails(inP)}>
                {fmtClock(s.in.t, lang)}
                {inP.edited && <Pencil className="size-3 text-muted-foreground" role="img" aria-label="Edited" />}
                {s.in.kind === "Break end" && <span className="text-xs text-muted-foreground">(brk)</span>}
              </Cell>
            )}
          </td>
          <td className="px-1 py-1">
            {e && <span className="flex items-center gap-2"><EditPill e={e} className="ml-2" /><span className="truncate text-muted-foreground">{editName(lang, e)}</span></span>}
            {s && (
              <Cell
                className="max-w-64 min-w-40"
                label={transferLabel ? `Transfer details: ${transferLabel}` : "Transfer details"}
                details={{
                  title: "Transfer details",
                  rows: [["Date", fmtDay(d.date, lang)], ["Time", `${fmtClock(s.in.t, lang)} – ${s.out ? fmtClock(s.out.t, lang) : s.live ? "In progress" : t("missed")}`], ["Project", [s.proj, s.proj && PROJECTS[s.proj]?.name].filter(Boolean).join(" · ") || t("noProject")], ...(s.task ? [["Task", s.task] as [string, string]] : [])],
                  labor,
                }}
              >
                {s.in.kind === "Transfer" && <ArrowRightLeft className="size-3.5 shrink-0 text-primary" aria-hidden />}
                <span className="truncate">{transferLabel}</span>
              </Cell>
            )}
          </td>
          <td className="px-1 py-1">
            {s && (s.live ? (
              <StatusPill tone="success" className="ml-2">In progress</StatusPill>
            ) : s.missing ? (
              <MissedPill date={d.date} after={s.in.t} locked={locked} className="ml-2" />
            ) : s.out && outP ? (
              <Cell label={`${punchLabel(outP)} ${fmtClock(s.out.t, lang)}. Open punch details`} details={punchDetails(outP)}>
                {fmtClock(s.out.t, lang)}
                {outP.edited && <Pencil className="size-3 text-muted-foreground" role="img" aria-label="Edited" />}
                {s.out.kind === "Break" && <span className="text-xs text-muted-foreground">(brk)</span>}
              </Cell>
            ) : null)}
          </td>
          <td className="px-3 py-1 text-right tabular-nums">{s && s.hours ? fmtH(s.hours, lang) : e ? fmtH(e.hours, lang) : ""}</td>
          <td className="px-3 py-1 text-right font-medium tabular-nums">{last && paid ? fmtH(paid, lang) : ""}</td>
          <td className="px-3 py-1 text-right text-muted-foreground tabular-nums">{last && d.cum && d.date <= today ? fmtH(d.cum, lang) : ""}</td>
        </tr>
      )
    })
  })

  return (
    <Highlightable hl="timecard-grid">
      <ClassicDayList days={days} locked={locked} approved={approved} />
      {(actingFor || isManager(emp)) && !locked ? <ManagerGrid emp={emp} days={days} who={actingFor} /> : (
      <div className="hidden overflow-hidden rounded-2xl border bg-card shadow-soft sm:block">
      <div className="overflow-x-auto">
        <table className={cn("w-full min-w-[760px] border-collapse text-sm", locked && "[&_button]:cursor-default")}>
          <thead className="bg-muted/60 text-left text-xs font-medium text-muted-foreground">
            <tr>
              <th scope="col" className="sticky left-0 z-10 bg-muted px-3 py-3">{t("date")}</th>
              <th scope="col" className="px-3 py-3">{t("in")}</th>
              <th scope="col" className="px-3 py-3">{t("transfer")} ({t("project")} / {t("task")}) <JourneyTags ids="TC-03" /></th>
              <th scope="col" className="px-3 py-3">{t("out")}</th>
              <th scope="col" className="px-3 py-3 text-right">{t("hours")}</th>
              <th scope="col" className="px-3 py-3 text-right">{t("daily")}</th>
              <th scope="col" className="px-3 py-3 text-right">{t("cum")}</th>
            </tr>
          </thead>
          <tbody>{rows}</tbody>
        </table>
      </div>
      </div>
      )}
    </Highlightable>
  )
}

/** Phones: one grouped list, like a native settings-style table. Days with punches show their segments;
    days without collapse to a single quiet line, so a week fits in about one screen. */
function ClassicDayList({ days, locked, approved }: { days: Day[]; locked: boolean; approved: Record<string, string> }) {
  const { lang, t } = useT()
  const today = todayStr()
  const total = days.at(-1)?.cum || 0
  return (
    <div className="space-y-3 sm:hidden">
      <div className="rounded-2xl bg-primary px-4 py-3 text-primary-foreground shadow-soft">
        <div>
          <div className="text-xs text-primary-foreground/75">{t("cum")}</div>
          <div className="text-2xl leading-tight font-semibold tabular-nums">{fmtH(total, lang)} <span className="text-base font-medium">h</span></div>
        </div>
      </div>
    <ol className="divide-y overflow-hidden rounded-2xl border bg-card shadow-soft">
      {days.map(d => { const busy = d.segs.length + d.edits.length > 0, hol = holidayOf(d); return (
        <li key={d.date} className={cn(d.date === today && "bg-primary-soft/40", approved[d.date] && "bg-success-soft/70")}>
          <div className={cn("flex min-h-12 items-center justify-between gap-3 px-4", busy ? "pt-3 pb-1" : "py-2")}>
            <span className={cn("flex items-center gap-2", busy ? "font-semibold" : "text-muted-foreground")}>
              <span>{fmtDay(d.date, lang)}{hol && <span className="block text-[11px] leading-tight font-normal text-muted-foreground">{hol}</span>}</span>
              {d.date === today && <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-medium text-primary-foreground">{t("today")}</span>}
              {approved[d.date] && <ApprovedMark by={approved[d.date]} />}
            </span>
            {busy
              ? <span className="text-sm font-semibold tabular-nums">{fmtH(d.daily + editHours(d), lang)} h</span>
              : <span className="text-sm text-muted-foreground">{d.sched && d.date < today ? t("absent") : "—"}</span>}
          </div>
          {d.segs.length > 0 && (
            <ul className="pb-2">
              {d.segs.map((s, i) => (
                <li key={i} className="flex items-start gap-3 px-4 py-2">
                  <div className="flex w-[78px] shrink-0 flex-col text-sm font-medium tabular-nums">
                    {s.missingIn ? <span className="text-destructive">{t("missedIn")}</span> : <span>{fmtClock(s.in.t, lang)}</span>}
                    {s.out ? <span className="text-muted-foreground">{fmtClock(s.out.t, lang)}</span> : <span className={s.live ? "text-success" : "text-destructive"}>{s.live ? "now" : t("missed")}</span>}
                  </div>
                  <div className="min-w-0 flex-1 text-sm">
                    <div className="flex items-center gap-1.5 font-medium">
                      {s.in.kind === "Transfer" && <ArrowRightLeft className="size-3.5 shrink-0 text-primary" aria-hidden />}
                      <span className="truncate">{s.proj ? `${s.proj} · ${PROJECTS[s.proj]?.name || ""}` : ""}</span>
                    </div>
                    {s.missing && <MissedPill date={d.date} after={s.in.t} locked={locked} className="my-1" />}
                    {s.missingIn && <MissedPill type="IN" date={d.date} after={s.out!.t} locked={locked} className="my-1" />}
                    <div className="text-xs text-muted-foreground">{[s.task, s.in.kind === "Break end" ? "after break" : s.in.kind === "Transfer" ? t("transfer") : ""].filter(Boolean).join(" · ")}</div>
                  </div>
                  <div className="shrink-0 text-sm tabular-nums text-muted-foreground">{s.hours ? `${fmtH(s.hours, lang)} h` : ""}</div>
                </li>
              ))}
            </ul>
          )}
          {d.edits.length > 0 && (
            <ul className="pb-2">
              {d.edits.map((e, i) => (
                <li key={i} className="flex items-center gap-3 px-4 py-2">
                  <EditPill e={e} />
                  <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{!e.holiday && editName(lang, e)}</span>
                  <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{fmtH(e.hours, lang)} h</span>
                </li>
              ))}
            </ul>
          )}
        </li>
      )})}
    </ol>
    </div>
  )
}

/** Hours by project and task for the period (TC-07). */
export function TimecardTotals({ days }: { days: Day[] }) {
  const { lang, t } = useT()
  const by = new Map<string, number>()
  days.forEach(d => d.segs.forEach(s => {
    if (!s.hours) return
    const k = `${s.proj || ""}|${s.task || ""}`
    by.set(k, (by.get(k) || 0) + s.hours)
  }))
  const total = days.at(-1)?.cum || 0
  return (
    <Highlightable hl="totals" className="rounded-2xl border bg-card p-5 shadow-soft">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-semibold">{t("totals")} <JourneyTags ids="TC-07" /></h2>
        <span className="text-sm text-muted-foreground">Project hours by project and task</span>
      </div>
      <ul className="divide-y">
        {[...by.entries()].map(([k, v]) => {
          const [p, task] = k.split("|")
          return (
            <li key={k} className="flex items-center justify-between gap-4 py-2.5 text-sm">
              <span className="min-w-0">
                <span className="font-medium">{p || t("noProject")}</span>
                {PROJECTS[p] && <span className="text-muted-foreground"> · {PROJECTS[p].name}</span>}
                {task && <span className="block text-muted-foreground">{task}</span>}
              </span>
              <span className="tabular-nums">{fmtH(v, lang)}</span>
            </li>
          )
        })}
        {!by.size && <li className="py-3 text-sm text-muted-foreground">No hours in this period.</li>}
      </ul>
      <div className="mt-1 flex items-center justify-between border-t pt-3 text-[15px] font-semibold">
        <span>{t("total")}</span>
        <span className="tabular-nums">{fmtH(total, lang)}</span>
      </div>
    </Highlightable>
  )
}

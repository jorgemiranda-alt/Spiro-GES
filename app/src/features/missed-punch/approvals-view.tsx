/* Manager side: missed punch requests from the team, each shown against the punches already recorded that day. */
import { useEffect, useState, type ReactNode } from "react"
import { ArrowRight, Check, ChevronDown, CircleCheck, CircleX, ClockAlert, FolderKanban, Hourglass, MessageSquareText, Table2, TriangleAlert, type LucideIcon } from "lucide-react"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { PageHeader } from "@/components/app/common"
import { MetaTag, StatusPill, rowTone } from "@/components/app/status"
import { PROJECTS } from "@/data/reference-data"
import { fmtClock, fmtDay, fmtH, fmtWeekday, locale, periodDaysFrom, tsTime } from "@/lib/dates"
import { dayPunches } from "@/lib/engine"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { useDemo } from "@/store/store"
import type { Approval, MissedPunchRequest, PunchType } from "@/store/types"
import { HOURS_APPROVAL, applyHoursRules, decideHours, hoursQueue } from "@/features/project-hours/hours-approval"
import { fmtDateRange, fmtWhen, personName } from "@/features/time-off/time-off-model"
import { approvedOf, presetRange, rangeDays, rejectRequest, tcRequests } from "@/features/timecard/tc-approval"
import type { PersonaId } from "@/data/reference-data"
import { decideMissedPunch, PUNCH_LABEL_KEY, requestsOf, STATUS_TONE, teamGaps } from "./missed-punch-model"

const mins = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
const initials = (name: string) => name.split(/\s+/).map(w => w[0]).slice(0, 2).join("").toUpperCase()
/** Punches after which the employee is on the clock. */
const ON = new Set<PunchType>(["IN", "XFER", "BRK_E"])

/** The working day as a rail: recorded punches as ticks, the requested one as the open marker. */
function DayRail({ r }: { r: MissedPunchRequest }) {
  const { t, at, lang } = useT()
  const s = useDemo(st => st.s)
  const recorded = dayPunches(s, r.emp, r.date).map(p => ({ id: p.id, time: tsTime(p.t), type: p.type, asked: false }))
  // Once approved the punch is part of the record, so it is not drawn twice.
  const all = [...recorded.filter(p => r.status !== "Approved" || p.time !== r.time || p.type !== r.type), { id: r.id, time: r.time, type: r.type, asked: true }]
    .sort((a, b) => mins(a.time) - mins(b.time))
  const lo = Math.min(6 * 60, ...all.map(p => mins(p.time) - 60)), hi = Math.max(20 * 60, ...all.map(p => mins(p.time) + 60))
  const at2 = (time: string) => `calc(12px + (100% - 24px) * ${((mins(time) - lo) / (hi - lo)).toFixed(4)})`
  const hours = Array.from({ length: Math.floor(hi / 120) - Math.ceil(lo / 120) + 1 }, (_, i) => (Math.ceil(lo / 120) + i) * 120)

  return (
    <figure className="space-y-2">
      <figcaption className="text-xs font-medium text-muted-foreground">{at("mpThatDay")}</figcaption>
      {/* Visual rail for sighted users; the list below carries the same facts for everyone. */}
      <div aria-hidden className="relative h-[68px] rounded-xl bg-muted/60 px-1">
        <div className="absolute inset-x-3 top-[37px] h-px bg-border" />
        {hours.map(h => (
          <span key={h} className="absolute top-12 -translate-x-1/2 text-[10px] text-muted-foreground tabular-nums" style={{ left: `calc(12px + (100% - 24px) * ${((h - lo) / (hi - lo)).toFixed(4)})` }}>
            {String(Math.floor(h / 60)).padStart(2, "0")}
          </span>
        ))}
        {/* Worked stretches: solid where recorded, dashed where the requested punch would close or open one. */}
        {all.slice(0, -1).map((p, i) => ON.has(p.type) && (
          <span
            key={`w-${p.id}`}
            className={cn("absolute top-[34px] h-1.5 rounded-full", p.asked || all[i + 1].asked ? "border border-dashed border-primary bg-primary-soft" : "bg-foreground/25")}
            style={{ left: at2(p.time), width: `calc((100% - 24px) * ${((mins(all[i + 1].time) - mins(p.time)) / (hi - lo)).toFixed(4)})` }}
          />
        ))}
        {all.map(p => (
          <span key={p.id} className="absolute top-[30px] size-3.5 -translate-x-1/2 rounded-full" style={{ left: at2(p.time) }}>
            <span className={cn("block size-full rounded-full border-2 border-card", p.asked ? "bg-primary ring-2 ring-primary/30" : p.type.startsWith("BRK") ? "bg-muted-foreground/60" : "bg-foreground/80")} />
            {p.asked && (
              <span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 rounded-md bg-primary px-1.5 py-0.5 text-[10px] leading-none font-semibold whitespace-nowrap text-primary-foreground tabular-nums shadow-soft">
                {fmtClock(p.time, lang)}
              </span>
            )}
          </span>
        ))}
      </div>
      <ol className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {recorded.length === 0 && <li>{at("mpNoPunches")}</li>}
        {all.map(p => (
          <li key={p.id} className={cn("tabular-nums", p.asked && "font-semibold text-primary")}>
            {fmtClock(p.time, lang)} {t(PUNCH_LABEL_KEY[p.type])}{p.asked && r.status === "Submitted" ? ` · ${at("mpRequested")}` : ""}
          </li>
        ))}
      </ol>
    </figure>
  )
}

const CARD = "rounded-2xl border bg-card p-4 shadow-soft sm:p-5"

/** Who asked and when, the same on every request card. */
function CardHead({ id, name, meta, status }: { id: string; name: string; meta: ReactNode; status?: ReactNode }) {
  return (
    <header className="flex items-center gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-sm font-semibold text-primary" aria-hidden>{initials(name)}</span>
      <div className="min-w-0 flex-1">
        <h3 id={id} className="truncate font-semibold">{name}</h3>
        <p className="text-xs text-muted-foreground">{meta}</p>
      </div>
      {status}
    </header>
  )
}

/** The decision row: Decline opens a required reason in place; the primary action is passed in. */
function Decide({ id, whyLabel, refuseLabel, onRefuse, note, children }: {
  id: string; whyLabel: string; refuseLabel: string; onRefuse: (why: string) => void; note?: ReactNode; children: ReactNode
}) {
  const { at } = useT()
  const [open, setOpen] = useState(false)
  const [why, setWhy] = useState("")
  if (open) return (
    <form className="mt-4 space-y-2 border-t pt-4" onSubmit={e => { e.preventDefault(); if (why.trim()) onRefuse(why.trim()) }}>
      <label htmlFor={`why-${id}`} className="text-sm font-medium">{whyLabel}</label>
      <Textarea id={`why-${id}`} rows={2} value={why} onChange={e => setWhy(e.target.value)} autoFocus maxLength={300} />
      <div className="flex gap-2 sm:justify-end">
        <Button type="button" variant="ghost" size="lg" className="flex-1 sm:flex-none" onClick={() => { setOpen(false); setWhy("") }}>{at("mpCancel")}</Button>
        <Button type="submit" variant="destructive" size="lg" className="flex-1 sm:flex-none" disabled={!why.trim()}>{refuseLabel}</Button>
      </div>
    </form>
  )
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-4 sm:justify-end">
      {note && <p className="flex w-full items-center gap-1.5 text-xs text-muted-foreground sm:mr-auto sm:w-auto">{note}</p>}
      <Button variant="outline" size="lg" className="flex-1 sm:flex-none" onClick={() => setOpen(true)}>{refuseLabel}</Button>
      {children}
    </div>
  )
}

/** A decision already made: who refused and why. */
const Reason = ({ note }: { note?: string }) => {
  const { tt } = useT()
  return note ? <p className="mt-3 text-sm text-muted-foreground"><b className="font-medium text-foreground">{tt("reason")}:</b> {note}</p> : null
}

function RequestCard({ r }: { r: MissedPunchRequest }) {
  const { t, at, tt, lang } = useT()
  const who = personName(r.emp)
  const punch = t(PUNCH_LABEL_KEY[r.type])
  const asked = new Date(r.created.replace(" ", "T")).toLocaleString(locale(lang), { weekday: "short", hour: "2-digit", minute: "2-digit" })
  const approve = () => {
    decideMissedPunch(r.id, true)
    toast.success(at("mpApprovedToast", { punch, time: fmtClock(r.time, lang), who }))
  }
  const decline = (why: string) => {
    decideMissedPunch(r.id, false, why)
    toast(at("mpRefusedToast", { who }))
  }

  return (
    <article aria-labelledby={`mp-${r.id}`} className={CARD}>
      <CardHead id={`mp-${r.id}`} name={who} meta={<>{at("mpAsked", { when: asked })} · <span className="font-mono">{r.id}</span></>}
        status={r.status !== "Submitted" && <StatusPill tone={STATUS_TONE[r.status]}>{tt(r.status)}</StatusPill>} />

      <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,13rem)_minmax(0,1fr)] md:gap-6">
        <div>
          <p className="text-3xl leading-none font-semibold tracking-tight tabular-nums">{fmtClock(r.time, lang)}</p>
          <p className="mt-1.5 font-medium">{punch}</p>
          <p className="text-sm text-muted-foreground">{fmtDay(r.date, lang)}</p>
          <p className="mt-3 flex flex-wrap gap-1.5">
            {r.exception && <span className="inline-flex rounded-full bg-destructive-soft px-2.5 py-1 text-xs font-medium text-destructive">{at("mpUkgTag")}</span>}
            <span className="inline-flex rounded-full bg-muted px-2.5 py-1 text-xs font-medium">{r.reason}</span>
          </p>
        </div>
        <DayRail r={r} />
      </div>

      {r.note && (
        <p className="mt-4 flex gap-2 rounded-xl bg-muted/60 p-3 text-sm">
          <MessageSquareText className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="whitespace-pre-wrap">{r.note}</span>
        </p>
      )}
      <Reason note={r.decisionNote} />

      {r.status === "Submitted" && (
        <Decide id={r.id} whyLabel={at("mpDeclineWhy", { who: who.split(" ")[0] })} refuseLabel={at("mpDecline")} onRefuse={decline}>
          <Button size="lg" className="flex-1 sm:flex-none" onClick={approve}><Check /> {tt("approve")}</Button>
        </Decide>
      )}
    </article>
  )
}

/** The daily digest on screen: team exceptions UKG flagged that nobody has fixed yet (DEC-041). Information, not a request, so it sits after the queues. */
function UnfixedGaps() {
  const { t, at, lang } = useT()
  const s = useDemo(st => st.s)
  const gaps = teamGaps(s, s.persona)
  if (!gaps.length) return null
  return (
    <aside aria-labelledby="mp-unfixed" className="rounded-2xl bg-muted/50 p-4 sm:p-5">
      <h2 id="mp-unfixed" className="flex items-center gap-2 text-base font-semibold"><TriangleAlert className="size-4 text-destructive" aria-hidden />{at("mpUnfixedTitle", { n: gaps.length })}</h2>
      <p className="mt-1 max-w-[68ch] text-sm text-muted-foreground">{at("mpUnfixedHelp")}</p>
      <ul className="mt-2 divide-y divide-border/70">
        {gaps.map(g => (
          <li key={g.emp + g.date + g.type} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2.5 text-sm">
            <b className="font-medium">{personName(g.emp)}</b>
            <span>{t(g.type === "OUT" ? "missed" : "missedIn")} · {fmtDay(g.date, lang)}</span>
            {g.near && <span className="text-muted-foreground">{at(g.type === "OUT" ? "mpLastPunch" : "mpFirstPunch", { time: fmtClock(g.near, lang) })}</span>}
          </li>
        ))}
      </ul>
    </aside>
  )
}

/** One hourly employee's week on one project line (DEC-070). */
function HoursCard({ a }: { a: Approval }) {
  const { at, tt, lang } = useT()
  const project = PROJECTS[a.proj]?.name || a.proj
  const week = fmtDay(a.period, lang)
  const days = periodDaysFrom(a.period).map((date, i) => ({ date, h: a.days[i] || 0 }))
  const peak = Math.max(8, ...a.days)
  const approve = () => {
    decideHours(a.id, true)
    toast.success(at("phApprovedToast", { hours: fmtH(a.hours, lang), project, who: a.empName }))
  }
  const reject = (why: string) => {
    decideHours(a.id, false, why)
    toast(at("phRejectedToast", { who: a.empName }))
  }

  return (
    <article aria-labelledby={`ph-${a.id}`} className={CARD}>
      <CardHead id={`ph-${a.id}`} name={a.empName} meta={at("phWeekOf", { week })}
        status={a.status !== "Pending" && <StatusPill tone={rowTone(a.status)}>{a.auto ? at("phAutoApproved") : tt(a.status)}</StatusPill>} />

      <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,13rem)_minmax(0,1fr)] md:gap-6">
        <div className="min-w-0">
          <p className="text-3xl leading-none font-semibold tracking-tight tabular-nums">{fmtH(a.hours, lang)} h</p>
          <p className="mt-1.5 truncate font-medium">{project}</p>
          <p className="mt-2 flex flex-wrap gap-1.5"><MetaTag className="tabular-nums">{a.proj}</MetaTag>{a.task && <MetaTag>{a.task}</MetaTag>}</p>
        </div>
        <ol className="grid grid-cols-7 gap-1.5 self-end" aria-label={at("phWeekOf", { week })}>
          {days.map(d => (
            <li key={d.date} className="flex flex-col items-center gap-1">
              <span aria-hidden className="flex h-14 w-full items-end overflow-hidden rounded-lg bg-muted/60">
                {d.h > 0 && <span className="w-full rounded-lg bg-primary/70" style={{ height: `${(d.h / peak) * 100}%` }} />}
              </span>
              <span className={cn("text-xs tabular-nums", d.h ? "font-medium" : "text-muted-foreground")}>{d.h ? fmtH(d.h, lang) : "–"}</span>
              <span className="text-[10px] text-muted-foreground">{fmtWeekday(d.date, lang)}</span>
            </li>
          ))}
        </ol>
      </div>

      {a.reason && <p className="mt-3 flex gap-2 text-sm"><MessageSquareText className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />{a.reason}</p>}
      {a.auto && <p className="mt-3 text-sm text-muted-foreground">{at("phAutoNote")}</p>}
      {a.status === "Rejected" && <Reason note={a.note} />}

      {a.status === "Pending" && (
        <Decide id={a.id} whyLabel={at("phRejectWhy", { who: a.empName.split(" ")[0] })} refuseLabel={at("mpDecline")} onRefuse={reject}
          note={a.due && <><Hourglass className="size-3.5" aria-hidden />{at("phAutoBy", { when: fmtWhen(a.due, lang) })}</>}>
          <Button size="lg" className="flex-1 sm:flex-none" onClick={approve}><Check /> {tt("approve")}</Button>
        </Decide>
      )}
    </article>
  )
}

/** An employee asked for their timecard to be approved; the manager reviews it on the timecard itself (DEC-110). */
function TimecardRequest({ r }: { r: ReturnType<typeof tcRequests>[number] }) {
  const { at, lang } = useT()
  const s = useDemo(st => st.s)
  const actAs = useDemo(st => st.actAs)
  const setPeriod = useDemo(st => st.setPeriod)
  const who = personName(r.emp)
  const id = `tc-${r.emp}-${r.start}-${r.end}`
  const rejected = r.status === "rejected" && !r.full
  const appr = approvedOf(s, r.emp)
  const days = rangeDays(r.start, r.end)
  const open = () => { presetRange({ from: r.start, to: r.end }); actAs(r.emp as PersonaId); setPeriod(r.off) }
  // Employees can't edit their own hours, so a request the manager won't approve is declined with a reason (DEC-111).
  const reject = (why: string) => {
    rejectRequest(r.emp, r.start, r.end, why)
    toast(at("tcaRejectedToast", { who }))
  }
  const openBtn = (primary: boolean) => <Button variant={primary ? "default" : "outline"} size="lg" className="flex-1 sm:flex-none" onClick={open}>{at("tcaOpen")} <ArrowRight /></Button>

  return (
    <article aria-labelledby={id} className={CARD}>
      <CardHead id={id} name={who} meta={at("tcaReqOn", { when: fmtWhen(r.at, lang) })}
        status={r.full ? <StatusPill tone="success" icon={CircleCheck}>{at("tcaFull")}</StatusPill> : rejected && <StatusPill tone="danger" icon={CircleX}>{at("tcaRejected")}</StatusPill>} />

      <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,13rem)_minmax(0,1fr)] md:items-end md:gap-6">
        <div>
          <p className="text-2xl leading-tight font-semibold tracking-tight tabular-nums">{fmtDateRange({ start: r.start, end: r.end }, lang)}</p>
          <p className="mt-1.5 text-sm text-muted-foreground">{at("tcaStatus", { done: r.done, total: r.total })}</p>
        </div>
        {/* Each day in the range: filled once approved. The count above says the same in words. */}
        <ol aria-hidden className="flex flex-wrap gap-1.5">
          {days.map(d => (
            <li key={d} className={cn("flex min-w-11 flex-col items-center rounded-lg px-2 py-1.5 tabular-nums", appr[d] ? "bg-success-soft text-success" : "bg-muted/70 text-muted-foreground")}>
              <span className="text-[10px] leading-none">{fmtWeekday(d, lang)}</span>
              <span className="mt-1 flex items-center gap-0.5 text-sm leading-none font-semibold">{appr[d] && <Check className="size-3" />}{Number(d.slice(8))}</span>
            </li>
          ))}
        </ol>
      </div>

      {rejected && <Reason note={r.note} />}

      {!r.full && !rejected
        ? <Decide id={id} whyLabel={at("tcaRejectWhy", { who: who.split(" ")[0] })} refuseLabel={at("mpDecline")} onRefuse={reject}>{openBtn(true)}</Decide>
        : <div className="mt-4 flex border-t pt-4 sm:justify-end">{openBtn(false)}</div>}
    </article>
  )
}

/** A queue section that opens and closes from its heading. */
function Section({ id, title, n, icon: Icon, children }: { id: string; title: string; n: number; icon: LucideIcon; children: ReactNode }) {
  return (
    <Collapsible defaultOpen asChild>
      <section aria-labelledby={id} className="group/sec space-y-3">
        <h2 id={id} className="text-lg font-semibold tracking-tight sm:text-xl">
          <CollapsibleTrigger className="flex min-h-11 w-full items-center gap-3 rounded-lg text-left focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary"><Icon className="size-5" aria-hidden /></span>
            {title}
            <span className={cn("grid h-6 min-w-6 place-items-center rounded-full px-2 text-sm font-semibold tabular-nums", n ? "bg-foreground text-background" : "bg-muted text-muted-foreground")}>{n}</span>
            <ChevronDown className="ml-auto size-4 text-muted-foreground transition-transform group-data-[state=closed]/sec:-rotate-90" aria-hidden />
          </CollapsibleTrigger>
        </h2>
        <CollapsibleContent className="space-y-4">{children}</CollapsibleContent>
      </section>
    </Collapsible>
  )
}

/** An empty queue takes one quiet line, so the queues with work stay on top. */
const Empty = ({ text }: { text: string }) => (
  <p className="flex items-center gap-2 rounded-xl border border-dashed px-4 py-3 text-sm text-muted-foreground">
    <Check className="size-4 shrink-0 text-success" aria-hidden />{text}
  </p>
)

export default function ApprovalsView() {
  const s = useDemo(st => st.s)
  const { t, at } = useT()
  const [tab, setTab] = useState<"waiting" | "decided">("waiting")
  const team = requestsOf(s).filter(r => r.manager === s.persona && r.status !== "Cancelled")
  const waiting = team.filter(r => r.status === "Submitted").sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
  const decided = team.filter(r => r.status !== "Submitted").sort((a, b) => (b.decidedAt || "").localeCompare(a.decidedAt || ""))
  const list = tab === "waiting" ? waiting : decided
  // Hourly project hours left past their deadline approve themselves (DEC-070).
  useEffect(() => {
    if (!HOURS_APPROVAL) return
    applyHoursRules()
    const id = window.setInterval(() => applyHoursRules(), 60000)
    return () => window.clearInterval(id)
  }, [])
  const hours = HOURS_APPROVAL ? hoursQueue(s) : []
  const hoursWaiting = hours.filter(a => a.status === "Pending").sort((a, b) => (a.due || "").localeCompare(b.due || ""))
  const hoursList = tab === "waiting" ? hoursWaiting : hours.filter(a => a.status !== "Pending")
  const tcs = tcRequests(s, s.persona)
  const tcOpen = (r: (typeof tcs)[number]) => !r.full && r.status !== "rejected"
  const tcList = tcs.filter(r => (tab === "waiting") === tcOpen(r))
  const count = waiting.length + hoursWaiting.length + tcs.filter(tcOpen).length
  const empty = (k: string) => at(tab === "waiting" ? k : `${k}Decided`)

  // Queues with work come first; the order among them stays fixed so managers learn where things are.
  const sections = [
    ...(HOURS_APPROVAL ? [{ id: "ap-hours", title: at("phSection"), icon: FolderKanban, n: hoursList.length, body: hoursList.length ? hoursList.map(a => <HoursCard key={a.id} a={a} />) : <Empty text={empty("phEmpty")} /> }] : []),
    { id: "ap-tc", title: at("tcaSection"), icon: Table2, n: tcList.length, body: tcList.length ? tcList.map(r => <TimecardRequest key={r.emp + r.start + r.end} r={r} />) : <Empty text={empty("tcaEmpty")} /> },
    { id: "ap-punch", title: at("ntKindPunch"), icon: ClockAlert, n: list.length, body: list.length ? list.map(r => <RequestCard key={r.id} r={r} />) : <Empty text={empty("mpEmpty")} /> },
  ].sort((a, b) => Number(!a.n) - Number(!b.n))

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        title={t("approvals")}
        description={at(HOURS_APPROVAL ? "apQueueDesc" : "apQueueDescPunch")}
        hideDescriptionOnMobile
        actions={
          <div role="group" aria-label={t("approvals")} className="inline-flex rounded-2xl border bg-card p-1 shadow-soft max-sm:w-full">
            {(["waiting", "decided"] as const).map(k => (
              <button
                key={k}
                type="button"
                aria-pressed={tab === k}
                onClick={() => setTab(k)}
                className={cn("flex min-h-10 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium max-sm:flex-1 transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none", tab === k ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground")}
              >
                {at(k === "waiting" ? "mpWaiting" : "mpDecided")}
                {k === "waiting" && count > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-warning-soft px-1.5 text-xs text-warning tabular-nums">{count}</span>}
              </button>
            ))}
          </div>
        }
      />

      {tab === "waiting" && count === 0 ? (
        <section aria-labelledby="ap-clear" className="flex flex-col items-center rounded-2xl border bg-card px-6 py-10 text-center shadow-soft">
          <span className="grid size-12 place-items-center rounded-full bg-success-soft text-success" aria-hidden><CircleCheck className="size-6" /></span>
          <h2 id="ap-clear" className="mt-3 text-lg font-semibold text-balance">{at("apAllClear")}</h2>
          <p className="mt-1 max-w-[52ch] text-sm text-pretty text-muted-foreground">{at("apAllClearHelp")}</p>
          <Button variant="outline" size="lg" className="mt-5" onClick={() => setTab("decided")}>{at("apSeeDecided")}</Button>
        </section>
      ) : sections.map(x => <Section key={x.id} id={x.id} title={x.title} n={x.n} icon={x.icon}>{x.body}</Section>)}

      {tab === "waiting" && <UnfixedGaps />}
    </div>
  )
}

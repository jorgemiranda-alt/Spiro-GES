/* Manager side: missed punch requests from the team, each shown against the punches already recorded that day. */
import { useEffect, useState } from "react"
import { Check, ChevronDown, Hourglass, MessageSquareText, TriangleAlert } from "lucide-react"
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
import { applyHoursRules, decideHours, hoursQueue } from "@/features/project-hours/hours-approval"
import { fmtWhen, personName } from "@/features/time-off/time-off-model"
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

function RequestCard({ r }: { r: MissedPunchRequest }) {
  const { t, at, tt, lang } = useT()
  const [declining, setDeclining] = useState(false)
  const [why, setWhy] = useState("")
  const who = personName(r.emp)
  const punch = t(PUNCH_LABEL_KEY[r.type])
  const asked = new Date(r.created.replace(" ", "T")).toLocaleString(locale(lang), { weekday: "short", hour: "2-digit", minute: "2-digit" })

  const approve = () => {
    decideMissedPunch(r.id, true)
    toast.success(at("mpApprovedToast", { punch, time: fmtClock(r.time, lang), who }))
  }
  const decline = () => {
    if (!why.trim()) return
    decideMissedPunch(r.id, false, why)
    toast(at("mpRefusedToast", { who }))
  }

  return (
    <article aria-labelledby={`mp-${r.id}`} className="rounded-2xl border bg-card p-4 shadow-soft sm:p-5">
      <header className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-sm font-semibold text-primary" aria-hidden>{initials(who)}</span>
        <div className="min-w-0 flex-1">
          <h3 id={`mp-${r.id}`} className="truncate font-semibold">{who}</h3>
          <p className="text-xs text-muted-foreground">{at("mpAsked", { when: asked })} · <span className="font-mono">{r.id}</span></p>
        </div>
        {r.status !== "Submitted" && <StatusPill tone={STATUS_TONE[r.status]}>{tt(r.status)}</StatusPill>}
      </header>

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
      {r.decisionNote && <p className="mt-3 text-sm text-muted-foreground"><b className="font-medium text-foreground">{tt("reason")}:</b> {r.decisionNote}</p>}

      {r.status === "Submitted" && (
        declining ? (
          <form className="mt-4 space-y-2 border-t pt-4" onSubmit={e => { e.preventDefault(); decline() }}>
            <label htmlFor={`why-${r.id}`} className="text-sm font-medium">{at("mpDeclineWhy", { who: who.split(" ")[0] })}</label>
            <Textarea id={`why-${r.id}`} rows={2} value={why} onChange={e => setWhy(e.target.value)} autoFocus maxLength={300} />
            <div className="flex gap-2 sm:justify-end">
              <Button type="button" variant="ghost" size="lg" className="flex-1 sm:flex-none" onClick={() => { setDeclining(false); setWhy("") }}>{at("mpCancel")}</Button>
              <Button type="submit" variant="destructive" size="lg" className="flex-1 sm:flex-none" disabled={!why.trim()}>{at("mpDecline")}</Button>
            </div>
          </form>
        ) : (
          <div className="mt-4 flex gap-2 border-t pt-4 sm:justify-end">
            <Button variant="outline" size="lg" className="flex-1 sm:flex-none" onClick={() => setDeclining(true)}>{tt("refuse")}</Button>
            <Button size="lg" className="flex-1 sm:flex-none" onClick={approve}><Check /> {tt("approve")}</Button>
          </div>
        )
      )}
    </article>
  )
}

/** The daily digest on screen: team exceptions UKG flagged that nobody has fixed yet (DEC-041). Hidden when there are none. */
function UnfixedGaps() {
  const { t, at, lang } = useT()
  const s = useDemo(st => st.s)
  const gaps = teamGaps(s, s.persona)
  if (!gaps.length) return null
  return (
    <section aria-labelledby="mp-unfixed" className="rounded-2xl border bg-card p-4 shadow-soft sm:p-5">
      <h2 id="mp-unfixed" className="flex items-center gap-2 text-base font-semibold"><TriangleAlert className="size-4 text-destructive" aria-hidden />{at("mpUnfixedTitle", { n: gaps.length })}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{at("mpUnfixedHelp")}</p>
      <ul className="mt-2 divide-y">
        {gaps.map(g => (
          <li key={g.emp + g.date + g.type} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2.5 text-sm">
            <b className="font-medium">{personName(g.emp)}</b>
            <span>{t(g.type === "OUT" ? "missed" : "missedIn")} · {fmtDay(g.date, lang)}</span>
            {g.near && <span className="text-muted-foreground">{at(g.type === "OUT" ? "mpLastPunch" : "mpFirstPunch", { time: fmtClock(g.near, lang) })}</span>}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** One hourly employee's week on one project line (DEC-070). */
function HoursCard({ a }: { a: Approval }) {
  const { at, tt, lang } = useT()
  const [rejecting, setRejecting] = useState(false)
  const [why, setWhy] = useState("")
  const project = PROJECTS[a.proj]?.name || a.proj
  const week = fmtDay(a.period, lang)
  const days = periodDaysFrom(a.period).map((date, i) => ({ date, h: a.days[i] || 0 }))
  const peak = Math.max(8, ...a.days)

  const approve = () => {
    decideHours(a.id, true)
    toast.success(at("phApprovedToast", { hours: fmtH(a.hours, lang), project, who: a.empName }))
  }
  const reject = () => {
    if (!why.trim()) return
    decideHours(a.id, false, why.trim())
    toast(at("phRejectedToast", { who: a.empName }))
  }

  return (
    <article aria-labelledby={`ph-${a.id}`} className="rounded-2xl border bg-card p-4 shadow-soft sm:p-5">
      <header className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-sm font-semibold text-primary" aria-hidden>{initials(a.empName)}</span>
        <div className="min-w-0 flex-1">
          <h3 id={`ph-${a.id}`} className="truncate font-semibold">{a.empName}</h3>
          <p className="text-xs text-muted-foreground">{at("phWeekOf", { week })}</p>
        </div>
        {a.status !== "Pending" && <StatusPill tone={rowTone(a.status)}>{a.auto ? at("phAutoApproved") : tt(a.status)}</StatusPill>}
      </header>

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
      {a.status === "Rejected" && a.note && <p className="mt-3 text-sm text-muted-foreground"><b className="font-medium text-foreground">{tt("reason")}:</b> {a.note}</p>}

      {a.status === "Pending" && (
        rejecting ? (
          <form className="mt-4 space-y-2 border-t pt-4" onSubmit={e => { e.preventDefault(); reject() }}>
            <label htmlFor={`why-${a.id}`} className="text-sm font-medium">{at("phRejectWhy", { who: a.empName.split(" ")[0] })}</label>
            <Textarea id={`why-${a.id}`} rows={2} value={why} onChange={e => setWhy(e.target.value)} autoFocus maxLength={300} />
            <div className="flex gap-2 sm:justify-end">
              <Button type="button" variant="ghost" size="lg" className="flex-1 sm:flex-none" onClick={() => { setRejecting(false); setWhy("") }}>{at("mpCancel")}</Button>
              <Button type="submit" variant="destructive" size="lg" className="flex-1 sm:flex-none" disabled={!why.trim()}>{tt("refuse")}</Button>
            </div>
          </form>
        ) : (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-4">
            {a.due && <p className="flex w-full items-center gap-1.5 text-xs text-muted-foreground sm:mr-auto sm:w-auto"><Hourglass className="size-3.5" aria-hidden />{at("phAutoBy", { when: fmtWhen(a.due, lang) })}</p>}
            <Button variant="outline" size="lg" className="flex-1 sm:flex-none" onClick={() => setRejecting(true)}>{tt("refuse")}</Button>
            <Button size="lg" className="flex-1 sm:flex-none" onClick={approve}><Check /> {tt("approve")}</Button>
          </div>
        )
      )}
    </article>
  )
}

/** A queue section that opens and closes from its heading. */
function Section({ id, title, n, children }: { id: string; title: string; n: number; children: React.ReactNode }) {
  return (
    <Collapsible defaultOpen asChild>
      <section aria-labelledby={id} className="group/sec space-y-3">
        <h2 id={id} className="text-base font-semibold">
          <CollapsibleTrigger className="flex min-h-10 w-full items-center gap-2 rounded-lg text-left focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
            {title}
            <span className="grid min-w-5 place-items-center rounded-full bg-muted px-1.5 text-xs font-medium text-muted-foreground tabular-nums">{n}</span>
            <ChevronDown className="ml-auto size-4 text-muted-foreground transition-transform group-data-[state=closed]/sec:-rotate-90" aria-hidden />
          </CollapsibleTrigger>
        </h2>
        <CollapsibleContent className="space-y-4">{children}</CollapsibleContent>
      </section>
    </Collapsible>
  )
}

function Empty({ text }: { text: string }) {
  return (
    <div className="rounded-2xl border border-dashed bg-card px-6 py-8 text-center">
      <Check className="mx-auto size-5 text-success" aria-hidden />
      <p className="mt-2 text-sm text-muted-foreground">{text}</p>
    </div>
  )
}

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
    applyHoursRules()
    const id = window.setInterval(() => applyHoursRules(), 60000)
    return () => window.clearInterval(id)
  }, [])
  const hours = hoursQueue(s)
  const hoursWaiting = hours.filter(a => a.status === "Pending").sort((a, b) => (a.due || "").localeCompare(b.due || ""))
  const hoursList = tab === "waiting" ? hoursWaiting : hours.filter(a => a.status !== "Pending")
  const count = waiting.length + hoursWaiting.length

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader title={t("approvals")} description={at("apQueueDesc")} />
      <div role="group" aria-label={t("approvals")} className="inline-flex rounded-xl bg-muted p-1">
        {(["waiting", "decided"] as const).map(k => (
          <button
            key={k}
            type="button"
            aria-pressed={tab === k}
            onClick={() => setTab(k)}
            className={cn("flex min-h-10 items-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none", tab === k ? "bg-card shadow-soft" : "text-muted-foreground hover:text-foreground")}
          >
            {at(k === "waiting" ? "mpWaiting" : "mpDecided")}
            {k === "waiting" && count > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-warning-soft px-1.5 text-xs text-warning tabular-nums">{count}</span>}
          </button>
        ))}
      </div>

      <Section id="ap-hours" title={at("phSection")} n={hoursList.length}>
        {hoursList.length ? <div className="space-y-4">{hoursList.map(a => <HoursCard key={a.id} a={a} />)}</div> : <Empty text={at(tab === "waiting" ? "phEmpty" : "phEmptyDecided")} />}
      </Section>

      <Section id="ap-punch" title={at("ntKindPunch")} n={list.length}>
        {tab === "waiting" && <UnfixedGaps />}
        {list.length ? <div className="space-y-4">{list.map(r => <RequestCard key={r.id} r={r} />)}</div> : <Empty text={at(tab === "waiting" ? "mpEmpty" : "mpEmptyDecided")} />}
      </Section>
    </div>
  )
}

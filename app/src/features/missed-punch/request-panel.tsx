/* Employee side: the request form, the "Missed punch" pill that opens it, and the list of the employee's requests. */
import { useState } from "react"
import { ClockAlert, Send, TriangleAlert } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { ResponsivePanel } from "@/components/app/responsive-panel"
import { StatusPill } from "@/components/app/status"
import { PERSONAS, REASONS } from "@/data/reference-data"
import { fmtClock, fmtDay, todayStr } from "@/lib/dates"
import { punchGaps } from "@/lib/engine"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { useDemo } from "@/store/store"
import type { PunchType } from "@/store/types"
import { managerName } from "@/features/time-off/time-off-model"
import {
  cancelMissedPunch, managerOf, STATUS_TONE, pendingFor, PUNCH_LABEL_KEY, REQUESTABLE, requestsOf, submitMissedPunch, useMissedPunchForm,
} from "./missed-punch-model"


/** The red "Missed punch" marker on a segment with no out punch. It opens the request, or says it is already requested. */
export function MissedPill({ date, after, locked, className, type = "OUT" }: { date: string; after: string; locked?: boolean; className?: string; type?: "IN" | "OUT" }) {
  const { t, at, lang } = useT()
  const pending = useDemo(st => pendingFor(st.s, date, type))
  const show = useMissedPunchForm(st => st.show)
  const s = useDemo(st => st.s)
  const gap = punchGaps(s, s.persona).find(g => g.date === date && g.type === type)
  if (pending) return <StatusPill tone="warning" className={className}>{at("mpRequested")} · {fmtClock(pending.time, lang)}</StatusPill>
  if (locked) return <StatusPill tone="danger" className={className}>{t(type === "IN" ? "missedIn" : "missed")}</StatusPill>
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-x-2 gap-y-1", className)}>
      <span className="text-sm font-medium whitespace-nowrap text-destructive">{t(type === "IN" ? "missedIn" : "missed")}</span>
      <Button size="sm" variant="outline" className="h-8 border-destructive/40 text-destructive hover:bg-destructive hover:text-white" onClick={() => show(gap ? { gap } : { date, type, after })}>
        <ClockAlert /> {at("mpFix")}
      </Button>
    </span>
  )
}

/** Remounted on every opening (not on closing, so the close animation still plays) so it starts from what it was opened on (a missed segment, or a blank request). */
export function MissedPunchForm() {
  const form = useMissedPunchForm()
  return <FormPanel key={form.n} />
}

function FormPanel() {
  const { t, at, lang } = useT()
  const form = useMissedPunchForm()
  const persona = useDemo(st => st.s.persona)
  const [date, setDate] = useState(form.date)
  const [type, setType] = useState<PunchType>(form.type)
  /** The scheduled start (In) or end (Out) for that day, so the fix starts from the shift's own time. */
  const schedTime = (d: string, k: PunchType) => {
    const sc = PERSONAS[persona as keyof typeof PERSONAS]?.sched
    if (!sc || !d || !sc.days.includes(new Date(`${d}T12:00`).getDay())) return ""
    return k === "IN" ? sc.start : k === "OUT" ? sc.end : ""
  }
  const [time, setTime] = useState(() => schedTime(form.date, form.type))
  const [touched, setTouched] = useState(false)
  const [reason, setReason] = useState(REASONS[0])
  const [note, setNote] = useState("")
  const [error, setError] = useState("")

  const after = form.after && date === form.date && type === "OUT" ? form.after : null
  const send = () => {
    const err = submitMissedPunch({ date, time, type, reason, note, after, gap: form.gap })
    if (err) { setError(err); return }
    form.close()
    toast.success(at("mpSent", { manager: managerName(managerOf(persona)) }))
  }

  return (
    <ResponsivePanel
      open={form.open}
      onOpenChange={o => !o && form.close()}
      title={at("mpTitle")}
      description={at("mpDesc")}
      footer={
        <div className="flex w-full gap-2 sm:justify-end">
          <Button variant="outline" size="lg" className="flex-1 sm:flex-none" onClick={form.close}>{at("mpCancel")}</Button>
          <Button size="lg" className="flex-1 sm:flex-none" onClick={send}><Send /> {at("mpSend")}</Button>
        </div>
      }
    >
      <form className="grid gap-4" onSubmit={e => { e.preventDefault(); send() }} noValidate>
        {form.gap && (
          <p className="flex gap-2.5 rounded-xl bg-destructive-soft px-3 py-2.5 text-sm">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
            <span><b className="block font-medium">{at("mpFromUkg", { what: t(form.gap.type === "OUT" ? "missed" : "missedIn"), day: fmtDay(form.gap.date, lang) })}</b>{at("mpFromUkgHelp")}</span>
          </p>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="mp-date">{at("mpDate")}</Label>
            <Input id="mp-date" type="date" className="h-11" max={todayStr()} value={date} onChange={e => { setDate(e.target.value); if (!touched) setTime(schedTime(e.target.value, type)); setError("") }} required disabled={!!form.gap} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mp-time">{at("mpTime")}</Label>
            <Input id="mp-time" type="time" className="h-11 tabular-nums" value={time} onChange={e => { setTime(e.target.value); setTouched(true); setError("") }} required autoFocus aria-describedby={after ? "mp-after" : undefined} aria-invalid={!!error || undefined} />
          </div>
        </div>
        {after && <p id="mp-after" className="-mt-2 text-sm text-muted-foreground">{at("mpAfter", { time: fmtClock(after, lang) })}</p>}
        {form.gap?.type === "IN" && form.gap.near && <p className="-mt-2 text-sm text-muted-foreground">{at("mpBefore", { time: fmtClock(form.gap.near, lang) })}</p>}

        <fieldset className="space-y-1.5" disabled={!!form.gap}>
          <legend className="mb-1.5 text-sm font-medium">{at("mpPunch")}</legend>
          <div className="grid grid-cols-2 gap-2">
            {REQUESTABLE.map(k => (
              <label key={k} className={cn("flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border px-3 text-sm transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50", type === k ? "border-primary bg-primary-soft font-medium text-primary" : "hover:bg-muted")}>
                <input type="radio" name="mp-type" value={k} checked={type === k} onChange={() => { setType(k); if (!touched) setTime(schedTime(date, k)); setError("") }} className="sr-only" />
                <span className={cn("grid size-4 place-items-center rounded-full border-2", type === k ? "border-primary" : "border-muted-foreground/50")} aria-hidden>
                  {type === k && <span className="size-1.5 rounded-full bg-primary" />}
                </span>
                {t(PUNCH_LABEL_KEY[k])}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="space-y-1.5">
          <Label htmlFor="mp-reason">{at("mpReason")}</Label>
          <Select value={reason} onValueChange={setReason}>
            <SelectTrigger id="mp-reason" className="h-11 w-full"><SelectValue /></SelectTrigger>
            <SelectContent>{REASONS.filter(r => r !== "Approved by manager").map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="mp-note">{at("mpNote")}</Label>
          <Textarea id="mp-note" rows={2} value={note} onChange={e => setNote(e.target.value)} maxLength={300} />
        </div>
        {error && <p role="alert" className="rounded-xl bg-destructive-soft px-3 py-2.5 text-sm font-medium text-destructive">{at(error)}</p>}
      </form>
    </ResponsivePanel>
  )
}

/** Missed punches UKG flagged on the employee's timecard that still need a fix (DEC-041). Hidden when there are none. */
export function PunchGapsCard() {
  const { t, at, lang } = useT()
  const s = useDemo(st => st.s)
  const show = useMissedPunchForm(st => st.show)
  const gaps = punchGaps(s, s.persona)
  if (!gaps.length) return null
  return (
    <section aria-labelledby="mp-gaps" aria-describedby="mp-gaps-help" className="rounded-2xl border border-destructive/40 bg-card px-3 py-2 shadow-soft sm:px-4">
      <h2 id="mp-gaps" className="flex items-center gap-1.5 text-sm font-semibold"><TriangleAlert className="size-3.5 text-destructive" aria-hidden />{at("mpGapsTitle", { n: gaps.length })}</h2>
      <p id="mp-gaps-help" className="sr-only">{at("mpGapsHelp")}</p>
      <ul className="divide-y">
        {gaps.map(g => (
          <li key={g.date + g.type} className="flex items-center gap-3 py-1.5">
            <span className="min-w-0 flex-1 text-sm leading-snug sm:truncate">
              <b className="font-medium">{t(g.type === "OUT" ? "missed" : "missedIn")} · {fmtDay(g.date, lang)}</b>
              {g.near && <span className="text-muted-foreground"> · {at(g.type === "OUT" ? "mpLastPunch" : "mpFirstPunch", { time: fmtClock(g.near, lang) })}</span>}
            </span>
            <Button size="sm" variant="ghost" className="h-8 shrink-0 px-2 text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => show({ gap: g })}>
              <ClockAlert /> <span className="max-sm:sr-only">{at("mpFix")}</span>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** The employee's own requests, newest first. Hidden until there is one. */
export function MyMissedPunches() {
  const { t, at, tt, lang } = useT()
  const s = useDemo(st => st.s)
  const mine = requestsOf(s).filter(r => r.emp === s.persona && r.status !== "Cancelled").slice(0, 6)
  if (!mine.length) return null
  return (
    <section aria-labelledby="mp-mine" className="rounded-2xl border bg-card p-5 shadow-soft">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="mp-mine" className="text-lg font-semibold">{at("mpMine")}</h2>
        <span className="text-sm text-muted-foreground">{at("mpMineNote")}</span>
      </div>
      <ul className="divide-y">
        {mine.map(r => (
          <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
            <span className="w-20 shrink-0 text-lg font-semibold whitespace-nowrap tabular-nums">{fmtClock(r.time, lang)}</span>
            <span className="min-w-0 flex-1 text-sm">
              <b className="block font-medium">{t(PUNCH_LABEL_KEY[r.type])} · {fmtDay(r.date, lang)}</b>
              <span className="text-muted-foreground">{r.reason}{r.decisionNote ? ` — ${r.decisionNote}` : ""}</span>
            </span>
            <span className="flex items-center gap-2">
              <StatusPill tone={STATUS_TONE[r.status]}>{tt(r.status)}</StatusPill>
              {r.status === "Submitted" && <Button variant="ghost" size="sm" onClick={() => cancelMissedPunch(r.id)}>{at("mpWithdraw")}</Button>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

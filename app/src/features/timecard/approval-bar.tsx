/* DEC-109 / DEC-110: UKG-style timecard approval. The manager approves a pay period or a range of days on the timecard;
   the employee can ask for it. Approved days are marked, never locked. */
import { useEffect, useState } from "react"
import { Check, CircleCheck, CircleX, Send, Undo2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { StatusPill } from "@/components/app/status"
import { addDays, periodDays, todayStr, ymd } from "@/lib/dates"
import { useT } from "@/lib/i18n"
import { useDemo } from "@/store/store"
import { fmtDateRange, fmtWhen, personName } from "@/features/time-off/time-off-model"
import { managerOf } from "@/features/missed-punch/missed-punch-model"
import { allDays, approvedOf, cancelRequest, canApprove, elapsed, myRequests, offOf, periodStatus, rangeDays, rangeStatus, requestApproval, setApproval, takePreset } from "./tc-approval"

type Quick = "today" | "yesterday"
type Frame = "cur" | "prev" | "range" | Quick
type Range = { from: string; to: string }

function RangePill({ done, total, full, status }: { done: number; total: number; full: boolean; status?: "rejected" }) {
  const { at } = useT()
  if (status === "rejected" && !full) return <StatusPill tone="danger" icon={CircleX}>{at("tcaRejected")}</StatusPill>
  return full
    ? <StatusPill tone="success" icon={CircleCheck}>{at("tcaFull")}</StatusPill>
    : <StatusPill tone={done ? "info" : "neutral"}>{at("tcaStatus", { done, total })}</StatusPill>
}

function Progress({ emp }: { emp: string }) {
  const s = useDemo(st => st.s)
  return <RangePill {...periodStatus(s, emp, s.period)} />
}

/** Timeframe picker shared by the manager and the employee: a pay period (moves the timecard to it) or any dates
    across the two pay periods the demo shows, up to today. */
function useTimeframe(initial: Range | null = null, start: Quick | null = null) {
  const s = useDemo(st => st.s)
  const setPeriod = useDemo(st => st.setPeriod)
  const { at } = useT()
  const [range, setRange] = useState<Range | null>(initial)
  // Starts on Today unless opened on given dates (a request from the approvals queue).
  const [quick, setQuick] = useState<Quick | null>(initial ? null : start)
  const days = allDays(), today = todayStr(), week = periodDays(s.period)
  const dayOf = (q: Quick) => (q === "today" ? today : ymd(addDays(new Date(), -1)))
  const frame: Frame = quick ?? (range ? "range" : s.period === 0 ? "cur" : "prev")
  const span = quick ? { from: dayOf(quick), to: dayOf(quick) } : range ?? { from: week[0], to: week[6] }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (quick) setPeriod(offOf(dayOf(quick))) }, [])
  const pick = (v: Frame) => {
    setQuick(null)
    if (v === "range") return setRange({ from: week[0], to: elapsed(s.period).at(-1) || week[0] })
    setRange(null)
    // Today / yesterday: one day, and the timecard moves to the pay period that holds it.
    if (v === "today" || v === "yesterday") { setQuick(v); return setPeriod(offOf(dayOf(v))) }
    setPeriod(v === "cur" ? 0 : -1)
  }
  const ui = (id: string) => (
    <>
      <div className="space-y-1 max-sm:w-full">
        <Label htmlFor={`${id}-frame`} className="text-xs text-muted-foreground">{at("tcaTimeframe")}</Label>
        <Select value={frame} onValueChange={v => pick(v as Frame)}>
          <SelectTrigger id={`${id}-frame`} className="w-full sm:w-52"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="today">{at("tcaToday")}</SelectItem>
            <SelectItem value="yesterday">{at("tcaYesterday")}</SelectItem>
            <SelectItem value="prev">{at("tcaPrev")}</SelectItem>
            <SelectItem value="cur">{at("tcaCur")}</SelectItem>
            <SelectItem value="range">{at("tcaRange")}</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {range && (
        <div className="grid grid-cols-2 gap-2 max-sm:w-full">
          <div className="space-y-1">
            <Label htmlFor={`${id}-from`} className="text-xs text-muted-foreground">{at("tcaFrom")}</Label>
            <Input id={`${id}-from`} type="date" min={days[0]} max={range.to} value={range.from} onChange={e => e.target.value && setRange({ ...range, from: e.target.value })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`${id}-to`} className="text-xs text-muted-foreground">{at("tcaTo")}</Label>
            <Input id={`${id}-to`} type="date" min={range.from} max={today} value={range.to} onChange={e => e.target.value && setRange({ ...range, to: e.target.value })} />
          </div>
        </div>
      )}
    </>
  )
  return { span, ui }
}

/** Manager, working on a direct report's timecard: pick the timeframe, then approve or remove approval. */
export function ApprovalBar({ emp }: { emp: string }) {
  const s = useDemo(st => st.s)
  const { at, lang } = useT()
  // Opened from a request in the approvals queue: start on the requested dates.
  const [initial] = useState(takePreset)
  const { span, ui } = useTimeframe(initial, "today")
  const picked = rangeDays(span.from, span.to)
  const appr = approvedOf(s, emp)
  const who = personName(emp)

  if (!canApprove(s, emp)) return s.actingAs ? <p className="text-sm text-muted-foreground">{at("tcaIndirect")}</p> : null

  const act = (approve: boolean) => {
    const target = picked.filter(d => (approve ? !appr[d] : appr[d]))
    if (!target.length) return toast(at("tcaNothing"))
    setApproval(emp, target, approve)
    const dates = fmtDateRange({ start: target[0], end: target.at(-1)! }, lang)
    if (approve) toast.success(at("tcaApprovedToast", { dates, who }))
    else toast(at("tcaRemovedToast", { dates }))
  }

  return (
    <section aria-labelledby="tc-appr" className="rounded-2xl border bg-card p-3 shadow-soft sm:p-4">
      <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1 basis-56 space-y-1">
          <h2 id="tc-appr" className="flex flex-wrap items-center gap-2 text-sm font-semibold">{at("tcaReqTitle")} <Progress emp={emp} /></h2>
          <p className="text-xs text-muted-foreground">{at("tcaOpenNote")}</p>
        </div>
        <div className="flex flex-wrap items-end gap-2 max-sm:w-full">
          {ui("tc")}
          <div className="flex gap-2 max-sm:w-full">
            <Button variant="outline" className="max-sm:flex-1" disabled={!picked.some(d => appr[d])} onClick={() => act(false)}><Undo2 /> {at("tcaRemove")}</Button>
            <Button className="max-sm:flex-1" disabled={!picked.some(d => !appr[d])} onClick={() => act(true)}><Check /> {at("tcaApprove")}</Button>
          </div>
        </div>
      </div>
    </section>
  )
}

/** Employee: ask the direct manager to approve a pay period or any range of days. */
export function RequestApprovalCard({ emp }: { emp: string }) {
  const s = useDemo(st => st.s)
  const { at, t, lang } = useT()
  const { span, ui } = useTimeframe(null, "today")
  const [confirming, setConfirming] = useState(false)
  const picked = rangeDays(span.from, span.to)
  const full = rangeStatus(s, emp, span.from, span.to).full
  const mine = myRequests(s, emp)
  const manager = personName(managerOf(emp))
  const send = () => {
    setConfirming(false)
    requestApproval(picked[0], picked.at(-1)!)
    toast.success(at("tcaReqSent", { manager }))
  }
  return (
    <section aria-labelledby="tc-req-appr" className="rounded-2xl border bg-card p-4 shadow-soft sm:p-5">
      <div className="space-y-1">
        <h2 id="tc-req-appr" className="flex flex-wrap items-center gap-2 font-semibold">{at("tcaReqTitle")} <Progress emp={emp} /></h2>
        <p className="text-sm text-muted-foreground">{at("tcaReqDesc", { manager })}</p>
      </div>
      <div className="mt-4 flex flex-wrap items-end gap-2">
        {ui("tc-req")}
        <Button size="lg" className="max-sm:w-full" disabled={!picked.length || full} onClick={() => setConfirming(true)}><Send /> {at("tcaReqBtn")}</Button>
      </div>
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent role="alertdialog" className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{at("tcaConfirmTitle")}</DialogTitle>
            <DialogDescription>
              {at("tcaConfirmDesc", { manager, n: picked.length })}{" "}
              <b className="font-semibold text-foreground tabular-nums">{picked.length ? fmtDateRange({ start: picked[0], end: picked.at(-1)! }, lang) : ""}</b>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" size="lg" onClick={() => setConfirming(false)}>{t("cancel")}</Button>
            <Button size="lg" onClick={send} autoFocus><Send /> {at("tcaSend")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {mine.length > 0 && (
        <div className="mt-5 border-t pt-4">
          <h3 className="text-sm font-medium">{at("tcaMyReqs")}</h3>
          <ul className="mt-1 divide-y">
            {mine.map(r => (
              <li key={r.start + r.end} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-medium tabular-nums">{fmtDateRange({ start: r.start, end: r.end }, lang)}</p>
                  <p className="text-xs text-muted-foreground">{at("tcaReqOn", { when: fmtWhen(r.at, lang) })}</p>
                  {r.status === "rejected" && !r.full && r.note && (
                    <p className="mt-1 text-sm text-muted-foreground"><b className="font-medium text-foreground">{at("tcaRejectedBy", { who: r.by || manager })}:</b> {r.note}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <RangePill {...r} />
                  {!r.full && r.status !== "rejected" && (
                    <Button variant="ghost" size="sm" onClick={() => { cancelRequest(r.start, r.end); toast(at("tcaCancelled")) }}
                      aria-label={`${at("tcaCancelReq")}: ${fmtDateRange({ start: r.start, end: r.end }, lang)}`}>{at("tcaCancelReq")}</Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

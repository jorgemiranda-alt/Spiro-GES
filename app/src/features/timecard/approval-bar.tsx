/* DEC-109 / DEC-110: UKG-style timecard approval. The manager approves a pay period or a range of days on the timecard;
   the employee can ask for it. Approved days are marked, never locked. */
import { useState } from "react"
import { Check, CircleCheck, CircleX, Send, Undo2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { StatusPill } from "@/components/app/status"
import { todayStr, type Timeframe } from "@/lib/dates"
import { useT } from "@/lib/i18n"
import { useDemo } from "@/store/store"
import { fmtDateRange, fmtWhen, personName } from "@/features/time-off/time-off-model"
import { managerOf } from "@/features/missed-punch/missed-punch-model"
import { allDays, approvedOf, cancelRequest, canApprove, myRequests, periodStatus, rangeStatus, requestApproval, setApproval } from "./tc-approval"
import { TimeframePicker } from "./timeframe-picker"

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

/** The timecard's own timeframe (shared state), so both pickers always show the same thing.
    Only days the demo holds, up to today, can be approved. */
export type Frame = { tf: Timeframe; range: Range; dates: string[]; onTf: (tf: Timeframe) => void; onRange: (r: Range) => void }
function useTimeframe(f: Frame) {
  const today = todayStr(), all = allDays(), first = all[0], last = all.at(-1)!
  // span: the whole picked period (what the employee asks for); picked: its elapsed days (what can be approved now).
  const span = f.dates.filter(d => d >= first && d <= last)
  const picked = span.filter(d => d <= today)
  const ui = <TimeframePicker tf={f.tf} days={f.dates} range={f.range} min={first} max={today} onTf={f.onTf} onRange={f.onRange} />
  return { span, picked, ui }
}

/** Manager, working on a direct report's timecard: pick the timeframe, then approve or remove approval. */
export function ApprovalBar({ emp, frame }: { emp: string; frame: Frame }) {
  const s = useDemo(st => st.s)
  const { at, lang } = useT()
  const { picked, ui } = useTimeframe(frame)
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
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="min-w-0 flex-1 basis-56 space-y-1">
          <h2 id="tc-appr" className="flex flex-wrap items-center gap-2 text-sm font-semibold">{at("tcaReqTitle")} <Progress emp={emp} /></h2>
          <p className="text-xs text-muted-foreground">{at("tcaOpenNote")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
          {ui}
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
export function RequestApprovalCard({ emp, frame }: { emp: string; frame: Frame }) {
  const s = useDemo(st => st.s)
  const { at, t, lang } = useT()
  const { span, ui } = useTimeframe(frame)
  const [confirming, setConfirming] = useState(false)
  const full = !!span.length && rangeStatus(s, emp, span[0], span.at(-1)!).full
  const mine = myRequests(s, emp)
  const manager = personName(managerOf(emp))
  const send = () => {
    setConfirming(false)
    requestApproval(span[0], span.at(-1)!)
    toast.success(at("tcaReqSent", { manager }))
  }
  return (
    <section aria-labelledby="tc-req-appr" className="rounded-2xl border bg-card p-4 shadow-soft sm:p-5">
      <div className="space-y-1">
        <h2 id="tc-req-appr" className="flex flex-wrap items-center gap-2 font-semibold">{at("tcaReqTitle")} <Progress emp={emp} /></h2>
        <p className="text-sm text-muted-foreground">{at("tcaReqDesc", { manager })}</p>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {ui}
        <Button size="lg" className="max-sm:w-full" disabled={!span.length || full} onClick={() => setConfirming(true)}><Send /> {at("tcaReqBtn")}</Button>
      </div>
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent role="alertdialog" className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{at("tcaConfirmTitle")}</DialogTitle>
            <DialogDescription>
              {at("tcaConfirmDesc", { manager, n: span.length })}{" "}
              <b className="font-semibold text-foreground tabular-nums">{span.length ? fmtDateRange({ start: span[0], end: span.at(-1)! }, lang) : ""}</b>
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

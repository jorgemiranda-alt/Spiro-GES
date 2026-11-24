/* DEC-070 / DEC-074: an hourly employee asks for hours on one project; the manager approves or refuses. */
import { useState } from "react"
import { Plus } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ResponsivePanel } from "@/components/app/responsive-panel"
import { Notice, StatusPill, rowTone } from "@/components/app/status"
import { PROJECTS } from "@/data/reference-data"
import { assigned, tasksFor } from "@/lib/engine"
import { fmtDay, fmtH, periodDays, periodKey, todayStr } from "@/lib/dates"
import { useT } from "@/lib/i18n"
import { useDemo } from "@/store/store"
import { requestProjectHours } from "@/features/project-hours/hours-approval"

export function HoursRequestCard() {
  const s = useDemo(st => st.s)
  const { at, tt, lang } = useT()
  const dates = periodDays(s.period)
  const blank = () => ({ proj: "", task: "", date: dates.includes(todayStr()) ? todayStr() : dates[0], hours: "", reason: "" })
  const [open, setOpen] = useState(false)
  const [f, setF] = useState(blank)
  const [err, setErr] = useState(false)
  const projects = assigned(s, s.persona)
  const cat = PROJECTS[f.proj]
  const myTasks = f.proj ? tasksFor(s.persona, f.proj) : [] // DEC-089: assigned tasks only
  const mine = s.approvals.filter(a => a.emp === s.persona && a.period === periodKey(s.period) && a.src === "Request")
  const label = (proj: string) => PROJECTS[proj]?.name || proj

  const send = () => {
    const hours = Number(f.hours)
    if (!f.proj || f.date > todayStr() || (cat?.taskReq && !f.task) || !(hours >= 0.25 && hours <= 24) || !f.reason.trim()) return setErr(true)
    requestProjectHours({ proj: f.proj, task: f.task, date: f.date, hours, reason: f.reason.trim() })
    toast.success(at("tcReqSent", { hours: fmtH(hours, lang), project: label(f.proj) }))
    setOpen(false)
  }

  return (
    <section aria-labelledby="tc-req" className="rounded-2xl border bg-card p-4 shadow-soft sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-64">
          <h2 id="tc-req" className="font-semibold">{at("tcReqTitle")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{at("tcReqDesc")}</p>
        </div>
        <Button size="lg" className="w-full sm:w-auto" onClick={() => { setF(blank()); setErr(false); setOpen(true) }}><Plus /> {at("tcReqNew")}</Button>
      </div>
      {mine.length ? (
        <ul className="mt-4 divide-y border-t">
          {mine.map(a => (
            <li key={a.id} className="py-2.5 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="min-w-0 truncate"><span className="font-medium">{label(a.proj)}</span>{a.task && <span className="text-muted-foreground"> · {a.task}</span>}</span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="tabular-nums">{fmtH(a.hours, lang)} h</span>
                  <StatusPill tone={rowTone(a.status)}>{a.auto ? at("phAutoApproved") : a.status === "Pending" ? at("submitted") : tt(a.status)}</StatusPill>
                </span>
              </div>
              <p className="text-xs text-muted-foreground">{fmtDay(dates[a.days.findIndex(h => h > 0)] || a.period, lang)}{a.reason && ` · ${a.reason}`}</p>
              {a.status === "Rejected" && a.note && <p className="mt-1 text-xs"><b className="font-medium">{tt("reason")}:</b> {a.note}</p>}
            </li>
          ))}
        </ul>
      ) : <p className="mt-3 text-sm text-muted-foreground">{at("tcReqEmpty")}</p>}

      <ResponsivePanel
        open={open}
        onOpenChange={setOpen}
        title={at("tcReqNew")}
        description={at("tcReqDesc")}
        footer={<><Button variant="outline" size="lg" onClick={() => setOpen(false)}>{at("mpCancel")}</Button><Button size="lg" onClick={send}>{at("tcReqSend")}</Button></>}
      >
        <div className="space-y-4">
          {err && <Notice tone="danger">{at("tcReqErr")}</Notice>}
          <div className="space-y-1.5">
            <Label htmlFor="req-proj">{at("tcReqProject")}</Label>
            <Select value={f.proj} onValueChange={v => setF({ ...f, proj: v, task: "" })}>
              <SelectTrigger id="req-proj" className="w-full"><SelectValue placeholder={at("tcReqProject")} /></SelectTrigger>
              <SelectContent>{projects.map(c => <SelectItem key={c} value={c}>{c} · {label(c)}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {!!myTasks.length && (
            <div className="space-y-1.5">
              <Label htmlFor="req-task">{at("tcReqTask")}</Label>
              <Select value={f.task} onValueChange={v => setF({ ...f, task: v })}>
                <SelectTrigger id="req-task" className="w-full"><SelectValue placeholder={at("tcReqTask")} /></SelectTrigger>
                <SelectContent>{myTasks.map(x => <SelectItem key={x} value={x}>{x}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="req-date">{at("tcReqDate")}</Label>
              <Input id="req-date" type="date" min={dates[0]} max={dates[6] < todayStr() ? dates[6] : todayStr()} value={f.date} onChange={e => setF({ ...f, date: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="req-hours">{at("tcReqHours")}</Label>
              <Input id="req-hours" type="number" inputMode="decimal" min={0.25} max={24} step={0.25} value={f.hours} onChange={e => setF({ ...f, hours: e.target.value })} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="req-why">{at("tcReqReason")}</Label>
            <Textarea id="req-why" rows={2} maxLength={300} value={f.reason} onChange={e => setF({ ...f, reason: e.target.value })} />
          </div>
        </div>
      </ResponsivePanel>
    </section>
  )
}

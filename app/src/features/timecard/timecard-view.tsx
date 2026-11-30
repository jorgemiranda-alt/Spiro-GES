import { useMemo, useState } from "react"
import { RefreshCw } from "lucide-react"
import { toast } from "sonner"
import { MetaPill, PageHeader } from "@/components/app/common"
import { fmtClock, fmtH, hm, periodDays, timeframeDays, WEEK_OFF, type Timeframe } from "@/lib/dates"
import { buildDays } from "@/lib/engine"
import { TimeframePicker } from "./timeframe-picker"
import { useT } from "@/lib/i18n"
import { useDemo } from "@/store/store"
import { ClassicTimecard, TimecardTotals } from "./classic-timecard"
import { isManager } from "@/features/time-off/time-off-model"
import { EmployeeSwitcher, useActingFor } from "@/components/app/employee-switcher"
import { HoursRequestCard } from "./hours-request"
import { HOURS_APPROVAL, isHourly } from "@/features/project-hours/hours-approval"
import { ApprovalBar, RequestApprovalCard } from "./approval-bar"
import { periodStatus } from "./tc-approval"
import { MissedPunchForm, MyMissedPunches, PunchGapsCard } from "@/features/missed-punch/request-panel"

export default function TimecardView() {
  const s = useDemo(st => st.s)
  const { lang, t, at } = useT()
  const emp = s.persona
  const setPeriod = useDemo(st => st.setPeriod)
  const [tf, setTf] = useState<Timeframe>(() => (s.period === -1 ? "prevWeek" : s.period === 1 ? "nextWeek" : "curWeek"))
  const [range, setRange] = useState(() => { const w = periodDays(0); return { from: w[0], to: w[6] } })
  const dates = useMemo(() => timeframeDays(tf, range), [tf, range])
  const days = useMemo(() => buildDays(s, emp, dates), [s, emp, dates])
  // Week timeframes also move the week the approval and request cards work on.
  const pickTf = (v: Timeframe) => { setTf(v); if (WEEK_OFF[v] !== undefined) setPeriod(WEEK_OFF[v]!) }
  const isWeek = WEEK_OFF[tf] !== undefined
  // DEC-110: approval marks days but does not lock them; only a closed pay period would (not modelled in the demo).
  const locked = false
  const approved = s.tcAppr[emp] || {}
  const full = isWeek && periodStatus(s, emp, s.period).full
  const forName = useActingFor()
  const hourly = !isManager(emp) && isHourly(emp)
  const submit = <>
    {HOURS_APPROVAL && !forName && hourly && <HoursRequestCard />}
    {!forName && hourly && <RequestApprovalCard emp={emp} />}
  </>

  const total = days.at(-1)?.cum || 0
  const loaded = (
    <span className="inline-flex items-center gap-1 whitespace-nowrap">
      Loaded {fmtClock(hm(new Date()), lang)}
      <button
        type="button"
        aria-label="Refresh timecard"
        className="grid size-7 place-items-center rounded-md hover:bg-muted hover:text-foreground"
        onClick={() => toast(at("readingUkg"))}
      >
        <RefreshCw className="size-3.5" aria-hidden />
      </button>
    </span>
  )
  const controls = <TimeframePicker tf={tf} onTf={pickTf} range={range} onRange={setRange} days={dates} />

  return (
    <div className="space-y-4 sm:space-y-6">
      <EmployeeSwitcher />
      {forName || isManager(emp) ? (
        // The employee bar above already names whose timecard this is, so the week and actions share one row.
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <h1 className="sr-only">{forName ? `${forName}'s timecard` : t("timecard")}</h1>
          {controls}
        </div>
      ) : (
        <>
          <PageHeader
            title={t("timecard")}
            tags="TC-01,TC-02"
            pill={<MetaPill tone={full ? "success" : "neutral"}>{fmtH(total, lang)} h{full ? " · approved" : tf === "curWeek" ? " this week" : ""}</MetaPill>}
            hideDescriptionOnMobile
            description={<>{at("readOnlyNote")} · {loaded}</>}
            actions={controls}
          />
        </>
      )}
      {forName && <ApprovalBar emp={emp} />}
      {/* DEC-117: missed punches sit above the timecard so they are fixed before anything else. */}
      {!forName && <PunchGapsCard />}
      <MyMissedPunches />
      <MissedPunchForm />
      <ClassicTimecard emp={emp} days={days} locked={locked} approved={approved} />
      <TimecardTotals days={days} />
      {submit}
      <p className="hidden text-sm text-muted-foreground sm:block lg:hidden">Swipe the table sideways to see every column.</p>
    </div>
  )
}

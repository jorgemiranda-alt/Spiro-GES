import { useMemo, useState } from "react"
import { Eye, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ManageProjectsPanel } from "@/features/project-hours/panels"
import { toast } from "sonner"
import { PageHeader } from "@/components/app/common"
import { LayoutToggle } from "@/components/app/layout-toggle"
import { Notice } from "@/components/app/status"
import { WeekNav } from "@/components/app/week-nav"
import { fmtClock, hm, periodKey } from "@/lib/dates"
import { buildPeriod } from "@/lib/engine"
import { useT } from "@/lib/i18n"
import { useDemo } from "@/store/store"
import { ClassicTimecard, TimecardTotals } from "./classic-timecard"
import { ModernTimecard } from "./modern-timecard"
import { isPunchBased } from "./punch-day"
import { isManager } from "@/features/time-off/time-off-model"
import { EmployeeSwitcher, useActingFor } from "@/components/app/employee-switcher"
import { HoursRequestCard } from "./hours-request"
import { isHourly } from "@/features/project-hours/hours-approval"
import { MissedPunchForm, MyMissedPunches, PunchGapsCard } from "@/features/missed-punch/request-panel"

export default function TimecardView() {
  const s = useDemo(st => st.s)
  const { lang, t, at } = useT()
  const emp = s.persona
  const days = useMemo(() => buildPeriod(s, emp, s.period), [s, emp])
  const locked = !!s.tcAppr[emp]?.[periodKey(s.period)]
  const modern = s.settings.layout === "modern"
  const forName = useActingFor()
  const [manage, setManage] = useState(false)
  const submit = !forName && !isManager(emp) && isHourly(emp) && <HoursRequestCard />

  const actions = <div className="flex flex-wrap items-center gap-2">{!modern && <Button variant="outline" size="sm" onClick={() => setManage(true)}><Eye /> {at("manageProjects")}</Button>}<LayoutToggle /></div>
  const weekNav = (
    <WeekNav
      min={-1}
      max={0}
      meta={
        <span className="inline-flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Refresh timecard"
            className="grid size-9 place-items-center rounded-lg hover:bg-muted"
            onClick={() => toast(at("readingUkg"))}
          >
            <RefreshCw className="size-4" aria-hidden />
          </button>
          Loaded {fmtClock(hm(new Date()), lang)}
        </span>
      }
    />
  )

  return (
    <div className="space-y-4 sm:space-y-6">
      <EmployeeSwitcher />
      {forName || isManager(emp) ? (
        // The employee bar above already names whose timecard this is, so the week and actions share one row.
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <h1 className="sr-only">{forName ? `${forName}'s timecard` : t("timecard")}</h1>
          {weekNav}
          {actions}
        </div>
      ) : (
        <>
          <PageHeader
            title={t("timecard")}
            tags="TC-01,TC-02"
            hideDescriptionOnMobile
            description={modern ? at(isPunchBased(emp) ? "tcDescPunch" : "tcDescModern") : at("readOnlyNote")}
            actions={actions}
          />
          {weekNav}
        </>
      )}
      {modern ? (
        <>
          <ModernTimecard key={`${emp}-${s.period}`} emp={emp} days={days} locked={locked} />
          {submit}
          {!forName && <PunchGapsCard />}
        </>
      ) : (
        <>
          {locked && <Notice tone="success">This timecard is approved and read-only.</Notice>}
          <ClassicTimecard emp={emp} days={days} locked={locked} />
          {!forName && <PunchGapsCard />}
          <TimecardTotals days={days} />
          {submit}
          <p className="hidden text-sm text-muted-foreground sm:block lg:hidden">Swipe the table sideways to see every column.</p>
        </>
      )}
      <MyMissedPunches />
      <MissedPunchForm />
      <ManageProjectsPanel open={manage} onOpenChange={setManage} />
    </div>
  )
}

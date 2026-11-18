import { Fragment } from "react"
import { CalendarOff, Info } from "lucide-react"
import { away, DAYS } from "@/data/project-leave"
import { awayOn, type Absence } from "@/lib/leave-overlap"
import { addDays, locale, parseYmd, todayStr, ymd } from "@/lib/dates"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { useDemo } from "@/store/store"
import { fmtDateRange } from "@/features/time-off/time-off-model"

/** Six-week strip of who on the project is away (John Sanders' "horizontal view", EMEA walkthrough 10/30). */
export function WhoIsAway({ code, persona }: { code: string; persona: string }) {
  const { lang, at } = useT()
  const requests = useDemo(st => st.s.timeOff.requests)
  const mode = useDemo(st => st.s.settings.leaveVisibility) || "leads"
  const setSetting = useDemo(st => st.setSetting)
  const { days, abs, rows, others, names } = away(code, persona, requests, mode)
  const today = todayStr()
  const short = (d: string, o: Intl.DateTimeFormatOptions) => parseYmd(d).toLocaleDateString(locale(lang), o)
  const cols = { gridTemplateColumns: `minmax(8.5rem,11rem) repeat(${DAYS}, minmax(1.5rem,1fr))` }
  const ranges = (list: Absence[]) =>
    list.map(a => `${fmtDateRange(a, lang)} (${at(a.status === "Approved" ? "pdAwayApproved" : "pdAwayPending")})`).join("; ")

  const Cell = ({ a, date, children }: { a?: Absence; date: string; children?: React.ReactNode }) => (
    <span
      aria-hidden
      className={cn(
        "grid h-8 place-items-center border-l text-[11px] font-semibold tabular-nums",
        parseYmd(date).getDay() === 1 && "border-l-border/90",
        date === today && "bg-primary-soft/40",
      )}
    >
      {a && (
        <span
          className={cn(
            "h-5 w-full",
            a.status === "Approved" ? "bg-primary" : "bg-[repeating-linear-gradient(135deg,var(--color-primary)_0_2px,transparent_2px_6px)] ring-1 ring-primary/50 ring-inset",
            !awayOn(a, ymdPrev(date)) && "ml-0.5 rounded-l-md",
            !awayOn(a, ymdNext(date)) && "mr-0.5 rounded-r-md",
          )}
        />
      )}
      {children}
    </span>
  )

  const empty = !rows.length && !others.length

  return (
    <section className="rounded-3xl border bg-card p-4 shadow-soft sm:p-5" aria-labelledby="pd-away">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 max-w-2xl">
          <h3 id="pd-away" className="font-semibold">{at("pdAway")}</h3>
          <p className="text-sm text-muted-foreground">{at("pdAwayHelp")}</p>
        </div>
        <span className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-4 rounded-sm bg-primary" aria-hidden />{at("pdAwayApproved")}</span>
          <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-4 rounded-sm bg-[repeating-linear-gradient(135deg,var(--color-primary)_0_2px,transparent_2px_6px)] ring-1 ring-primary/50 ring-inset" aria-hidden />{at("pdAwayPending")}</span>
        </span>
      </div>

      {empty ? (
        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-muted p-4 text-sm text-muted-foreground">
          <CalendarOff className="size-5 shrink-0" aria-hidden />{at("pdAwayNone")}
        </div>
      ) : (
        <div tabIndex={0} role="region" aria-label={at("pdAway")} className="mt-4 overflow-x-auto rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <div className="grid min-w-[46rem] text-sm" style={cols}>
            <span className="sticky left-0 z-10 bg-card" />
            {days.map((d, i) => (
              <span key={d} aria-hidden className="col-span-1 h-5 text-[11px] font-medium whitespace-nowrap text-muted-foreground">
                {(i === 0 || parseYmd(d).getDay() === 1) && short(d, { day: "numeric", month: "short" })}
              </span>
            ))}
            <span className="sticky left-0 z-10 bg-card" />
            {days.map(d => (
              <span key={d} aria-hidden className={cn("pb-1 text-center text-[10px] text-muted-foreground", d === today && "font-bold text-primary")}>
                {short(d, { weekday: "narrow" })}
              </span>
            ))}

            {rows.map(m => {
              const mine = abs.filter(a => a.who === m.id)
              return (
                <Fragment key={m.id}>
                  <span className="sticky left-0 z-10 flex min-w-0 items-center gap-2 border-t bg-card py-1.5 pr-2">
                    <span className={cn("grid size-7 shrink-0 place-items-center rounded-full text-[11px] font-semibold", m.id === persona ? "bg-citron text-nav" : "bg-secondary text-secondary-foreground")} aria-hidden>{m.initials}</span>
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{m.name}</span>
                      <span className="sr-only">{ranges(mine)}</span>
                    </span>
                  </span>
                  {days.map(d => <span key={d} className="border-t"><Cell a={mine.find(a => awayOn(a, d))} date={d} /></span>)}
                </Fragment>
              )
            })}

            {!names && others.length > 0 && (
              <>
                <span className="sticky left-0 z-10 flex min-w-0 items-center gap-2 border-t bg-card py-1.5 pr-2">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground" aria-hidden><CalendarOff className="size-3.5" /></span>
                  <span className="min-w-0">
                    <span className="block leading-tight font-medium">{at("pdAwayColleagues")}</span>
                    <span className="sr-only">
                      {days.map(d => [d, others.filter(a => awayOn(a, d)).length] as const).filter(([, n]) => n).map(([d, n]) => `${short(d, { day: "numeric", month: "short" })}: ${n}`).join(", ")}
                    </span>
                  </span>
                </span>
                {days.map(d => {
                  const n = others.filter(a => awayOn(a, d)).length
                  return (
                    <span key={d} className="border-t">
                      <Cell date={d}>{n > 0 && <span className="grid size-6 place-items-center rounded-full bg-primary-soft text-primary">{n}</span>}</Cell>
                    </span>
                  )
                })}
              </>
            )}
          </div>
        </div>
      )}

      <div className="mt-4 rounded-2xl bg-muted p-3 text-xs text-muted-foreground">
        <p className="flex gap-2">
          <Info className="size-4 shrink-0" aria-hidden />
          {names ? at("pdAwayOption") : `${at("pdAwayLeadsOnly")} ${at("pdAwayOption")}`}
        </p>
        <div role="radiogroup" aria-label={at("dsLeave")} className="mt-2 grid gap-1 rounded-xl bg-secondary p-1 sm:inline-flex">
          {(["leads", "project"] as const).map(v => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={mode === v}
              onClick={() => setSetting("leaveVisibility", v)}
              className={cn(
                "min-h-11 rounded-[10px] px-3 text-left sm:min-h-9 text-sm font-medium outline-none transition-[background-color,color,box-shadow] duration-200 focus-visible:ring-3 focus-visible:ring-ring/50",
                mode === v ? "bg-card text-foreground shadow-soft" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {at(v === "leads" ? "dsLeaveLeads" : "dsLeaveProject")}
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}

const shift = (d: string, n: number) => ymd(addDays(parseYmd(d), n))
// Bars join across a weekend: Friday's neighbour is Monday.
const ymdPrev = (d: string) => shift(d, parseYmd(d).getDay() === 1 ? -3 : -1)
const ymdNext = (d: string) => shift(d, parseYmd(d).getDay() === 5 ? 3 : 1)

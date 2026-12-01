import { useState } from "react"
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { addDays, fmtSpan, locale, parseYmd, spanDays, timeframeDays, ymd, type Timeframe } from "@/lib/dates"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"

type Range = { from: string; to: string }

/** Preset grid: one row per unit, columns Previous / Current / Next (no future single day). */
const ROWS = [
  { label: "tfDay", cells: ["yesterday", "today", null] },
  { label: "tfWeek", cells: ["prevWeek", "curWeek", "nextWeek"] },
  { label: "tfPay", cells: ["prevPay", "curPay", "nextPay"] },
] as const satisfies readonly { label: string; cells: readonly (Timeframe | null)[] }[]

/** UKG-style timeframe picker: arrows step through the same unit, the popover picks a preset or a range of dates. */
export function TimeframePicker({ tf, onTf, range, onRange, days, min, max }: {
  tf: Timeframe; onTf: (tf: Timeframe) => void
  range: Range; onRange: (r: Range) => void
  days: string[]
  /** Selectable dates (yyyy-mm-dd); presets wholly outside them are disabled. */
  min?: string; max?: string
}) {
  const { lang, at } = useT()
  const [open, setOpen] = useState(false)
  const loc = locale(lang)
  // Compact cell label: "Mon 30" for a day, "Nov 23 – 29" / "Nov 30 – Dec 6" for a span.
  const short = (d: string[]) => d.length === 1
    ? parseYmd(d[0]).toLocaleDateString(loc, { weekday: "short", day: "numeric" })
    : new Intl.DateTimeFormat(loc, { month: "short", day: "numeric" }).formatRange(parseYmd(d[0]), parseYmd(d.at(-1)!))

  // Arrows move within the current row; a range shifts by its own length.
  const row = ROWS.find(r => (r.cells as readonly (Timeframe | null)[]).includes(tf))?.cells as readonly (Timeframe | null)[] | undefined
  const i = row?.indexOf(tf) ?? -1
  const step = (dir: -1 | 1) => {
    if (tf === "range") {
      const n = spanDays(range.from, range.to).length * dir
      onRange({ from: ymd(addDays(parseYmd(range.from), n)), to: ymd(addDays(parseYmd(range.to), n)) })
    } else if (row?.[i + dir]) onTf(row[i + dir]!)
  }
  const out = (k: Timeframe) => { const d = timeframeDays(k, range); return (!!max && d[0] > max) || (!!min && d.at(-1)! < min) }
  const can = (dir: -1 | 1) => tf === "range" ? !(dir > 0 && max && range.to >= max) && !(dir < 0 && min && range.from <= min) : !!row?.[i + dir] && !out(row[i + dir]!)
  const setRange = (r: Range) => { onRange(r); if (tf !== "range") onTf("range") }

  return (
    <div className="flex items-center gap-1 rounded-2xl border bg-card p-1 shadow-soft max-sm:w-full">
      <Button variant="ghost" size="icon" aria-label={at("tfBack")} disabled={!can(-1)} onClick={() => step(-1)}>
        <ChevronLeft />
      </Button>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={`${at("timeframe")}: ${at(tf)}, ${fmtSpan(days, lang)}`}
            className="group flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-2.5 py-1 text-left outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 data-[state=open]:bg-muted sm:min-w-60"
          >
            <CalendarDays className="size-4 shrink-0 text-primary" aria-hidden />
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
              <span className="truncate text-xs font-medium text-muted-foreground">{at(tf)}</span>
              <span className="truncate text-[15px] font-semibold tabular-nums">{fmtSpan(days, lang)}</span>
            </span>
            <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" aria-hidden />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="max-h-(--radix-popover-content-available-height) w-[min(25rem,calc(100vw-2rem))] gap-3 overflow-y-auto rounded-2xl p-3">
          <div className="grid grid-cols-[auto_repeat(3,minmax(0,1fr))] items-center gap-1.5" role="group" aria-label={at("timeframe")}>
            <span />
            {(["tfPrev", "tfCur", "tfNext"] as const).map(h => (
              <span key={h} className="px-1 text-center text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{at(h)}</span>
            ))}
            {ROWS.map(r => (
              <Row key={r.label} label={at(r.label)}>
                {r.cells.map((k, j) => k ? (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={tf === k}
                    disabled={out(k)}
                    aria-label={`${at(k)}, ${fmtSpan(timeframeDays(k, range), lang)}`}
                    onClick={() => { onTf(k); setOpen(false) }}
                    className={cn(
                      "flex min-h-11 flex-col items-center justify-center rounded-xl border px-1.5 py-1 text-center text-xs leading-snug tabular-nums transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-40",
                      tf === k ? "border-primary bg-primary font-semibold text-primary-foreground" : "border-transparent bg-muted/60 hover:border-border hover:bg-muted",
                      j === 1 && tf !== k && "font-medium text-foreground",
                    )}
                  >
                    {short(timeframeDays(k, range))}
                  </button>
                ) : <span key={j} />)}
              </Row>
            ))}
          </div>
          <div className={cn("space-y-2 rounded-xl border p-2.5 transition-colors", tf === "range" ? "border-primary bg-primary/5" : "border-dashed")}>
            <div className="text-xs font-medium text-muted-foreground">{at("range")}</div>
            <div className="flex items-center gap-2">
              <Input type="date" aria-label={at("rangeFrom")} className="h-10 min-w-0 flex-1" value={range.from} min={min} max={range.to}
                onChange={e => e.target.value && setRange({ ...range, from: e.target.value })} />
              <span className="text-muted-foreground" aria-hidden>–</span>
              <Input type="date" aria-label={at("rangeTo")} className="h-10 min-w-0 flex-1" value={range.to} min={range.from} max={max}
                onChange={e => e.target.value && setRange({ ...range, to: e.target.value })} />
            </div>
          </div>
        </PopoverContent>
      </Popover>
      <Button variant="ghost" size="icon" aria-label={at("tfFwd")} disabled={!can(1)} onClick={() => step(1)}>
        <ChevronRight />
      </Button>
    </div>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <span className="pr-1.5 text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </>
  )
}

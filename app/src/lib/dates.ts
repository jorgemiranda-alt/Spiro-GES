import { LOCALE } from "@/data/i18n"

export const pad = (n: number) => String(n).padStart(2, "0")
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const hm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`
export const addDays = (d: Date, n: number) => {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}
export const parseYmd = (s: string) => {
  const [y, m, d] = s.split("-").map(Number)
  return new Date(y, m - 1, d)
}
export const mins = (s: string) => {
  const [h, m] = s.split(":").map(Number)
  return h * 60 + m
}
export const fromMins = (total: number) => `${pad(Math.floor(total / 60))}:${pad(total % 60)}`
export const tsDate = (ts: string) => ts.slice(0, 10)
export const tsTime = (ts: string) => ts.slice(11, 16)

/** Monday of the week `offset` weeks from the current one. */
export function weekStart(offset = 0) {
  const t = new Date()
  t.setHours(0, 0, 0, 0)
  const dow = (t.getDay() + 6) % 7
  return addDays(t, -dow + offset * 7)
}
export const todayStr = () => ymd(new Date())
export const nowTs = () => `${todayStr()} ${hm(new Date())}`
export const periodKey = (off: number) => ymd(weekStart(off))
export const periodDays = (off: number) => {
  const s = weekStart(off)
  return [...Array(7)].map((_, i) => ymd(addDays(s, i)))
}

export const locale = (lang: string) => LOCALE[lang] || "en-US"
export const fmtDay = (s: string, lang: string) =>
  parseYmd(s).toLocaleDateString(locale(lang), { weekday: "short", month: "short", day: "numeric" })
export const fmtDayShort = (s: string, lang: string) =>
  parseYmd(s).toLocaleDateString(locale(lang), { weekday: "short", day: "numeric" })
export const fmtWeekday = (s: string, lang: string) =>
  parseYmd(s).toLocaleDateString(locale(lang), { weekday: "short" })
export const fmtRange = (off: number, lang: string) => {
  const d = periodDays(off)
  const l = locale(lang)
  return `${parseYmd(d[0]).toLocaleDateString(l, { month: "short", day: "numeric" })} – ${parseYmd(d[6]).toLocaleDateString(l, { month: "short", day: "numeric", year: "numeric" })}`
}
export const fmtH = (h: number, lang: string) =>
  (Math.round(h * 100) / 100).toLocaleString(locale(lang), { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const fmtClock = (t: string, lang: string) => {
  const [h, m] = t.split(":").map(Number)
  const d = new Date()
  d.setHours(h, m, 0, 0)
  return d.toLocaleTimeString(locale(lang), { hour: "2-digit", minute: "2-digit" })
}

/** The seven days of the week that starts on `start` (a period key). */
export const periodDaysFrom = (start: string) => [...Array(7)].map((_, i) => ymd(addDays(parseYmd(start), i)))

/* ---------- Timeframe picker (UKG-style: Today … Range of dates) ---------- */

/** ponytail: US bi-weekly pay periods anchored on Mon 2026-11-23; swap for the employee's UKG pay-rule calendar (EMEA is monthly). */
const PAY_ANCHOR = "2026-11-23"
export const payPeriodStart = (off = 0) => {
  const a = parseYmd(PAY_ANCHOR), t = parseYmd(todayStr())
  const n = Math.floor(Math.round((t.getTime() - a.getTime()) / 864e5) / 14)
  return addDays(a, (n + off) * 14)
}
export const TIMEFRAMES = ["today", "yesterday", "curWeek", "prevWeek", "nextWeek", "curPay", "prevPay", "nextPay", "range"] as const
export type Timeframe = (typeof TIMEFRAMES)[number]
/** Week offset of a week timeframe, so week-based features (approval, requests) follow the picker. */
export const WEEK_OFF: Partial<Record<Timeframe, number>> = { prevWeek: -1, curWeek: 0, nextWeek: 1 }

/** Days from `from` to `to`, inclusive, capped at 62. */
export const spanDays = (from: string, to: string) => {
  const out: string[] = []
  for (let d = parseYmd(from); ymd(d) <= to && out.length < 62; d = addDays(d, 1)) out.push(ymd(d))
  return out
}
export function timeframeDays(tf: Timeframe, range: { from: string; to: string }) {
  const pay = (off: number) => { const s = payPeriodStart(off); return spanDays(ymd(s), ymd(addDays(s, 13))) }
  switch (tf) {
    case "today": return [todayStr()]
    case "yesterday": return [ymd(addDays(new Date(), -1))]
    case "curPay": return pay(0)
    case "prevPay": return pay(-1)
    case "nextPay": return pay(1)
    case "range": return spanDays(range.from, range.to)
    default: return periodDays(WEEK_OFF[tf] ?? 0)
  }
}
export const fmtSpan = (days: string[], lang: string) => {
  if (!days.length) return ""
  const l = locale(lang), f = (s: string, o: Intl.DateTimeFormatOptions) => parseYmd(s).toLocaleDateString(l, o)
  return days.length === 1 ? f(days[0], { weekday: "short", month: "short", day: "numeric", year: "numeric" })
    : `${f(days[0], { month: "short", day: "numeric" })} – ${f(days.at(-1)!, { month: "short", day: "numeric", year: "numeric" })}`
}

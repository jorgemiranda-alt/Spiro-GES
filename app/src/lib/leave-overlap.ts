/* Project-level leave visibility (EMEA-05): who on the same project is away, and on which days.
   No "@/" imports so node --test can load it directly. Dates are YYYY-MM-DD strings. */

export interface Absence { who: string; start: string; end: string; status: "Approved" | "Submitted" }

const parse = (s: string) => {
  const [y, m, d] = s.split("-").map(Number)
  return new Date(y, m - 1, d)
}
const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`

/** The next `n` Monday–Friday dates, starting at `from` (or the Monday after, if it's a weekend). */
export function workdaysFrom(from: string, n: number): string[] {
  const out: string[] = []
  for (let d = parse(from); out.length < n; d.setDate(d.getDate() + 1)) {
    if (d.getDay() % 6) out.push(fmt(d))
  }
  return out
}

export const awayOn = (a: Absence, date: string) => a.start <= date && date <= a.end

/** Absences of other people in `team` that overlap start..end. Approved first, then pending. */
export function clashes(absences: Absence[], team: Set<string>, me: string, start: string, end: string): Absence[] {
  if (!start || !end || end < start) return []
  return absences
    .filter(a => a.who !== me && team.has(a.who) && a.start <= end && start <= a.end)
    .sort((a, b) => (a.status === b.status ? a.start.localeCompare(b.start) : a.status === "Approved" ? -1 : 1))
}

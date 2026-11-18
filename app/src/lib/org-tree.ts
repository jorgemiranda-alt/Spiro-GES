/* Reporting-line helpers for the manager team view (DEC-026). Pure, so tests/org-tree.test.ts can run them. */
export interface Node { pn: string; to: string }
export type Kids<T extends Node> = Record<string, T[]>
export interface Row<T> { p: T; lvl: number }

export const childrenOf = <T extends Node>(people: T[]): Kids<T> =>
  people.reduce<Kids<T>>((m, p) => ((m[p.to] ||= []).push(p), m), {})

/** Everyone below a manager, depth-first, with depth (1 = direct report). Pass `open` to stop at collapsed managers. */
export function reportsOf<T extends Node>(kids: Kids<T>, pn: string, open?: Set<string>): Row<T>[] {
  const out: Row<T>[] = []
  const seen = new Set([pn]) // guards against a reporting loop in bad source data
  const walk = (id: string, lvl: number) => (kids[id] || []).forEach(p => {
    if (seen.has(p.pn)) return
    seen.add(p.pn)
    out.push({ p, lvl })
    if (!open || open.has(p.pn)) walk(p.pn, lvl + 1)
  })
  walk(pn, 1)
  return out
}

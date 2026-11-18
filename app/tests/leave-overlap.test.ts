// Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { clashes, workdaysFrom, type Absence } from "../src/lib/leave-overlap.ts"

const a = (who: string, start: string, end: string, status: Absence["status"] = "Approved"): Absence => ({ who, start, end, status })

test("workdaysFrom skips weekends and starts Monday when given a Saturday", () => {
  assert.deepEqual(workdaysFrom("2026-11-21", 3), ["2026-11-23", "2026-11-24", "2026-11-25"])
  assert.deepEqual(workdaysFrom("2026-11-19", 3), ["2026-11-19", "2026-11-20", "2026-11-23"])
})

test("clashes: same project only, never yourself, inclusive edges, approved before pending", () => {
  const all = [
    a("me", "2026-12-01", "2026-12-03"),
    a("ann", "2026-12-03", "2026-12-05", "Submitted"),
    a("bob", "2026-11-28", "2026-12-01"),
    a("cat", "2026-12-04", "2026-12-06"),
    a("outsider", "2026-12-01", "2026-12-02"),
  ]
  const team = new Set(["me", "ann", "bob", "cat"])
  assert.deepEqual(clashes(all, team, "me", "2026-12-01", "2026-12-03").map(x => x.who), ["bob", "ann"])
})

test("clashes: empty or reversed range finds nothing", () => {
  const all = [a("ann", "2026-12-01", "2026-12-02")]
  assert.deepEqual(clashes(all, new Set(["ann"]), "me", "", "2026-12-02"), [])
  assert.deepEqual(clashes(all, new Set(["ann"]), "me", "2026-12-03", "2026-12-01"), [])
})

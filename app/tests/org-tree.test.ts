// Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { childrenOf, reportsOf } from "../src/lib/org-tree.ts"

// me → a, b; a → a1 → a2; plus a loop x ↔ y that must not hang.
const kids = childrenOf([
  { pn: "a", to: "me" }, { pn: "b", to: "me" }, { pn: "a1", to: "a" }, { pn: "a2", to: "a1" },
  { pn: "x", to: "y" }, { pn: "y", to: "x" },
])
const ids = (rows: { p: { pn: string }; lvl: number }[]) => rows.map(r => `${r.p.pn}:${r.lvl}`)

test("reportsOf walks direct and indirect reports depth-first with levels", () => {
  assert.deepEqual(ids(reportsOf(kids, "me")), ["a:1", "a1:2", "a2:3", "b:1"])
})

test("reportsOf stops below collapsed managers", () => {
  assert.deepEqual(ids(reportsOf(kids, "me", new Set())), ["a:1", "b:1"])
  assert.deepEqual(ids(reportsOf(kids, "me", new Set(["a"]))), ["a:1", "a1:2", "b:1"])
})

test("reportsOf survives a reporting loop", () => {
  assert.deepEqual(ids(reportsOf(kids, "x")), ["y:1"])
})

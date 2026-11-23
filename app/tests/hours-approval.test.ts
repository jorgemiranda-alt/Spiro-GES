// Run: node --test tests/
import { test } from "node:test"
import assert from "node:assert/strict"
import { autoDue } from "../src/lib/hours-rule.ts"

test("hourly project hours auto-approve 3 business days after submit, skipping weekends (DEC-070)", () => {
  const day = (iso: string) => new Date(autoDue(new Date(iso))).getDay()
  assert.equal(day("2026-11-23T10:00:00"), 4) // Mon → Thu
  assert.equal(day("2026-11-26T10:00:00"), 2) // Thu → Tue
  assert.equal(day("2026-11-28T10:00:00"), 3) // Sat → Wed
})

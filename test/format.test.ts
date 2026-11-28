import assert from "node:assert/strict";
import { test } from "node:test";
import { monthEnd, nextMonthEnd, REQUEST_STATUS } from "../src/lib/format.ts";

test("月末はJSTで数える", () => {
  // 2026-11-30 15:30 UTC は JST では 12/1
  const base = new Date("2026-11-30T15:30:00Z");
  assert.equal(monthEnd(base), "2026-12-31");
  assert.equal(nextMonthEnd(base), "2027-01-31");
});

test("すべての状態に名前がある", () => {
  for (const s of ["draft", "sent", "viewed", "editing", "submitted", "needs_revision", "approved", "scheduled_for_payment", "paid", "canceled"]) {
    assert.ok(REQUEST_STATUS[s as keyof typeof REQUEST_STATUS].label);
  }
});

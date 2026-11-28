import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import { verifyTooonWebhook } from "../src/lib/webhook.ts";

const secret = "whsec_test";
const rawBody = JSON.stringify({ type: "partner_invoice_request.paid" });
const sign = (ts: string, body = rawBody) =>
  "v1=" + createHmac("sha256", secret).update(`${ts}.${body}`).digest("hex");
const nowTs = () => String(Math.floor(Date.now() / 1000));

test("正しい署名を受け取る", () => {
  const ts = nowTs();
  assert.equal(verifyTooonWebhook({ secret, signature: sign(ts), timestamp: ts, rawBody }), true);
});

test("中身が違えば受け取らない", () => {
  const ts = nowTs();
  assert.equal(verifyTooonWebhook({ secret, signature: sign(ts), timestamp: ts, rawBody: rawBody + " " }), false);
});

test("5分より古い時刻は受け取らない", () => {
  const ts = String(Math.floor(Date.now() / 1000) - 301);
  assert.equal(verifyTooonWebhook({ secret, signature: sign(ts), timestamp: ts, rawBody }), false);
});

test("鍵がなければ受け取らない", () => {
  const ts = nowTs();
  assert.equal(verifyTooonWebhook({ secret: undefined, signature: sign(ts), timestamp: ts, rawBody }), false);
});

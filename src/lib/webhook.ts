import { createHmac, timingSafeEqual } from "node:crypto";

// Tooon-Webhook-Signature: v1=<hex> を HMAC-SHA256(鍵, "<Tooon-Webhook-Timestamp>.<本文そのまま>") と比べる。
// 時刻が5分以上ずれていたら受け取らない。
export function verifyTooonWebhook(input: {
  secret: string | undefined;
  signature: string | null;
  timestamp: string | null;
  rawBody: string;
  now?: number;
}) {
  const { secret, signature, timestamp, rawBody, now = Date.now() } = input;
  if (!secret || !signature || !timestamp) return false;
  if (Math.abs(now / 1000 - Number(timestamp)) > 300) return false;
  const expected = Buffer.from(
    "v1=" + createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex"),
  );
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export type TooonWebhookEvent = {
  id: string;
  type: string;
  occurredAt: string;
  actor?: { kind: string; name?: string | null };
  channel?: string;
  subject?: { type: string; id: string };
  summary?: string;
  reason?: string | null;
};

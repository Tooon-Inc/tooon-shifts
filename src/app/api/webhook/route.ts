import { revalidatePath } from "next/cache";
import { verifyTooonWebhook, type TooonWebhookEvent } from "@/lib/webhook";

// Tooon の画面で承認・支払いが進んだら、ここに届く。
// 登録: POST /v1/webhook-endpoints（管理者のキー、webhooks:write）
//   { "url": "https://<このアプリ>/api/webhook", "eventTypes": ["partner_invoice_request"] }
export async function POST(req: Request) {
  const rawBody = await req.text();
  const ok = verifyTooonWebhook({
    secret: process.env.TOOON_WEBHOOK_SECRET,
    signature: req.headers.get("tooon-webhook-signature"),
    timestamp: req.headers.get("tooon-webhook-timestamp"),
    rawBody,
  });
  if (!ok) return new Response("invalid signature", { status: 401 });

  const event = JSON.parse(rawBody) as TooonWebhookEvent;
  // 届く中身に前後の値は入らない。画面は次に開いたときに最新を読む
  if (event.type.startsWith("partner_invoice_request.")) {
    revalidatePath("/requests");
    if (event.subject?.id) revalidatePath(`/requests/${event.subject.id}`);
    // ここでスタッフに「お振込みしました」などを知らせる（自社の通知）
    console.log(`[tooon] ${event.type} ${event.subject?.id ?? ""} ${event.reason ?? ""}`);
  }
  return new Response(null, { status: 204 });
}

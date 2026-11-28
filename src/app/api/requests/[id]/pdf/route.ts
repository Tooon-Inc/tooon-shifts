import { tooon } from "@/lib/tooon";

// スタッフに見せる請求書のPDF（Tooonの画面と同じ書面）。キーはサーバーの中だけで使う
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const pdf = await tooon().getInvoiceRequestPdf(id);
  if (!pdf) return new Response("見本データではPDFはありません", { status: 404 });
  return new Response(pdf, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="invoice-request-${id}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}

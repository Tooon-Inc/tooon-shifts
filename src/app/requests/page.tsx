import { Badge, Body, DataTable, Money, Section, TopBar } from "@tooon-inc/ui";
import Link from "next/link";
import { day, REQUEST_STATUS } from "@/lib/format";
import { tooon } from "@/lib/tooon";

export const dynamic = "force-dynamic";

export default async function RequestsPage() {
  const client = tooon();
  const [requests, partners] = await Promise.all([client.listInvoiceRequests(), client.listPartners()]);
  const partnerName = new Map(partners.map((p) => [p.id, p.name]));
  const orderTitle = new Map(partners.flatMap((p) => p.partnerOrders.map((o) => [o.id, o.title] as const)));
  const open = requests.filter((r) => !["paid", "canceled"].includes(r.status));
  const done = requests.filter((r) => ["paid", "canceled"].includes(r.status));

  const table = (rows: typeof requests) => (
    <DataTable
      rows={rows}
      rowKey={(r) => r.id}
      rowHref={(r) => `/requests/${r.id}`}
      as={Link}
      empty="ありません"
      columns={[
        { key: "partner", label: "スタッフ", name: true, render: (r) => partnerName.get(r.partnerId) ?? "スタッフ" },
        { key: "order", wide: true, label: "月", render: (r) => orderTitle.get(r.partnerOrderId) },
        { key: "status", label: "状態", render: (r) => <Badge tone={REQUEST_STATUS[r.status].tone}>{REQUEST_STATUS[r.status].label}</Badge> },
        { key: "date", wide: true, label: "請求日", render: (r) => day(r.billingDate) },
        { key: "deadline", wide: true, label: "支払い期限", render: (r) => day(r.paymentDeadline) },
        { key: "amount", label: "請求額", align: "right", render: (r) => <Money amount={r.requestedAmount} /> },
      ]}
    />
  );

  return (
    <>
      <TopBar crumbs={[{ label: "請求" }]} as={Link} />
      <Body width="full">
        <Section title="進行中" meta={`${open.length}件`}>
          {table(open)}
        </Section>
        <Section title="終わったもの" meta={`${done.length}件`}>
          {table(done)}
        </Section>
      </Body>
    </>
  );
}

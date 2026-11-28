import { Badge, Body, Button, ButtonLink, DataTable, Field, Input, Money, Notice, Props, Section, Steps, TopBar } from "@tooon-inc/ui";
import Link from "next/link";
import { demoStep, submitRequest } from "@/app/actions";
import { ErrorNotice } from "@/components/error-notice";
import { day, REQUEST_STATUS, yen } from "@/lib/format";
import { tooon } from "@/lib/tooon";
import type { InvoiceRequestStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

const STEPS = ["確認", "提出", "承認", "支払い予定", "支払い済み"];
const STEP_OF: Record<InvoiceRequestStatus, number> = {
  draft: 0,
  sent: 0,
  viewed: 0,
  editing: 0,
  needs_revision: 0,
  submitted: 2,
  approved: 3,
  scheduled_for_payment: 4,
  paid: 5,
  canceled: 0,
};
const CAN_SUBMIT: InvoiceRequestStatus[] = ["sent", "viewed", "editing", "needs_revision"];

export default async function RequestPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await props.params;
  const { error } = await props.searchParams;
  const client = tooon();
  const request = await client.getInvoiceRequest(id);
  const [partner, order] = await Promise.all([
    client.getPartner(request.partnerId),
    client.getPartnerOrder(request.partnerOrderId),
  ]);
  const status = REQUEST_STATUS[request.status];
  const demo = client.mode === "demo";

  return (
    <>
      <TopBar
        crumbs={[{ label: "請求", href: "/requests" }, { label: `${partner.name} · ${order.title}` }]}
        as={Link}
        tools={
          demo ? null : (
            <ButtonLink href={`/api/requests/${request.id}/pdf`} variant="ghost">
              請求書PDF
            </ButtonLink>
          )
        }
      />
      <Body>
        <ErrorNotice error={error} />
        {request.status === "needs_revision" && request.revisionReason ? (
          <Notice tone="red">差し戻し: {request.revisionReason}</Notice>
        ) : null}

        <Section title={order.title} tools={<Badge tone={status.tone}>{status.label}</Badge>}>
          <Money amount={request.requestedAmount} size="total" />
          <div style={{ marginTop: 12 }}>
            {request.status === "canceled" ? null : <Steps steps={STEPS} now={STEP_OF[request.status]} />}
          </div>
        </Section>

        <Section title="明細">
          <DataTable
            rows={request.lines.map((line, i) => ({ ...line, i }))}
            rowKey={(l) => String(l.i)}
            columns={[
              { key: "name", label: "品目", name: true, render: (l) => (l.isWithholdingTax ? `${l.name}（源泉）` : l.name) },
              { key: "qty", label: "数量", align: "right", render: (l) => `${l.quantity}${l.unit ?? ""}` },
              { key: "price", label: "単価", align: "right", render: (l) => yen(l.unitPrice) },
              { key: "tax", label: "税率", align: "right", render: (l) => `${l.taxRate}%` },
              { key: "sum", label: "小計（税抜）", align: "right", render: (l) => yen(Math.round(l.quantity * l.unitPrice)) },
            ]}
          />
        </Section>

        <Section title="宛先と期限">
          <Props
            items={[
              ["スタッフ", partner.name],
              ["振込先", partner.bankAccount],
              ["請求日", day(request.billingDate)],
              ["支払い期限", day(request.paymentDeadline)],
              ["提出", request.submittedAt ? day(request.submittedAt) : null],
              ["承認", request.approvedAt ? day(request.approvedAt) : null],
              ["支払い", request.paidAt ? day(request.paidAt) : null],
            ]}
          />
        </Section>

        {CAN_SUBMIT.includes(request.status) ? (
          <Section title="この内容で提出">
            <form action={submitRequest.bind(null, request.id)} className="t-form">
              <Field label="あなたの名前">
                <Input name="submittedBy" required defaultValue={partner.name} />
              </Field>
              <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <input type="checkbox" name="agree" required /> 稼働時間と金額を確かめました
              </label>
              <div>
                <Button variant="primary" type="submit">
                  提出する
                </Button>
              </div>
            </form>
          </Section>
        ) : null}

        {demo && ["submitted", "approved", "scheduled_for_payment"].includes(request.status) ? (
          <Section title="見本だけの操作">
            <form action={demoStep.bind(null, request.id)}>
              <Button type="submit">Tooonの画面での承認・支払いを1つ進める</Button>
            </form>
          </Section>
        ) : null}
      </Body>
    </>
  );
}

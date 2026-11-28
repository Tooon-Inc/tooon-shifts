import { Badge, Body, Button, ButtonLink, DataTable, Field, Input, Money, Props, Section, TopBar } from "@tooon-inc/ui";
import Link from "next/link";
import { closeMonth } from "@/app/actions";
import { ErrorNotice } from "@/components/error-notice";
import { REQUEST_STATUS, day } from "@/lib/format";
import { dayLabel, monthLabel, shiftMonth, validMonth } from "@/lib/month";
import { hoursBySite } from "@/lib/shift-table";
import { tooon } from "@/lib/tooon";

export const dynamic = "force-dynamic";

const DEFAULT_RATE = Number(process.env.DEFAULT_HOURLY_RATE || 1500);

export default async function StaffDetailPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; month?: string }>;
}) {
  const { id } = await props.params;
  const { error, month: rawMonth } = await props.searchParams;
  const month = validMonth(rawMonth);
  const client = tooon();
  const [staff, table, requests] = await Promise.all([
    client.getPartner(id),
    client.findShiftTable(),
    client.listInvoiceRequests(),
  ]);
  const shifts = (table ? await client.listShifts(table) : []).filter((s) => s.staffId === id && s.date.startsWith(month));
  const sites = hoursBySite(shifts);
  const hours = sites.reduce((sum, s) => sum + s.hours, 0);
  const mine = requests.filter((r) => r.partnerId === id);

  return (
    <>
      <TopBar
        crumbs={[{ label: "スタッフ", href: "/staff" }, { label: staff.name }]}
        as={Link}
        tools={
          <>
            <ButtonLink href={`/staff/${id}?month=${shiftMonth(month, -1)}`} as={Link} variant="ghost">
              ‹
            </ButtonLink>
            <span>{monthLabel(month)}</span>
            <ButtonLink href={`/staff/${id}?month=${shiftMonth(month, 1)}`} as={Link} variant="ghost">
              ›
            </ButtonLink>
          </>
        }
      />
      <Body>
        <ErrorNotice error={error} />
        <Section title="連絡先と振込先">
          <Props
            items={[
              ["メール", staff.email],
              ["振込先", staff.bankAccount],
              ["自社のID", staff.externalRef],
            ]}
          />
        </Section>

        <Section title={`${monthLabel(month)}のシフト`} meta={`出勤 ${hours}時間`}>
          <DataTable
            rows={shifts}
            rowKey={(s) => s.id}
            empty="この月のシフトはありません"
            columns={[
              { key: "date", label: "日付", render: (s) => dayLabel(s.date) },
              { key: "time", label: "時間帯", wide: true, render: (s) => s.time },
              { key: "site", label: "現場", render: (s) => s.site },
              { key: "hours", label: "時間", align: "right", render: (s) => `${s.hours}h` },
              { key: "worked", label: "出勤", align: "right", render: (s) => (s.worked ? <Badge tone="green">出勤済み</Badge> : <Badge>予定</Badge>) },
            ]}
          />
        </Section>

        {sites.length ? (
          <Section title="締める">
            <form action={closeMonth.bind(null, id, month)} className="t-form">
              <DataTable
                rows={sites}
                rowKey={(s) => s.site}
                columns={[
                  { key: "site", label: "現場", name: true, render: (s) => s.site },
                  { key: "hours", label: "時間", align: "right", render: (s) => `${s.hours}時間` },
                  { key: "sum", label: "時給で", align: "right", render: (s) => <Money amount={Math.round(s.hours * DEFAULT_RATE)} /> },
                ]}
              />
              <div className="t-row">
                <Field label="時給（税抜）">
                  <Input name="rate" inputMode="numeric" defaultValue={DEFAULT_RATE} required />
                </Field>
                <Field label="支払い期限">
                  <Input name="paymentDeadline" type="date" />
                </Field>
              </div>
              <Field label="理由">
                <Input name="reason" placeholder="打刻漏れ（2.5時間）を直して締め直し" />
              </Field>
              <div>
                <Button variant="primary" type="submit">
                  締めてスタッフに確認してもらう
                </Button>
              </div>
            </form>
          </Section>
        ) : null}

        <Section title="請求" meta={`${mine.length}件`}>
          <DataTable
            rows={mine}
            rowKey={(r) => r.id}
            rowHref={(r) => `/requests/${r.id}`}
            as={Link}
            empty="まだ請求がありません"
            columns={[
              { key: "date", label: "請求日", name: true, render: (r) => day(r.billingDate) ?? "請求" },
              { key: "status", label: "状態", render: (r) => <Badge tone={REQUEST_STATUS[r.status].tone}>{REQUEST_STATUS[r.status].label}</Badge> },
              { key: "amount", label: "請求額", align: "right", render: (r) => <Money amount={r.requestedAmount} /> },
            ]}
          />
        </Section>
      </Body>
    </>
  );
}

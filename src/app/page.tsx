import { Badge, Body, Button, ButtonLink, DataTable, Field, Input, Section, Select, TopBar } from "@tooon-inc/ui";
import Link from "next/link";
import { addShift, createShiftTable, markWorked } from "@/app/actions";
import { ErrorNotice } from "@/components/error-notice";
import { dayLabel, monthLabel, shiftMonth, validMonth } from "@/lib/month";
import { tooon } from "@/lib/tooon";

export const dynamic = "force-dynamic";

export default async function ShiftsPage({ searchParams }: { searchParams: Promise<{ error?: string; month?: string }> }) {
  const { error, month: rawMonth } = await searchParams;
  const month = validMonth(rawMonth);
  const client = tooon();
  const table = await client.findShiftTable();

  if (!table) {
    return (
      <>
        <TopBar crumbs={[{ label: "シフト" }]} as={Link} />
        <Body>
          <ErrorNotice error={error} />
          <Section title="シフト表">
            <form action={createShiftTable}>
              <Button variant="primary" type="submit">
                Tooon にシフト表をつくる
              </Button>
            </form>
          </Section>
        </Body>
      </>
    );
  }

  const [shifts, staff] = await Promise.all([client.listShifts(table), client.listPartners()]);
  const inMonth = shifts.filter((s) => s.date.startsWith(month));
  const worked = inMonth.filter((s) => s.worked);
  const total = worked.reduce((sum, s) => sum + s.hours, 0);

  return (
    <>
      <TopBar
        crumbs={[{ label: "シフト" }]}
        as={Link}
        tools={
          <>
            <ButtonLink href={`/?month=${shiftMonth(month, -1)}`} as={Link} variant="ghost">
              ‹
            </ButtonLink>
            <span>{monthLabel(month)}</span>
            <ButtonLink href={`/?month=${shiftMonth(month, 1)}`} as={Link} variant="ghost">
              ›
            </ButtonLink>
          </>
        }
      />
      <Body width="full">
        <ErrorNotice error={error} />
        <Section title={monthLabel(month)} meta={`${inMonth.length}件 · 出勤 ${worked.length}件 · ${total}時間`}>
          <DataTable
            rows={inMonth}
            rowKey={(s) => s.id}
            empty="この月のシフトはまだありません"
            columns={[
              { key: "date", label: "日付", render: (s) => dayLabel(s.date) },
              { key: "staff", label: "スタッフ", name: true, render: (s) => <Link href={`/staff/${s.staffId}?month=${month}`}>{s.staffName}</Link> },
              { key: "time", label: "時間帯", wide: true, render: (s) => s.time },
              { key: "site", label: "現場", wide: true, render: (s) => s.site },
              { key: "hours", label: "時間", align: "right", render: (s) => `${s.hours}h` },
              {
                key: "worked",
                label: "出勤",
                align: "right",
                render: (s) =>
                  s.worked ? (
                    <Badge tone="green">出勤済み</Badge>
                  ) : (
                    <form action={markWorked.bind(null, s.id, month)} style={{ display: "inline-flex", gap: 6, justifyContent: "flex-end" }}>
                      <input className="t-input" name="hours" defaultValue={s.hours} inputMode="decimal" aria-label="働いた時間" style={{ width: 64, height: 28 }} />
                      <Button type="submit">出勤</Button>
                    </form>
                  ),
              },
            ]}
          />
        </Section>

        <Section title="シフトを入れる">
          <form action={addShift} className="t-form" style={{ maxWidth: 820 }}>
            <input type="hidden" name="month" value={month} />
            <div className="t-row">
              <Field label="スタッフ">
                <Select name="staffId" required defaultValue="">
                  <option value="" disabled>
                    選ぶ
                  </option>
                  {staff.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="日付">
                <Input name="date" type="date" required defaultValue={`${month}-01`} />
              </Field>
              <Field label="時間帯">
                <Input name="time" placeholder="10:00-18:00" />
              </Field>
              <Field label="時間">
                <Input name="hours" inputMode="decimal" required placeholder="7" />
              </Field>
              <Field label="現場">
                <Input name="site" placeholder="幕張 展示会" />
              </Field>
            </div>
            <div>
              <Button variant="primary" type="submit">
                入れる
              </Button>
            </div>
          </form>
        </Section>
      </Body>
    </>
  );
}

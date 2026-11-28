import { Body, Button, DataTable, Field, Input, Section, TopBar } from "@tooon-inc/ui";
import Link from "next/link";
import { createStaff } from "@/app/actions";
import { ErrorNotice } from "@/components/error-notice";
import { monthLabel, thisMonth } from "@/lib/month";
import { tooon } from "@/lib/tooon";

export const dynamic = "force-dynamic";

export default async function StaffPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const month = thisMonth();
  const client = tooon();
  const [staff, table] = await Promise.all([client.listPartners(), client.findShiftTable()]);
  const shifts = table ? await client.listShifts(table) : [];
  const hoursOf = (id: string) =>
    shifts.filter((s) => s.staffId === id && s.worked && s.date.startsWith(month)).reduce((sum, s) => sum + s.hours, 0);

  return (
    <>
      <TopBar crumbs={[{ label: "スタッフ" }]} as={Link} />
      <Body>
        <ErrorNotice error={error} />
        <Section title="すべて" meta={`${staff.length}人`}>
          <DataTable
            rows={staff}
            rowKey={(p) => p.id}
            rowHref={(p) => `/staff/${p.id}?month=${month}`}
            as={Link}
            empty="まだスタッフがいません"
            columns={[
              { key: "name", label: "名前", name: true, render: (p) => p.name },
              { key: "email", label: "メール", wide: true, render: (p) => p.email },
              { key: "hours", label: `${monthLabel(month)}の出勤`, align: "right", render: (p) => (hoursOf(p.id) ? `${hoursOf(p.id)}時間` : null) },
            ]}
          />
        </Section>
        <Section title="スタッフを追加">
          <form action={createStaff} className="t-form">
            <div className="t-row">
              <Field label="名前">
                <Input name="name" required placeholder="田中 ゆい" />
              </Field>
              <Field label="メール">
                <Input name="email" type="email" />
              </Field>
            </div>
            <div className="t-row">
              <Field label="自社のスタッフID">
                <Input name="externalRef" placeholder="shift-staff-031" />
              </Field>
              <Field label="振込先">
                <Input name="bankAccount" />
              </Field>
            </div>
            <div>
              <Button variant="primary" type="submit">
                追加する
              </Button>
            </div>
          </form>
        </Section>
      </Body>
    </>
  );
}

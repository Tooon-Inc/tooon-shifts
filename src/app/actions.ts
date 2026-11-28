"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { demoAdvance } from "@/lib/demo";
import { tooon, TooonApiError } from "@/lib/tooon";

const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" && value.trim() ? value.trim() : null;
};
const num = (form: FormData, name: string) => {
  const value = text(form, name);
  return value === null ? null : Number(value.replace(/[,，円]/g, ""));
};

const fail = (back: string, error: unknown): never => {
  const message =
    error instanceof TooonApiError || error instanceof Error ? error.message : "うまくいきませんでした";
  redirect(`${back}?error=${encodeURIComponent(message)}`);
};

// スタッフを登録する。externalRef に自社のスタッフIDを入れると、何度送っても1件のまま
export async function createStaff(form: FormData) {
  const name = text(form, "name");
  if (!name) fail("/staff", new Error("名前を入れてください"));
  try {
    await tooon().createPartner({
      name: name!,
      externalRef: text(form, "externalRef") ?? undefined,
      email: text(form, "email"),
      bankAccount: text(form, "bankAccount"),
    });
  } catch (error) {
    fail("/staff", error);
  }
  revalidatePath("/staff");
  redirect("/staff");
}

export async function createShiftTable() {
  try {
    const client = tooon();
    if (!(await client.findShiftTable())) await client.createShiftTable();
  } catch (error) {
    fail("/", error);
  }
  revalidatePath("/");
  redirect("/");
}

const shiftTable = async () => {
  const table = await tooon().findShiftTable();
  if (!table) throw new Error("シフト表がまだありません");
  return table;
};

// シフトを入れる。Tooon の表に1行足す（Tooon の画面でも見られる）
export async function addShift(form: FormData) {
  const back = `/?month=${text(form, "month") ?? ""}`;
  const staffId = text(form, "staffId");
  const date = text(form, "date");
  const hours = num(form, "hours");
  if (!staffId || !date || !hours) fail(back, new Error("スタッフ・日付・時間を入れてください"));
  try {
    const client = tooon();
    const staff = await client.getPartner(staffId!);
    await client.addShifts(
      await shiftTable(),
      [{ staffId: staff.id, staffName: staff.name, date: date!, time: text(form, "time"), hours: hours!, site: text(form, "site") }],
      text(form, "reason") ?? "本人の希望を確認してシフトに入れた",
    );
  } catch (error) {
    fail(back, error);
  }
  revalidatePath("/");
  redirect(back);
}

// 出勤を確かめる。打刻の受付は自社の仕組みで行い、ここでは確かめた時間を残す
export async function markWorked(rowId: string, month: string, form: FormData) {
  const back = `/?month=${month}`;
  const hours = num(form, "hours");
  if (!hours || hours <= 0) fail(back, new Error("時間を入れてください"));
  try {
    await tooon().markWorked(await shiftTable(), rowId, hours!, text(form, "reason") ?? "出勤を確認した");
  } catch (error) {
    fail(back, error);
  }
  revalidatePath("/");
  redirect(back);
}

// 月末に「時間 × 時給」で締めて、スタッフに確認してもらう（Tooonからメールは送らない）
export async function closeMonth(staffId: string, month: string, form: FormData) {
  const back = `/staff/${staffId}?month=${month}`;
  const rate = num(form, "rate");
  if (!rate || rate <= 0) fail(back, new Error("時給を入れてください"));
  let id = "";
  try {
    const client = tooon();
    const { hoursBySite } = await import("@/lib/shift-table");
    const shifts = (await client.listShifts(await shiftTable())).filter(
      (s) => s.staffId === staffId && s.date.startsWith(month),
    );
    const sites = hoursBySite(shifts);
    if (sites.length === 0) throw new Error("この月に出勤したシフトがありません");
    const staff = await client.getPartner(staffId);
    const amount = Math.round(sites.reduce((sum, s) => sum + s.hours * rate!, 0));
    const lastDay = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).toISOString().slice(0, 10);
    // 時給を業務委託契約として残す（同じスタッフ・同じ月なら1件）
    const order = await client.createPartnerOrder(
      {
        externalRef: `${staff.externalRef ?? staff.id}-${month}`,
        partnerId: staff.id,
        title: `シフト ${month}`,
        amount,
        contractTerms: `時給 ${rate!.toLocaleString("ja-JP")}円`,
        startDate: `${month}-01`,
        endDate: lastDay,
        status: "active",
      },
      `${month}のシフトを締める`,
    );
    const request = await client.createInvoiceRequest(
      {
        externalRef: `${staff.externalRef ?? staff.id}-${month}`,
        partnerOrderId: order.id,
        billingDate: lastDay,
        paymentDeadline: text(form, "paymentDeadline"),
        lines: sites.map((s) => ({ name: s.site, quantity: s.hours, unit: "時間", unitPrice: Math.round(rate!), taxRate: 10 })),
      },
      text(form, "reason") ?? `${month}の出勤（${shifts.filter((s) => s.worked).length}日）を時給で締めた`,
    );
    await client.sendInvoiceRequest(request.id);
    id = request.id;
  } catch (error) {
    fail(back, error);
  }
  revalidatePath("/requests");
  redirect(`/requests/${id}`);
}

// スタッフ本人が中身を確かめて「この内容で提出」を押したとき。提出すると Tooon に支払予定ができる
export async function submitRequest(requestId: string, form: FormData) {
  const back = `/requests/${requestId}`;
  const name = text(form, "submittedBy");
  if (!name || form.get("agree") !== "on") fail(back, new Error("名前を入れて、内容を確かめたことにチェックしてください"));
  try {
    await tooon().submitInvoiceRequest(requestId, name!, "スタッフ本人が稼働時間と金額を確認して提出");
  } catch (error) {
    fail(back, error);
  }
  revalidatePath(back);
  redirect(back);
}

// 見本だけ: 本物では Tooon の画面で行う承認・支払いを、ここで1つ進める
export async function demoStep(requestId: string) {
  if (process.env.TOOON_DEMO !== "1") return;
  demoAdvance(requestId);
  revalidatePath(`/requests/${requestId}`);
}

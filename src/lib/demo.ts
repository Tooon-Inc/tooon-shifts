import type { TooonClient } from "./tooon";
import type { InvoiceRequest, Partner, PartnerOrder, Shift } from "./types";

// 見本データで動かすとき（TOOON_DEMO=1）の、アプリの中だけの小さな置き場。
// Tooon には何も送りません。サーバーを止めると消えます。
// 承認と支払いは本物ではTooonの画面で行うので、見本では「進める」ボタンで代わりに進めます。

type Store = {
  partners: Map<string, Omit<Partner, "partnerOrders">>;
  orders: Map<string, PartnerOrder>;
  requests: Map<string, InvoiceRequest>;
  shifts: Shift[] | null;
  seq: number;
};

const g = globalThis as unknown as { __tooonDemo?: Store };

const now = () => new Date().toISOString();

function seed(): Store {
  const store: Store = { partners: new Map(), orders: new Map(), requests: new Map(), shifts: null, seq: 0 };
  const yui = addPartner(store, {
    externalRef: "shift-staff-031",
    name: "田中 ゆい",
    email: "yui@example.com",
    bankAccount: "サンプル銀行 本店 普通 0000000",
  });
  const ren = addPartner(store, {
    externalRef: "shift-staff-044",
    name: "高橋 れん",
    email: "ren@example.com",
  });
  // 今月の見本のシフト
  const jst = new Date(Date.now() + 9 * 3600_000);
  const ym = jst.toISOString().slice(0, 7);
  const today = jst.getUTCDate();
  const pick = (d: number) => `${ym}-${String(Math.max(1, Math.min(d, 28))).padStart(2, "0")}`;
  store.shifts = [
    { staff: yui, d: today - 6, time: "10:00-18:00", hours: 7, site: "幕張 展示会", worked: true },
    { staff: yui, d: today - 5, time: "10:00-18:00", hours: 7.5, site: "幕張 展示会", worked: true },
    { staff: ren, d: today - 5, time: "12:00-20:00", hours: 7, site: "渋谷 ポップアップ", worked: true },
    { staff: yui, d: today - 2, time: "11:00-17:00", hours: 5.5, site: "渋谷 ポップアップ", worked: true },
    { staff: ren, d: today - 1, time: "12:00-20:00", hours: 7, site: "渋谷 ポップアップ", worked: false },
    { staff: yui, d: today + 1, time: "10:00-18:00", hours: 7, site: "幕張 展示会", worked: false },
    { staff: ren, d: today + 2, time: "10:00-18:00", hours: 7, site: "幕張 展示会", worked: false },
  ].map((x) => ({
    id: id(store, "shift"),
    staffId: x.staff.id,
    staffName: x.staff.name,
    date: pick(x.d),
    time: x.time,
    hours: x.hours,
    site: x.site,
    worked: x.worked,
  }));
  return store;
}

const id = (store: Store, prefix: string) => `${prefix}_demo_${(store.seq += 1)}`;

function addPartner(store: Store, input: Parameters<TooonClient["createPartner"]>[0]) {
  const existing = [...store.partners.values()].find(
    (p) => input.externalRef && p.externalRef === input.externalRef,
  );
  if (existing) return existing;
  const partner = {
    id: id(store, "partner"),
    externalRef: input.externalRef ?? null,
    name: input.name,
    companyName: input.companyName ?? null,
    email: input.email ?? null,
    bankAccount: input.bankAccount ?? null,
    status: "active",
    createdAt: now(),
    updatedAt: now(),
  };
  store.partners.set(partner.id, partner);
  return partner;
}

function addOrder(store: Store, input: Parameters<TooonClient["createPartnerOrder"]>[0]) {
  const order: PartnerOrder = {
    id: id(store, "order"),
    externalRef: input.externalRef ?? null,
    partnerId: input.partnerId,
    title: input.title,
    status: input.status ?? "draft",
    amount: input.amount,
    currency: "JPY",
    isIncludingTax: false,
    role: input.role ?? null,
    scope: input.scope ?? null,
    contractTerms: input.contractTerms ?? null,
    startDate: input.startDate ?? null,
    endDate: input.endDate ?? null,
  };
  store.orders.set(order.id, order);
  return order;
}

// 見本の計算。本物では、税・源泉徴収・端数は Tooon が計算します
const roughAmount = (lines: { quantity: number; unitPrice: number; taxRate: number }[]) =>
  lines.reduce((sum, l) => sum + Math.floor(l.quantity * l.unitPrice * (1 + l.taxRate / 100)), 0);

function addRequest(store: Store, input: Parameters<TooonClient["createInvoiceRequest"]>[0]) {
  const order = store.orders.get(input.partnerOrderId);
  if (!order) throw new Error("業務委託契約が見つかりません");
  const existing = [...store.requests.values()].find(
    (r) => input.externalRef && r.externalRef === input.externalRef && r.status !== "canceled",
  );
  if (existing && !["draft", "needs_revision"].includes(existing.status)) {
    throw new Error("送付済みの依頼は置き換えられません");
  }
  const request: InvoiceRequest = {
    id: existing?.id ?? id(store, "request"),
    status: "draft",
    externalRef: input.externalRef ?? null,
    partnerId: order.partnerId,
    partnerOrderId: order.id,
    requestedAmount: roughAmount(input.lines),
    currency: "JPY",
    billingDate: input.billingDate ?? null,
    paymentDeadline: input.paymentDeadline ?? null,
    revisionReason: null,
    lines: input.lines.map((l) => ({
      name: l.name,
      quantity: l.quantity,
      unit: l.unit ?? null,
      unitPrice: l.unitPrice,
      taxRate: l.taxRate,
      isWithholdingTax: l.isWithholdingTax ?? false,
    })),
    sentAt: null,
    submittedAt: null,
    approvedAt: null,
    paidAt: null,
    canceledAt: null,
    createdAt: existing?.createdAt ?? now(),
    updatedAt: now(),
  };
  store.requests.set(request.id, request);
  return request;
}

const store = () => (g.__tooonDemo ??= seed());

const must = <T>(value: T | undefined, what: string): T => {
  if (!value) throw new Error(`${what}が見つかりません`);
  return value;
};

const withOrders = (s: Store, partner: Omit<Partner, "partnerOrders">): Partner => ({
  ...partner,
  partnerOrders: [...s.orders.values()].filter((o) => o.partnerId === partner.id).reverse(),
});

export const demoClient: TooonClient = {
  mode: "demo",
  async listPartners() {
    const s = store();
    return [...s.partners.values()].map((p) => withOrders(s, p));
  },
  async getPartner(partnerId) {
    const s = store();
    return withOrders(s, must(s.partners.get(partnerId), "スタッフ"));
  },
  async createPartner(input) {
    const s = store();
    return withOrders(s, addPartner(s, input));
  },
  async getPartnerOrder(orderId) {
    return must(store().orders.get(orderId), "業務委託契約");
  },
  async createPartnerOrder(input) {
    return addOrder(store(), input);
  },
  async listInvoiceRequests() {
    return [...store().requests.values()].reverse();
  },
  async getInvoiceRequest(requestId) {
    return must(store().requests.get(requestId), "請求書作成依頼");
  },
  async createInvoiceRequest(input) {
    return addRequest(store(), input);
  },
  async sendInvoiceRequest(requestId) {
    const r = must(store().requests.get(requestId), "請求書作成依頼");
    r.status = "sent";
    r.sentAt = now();
    return r;
  },
  async submitInvoiceRequest(requestId) {
    const r = must(store().requests.get(requestId), "請求書作成依頼");
    if (!["sent", "viewed", "editing", "needs_revision"].includes(r.status)) {
      throw new Error("この依頼は提出できる状態ではありません");
    }
    r.status = "submitted";
    r.submittedAt = now();
    return r;
  },
  async getInvoiceRequestPdf() {
    return null;
  },
  async findShiftTable() {
    return { databaseId: "db_demo", pageId: "page_demo" };
  },
  async createShiftTable() {
    return { databaseId: "db_demo", pageId: "page_demo" };
  },
  async listShifts() {
    return [...(store().shifts ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  },
  async addShifts(_table, shifts) {
    const s = store();
    for (const x of shifts) {
      s.shifts!.push({ id: id(s, "shift"), worked: false, time: x.time ?? null, site: x.site ?? null, ...x });
    }
  },
  async markWorked(_table, rowId, hours) {
    const shift = must(store().shifts?.find((x) => x.id === rowId), "シフト");
    shift.worked = true;
    shift.hours = hours;
  },
};

// 見本だけ: Tooonの画面で行う承認・支払いの代わりに、状態を1つ進める
export function demoAdvance(requestId: string) {
  const r = must(store().requests.get(requestId), "請求書作成依頼");
  const next: Partial<Record<InvoiceRequest["status"], InvoiceRequest["status"]>> = {
    submitted: "approved",
    approved: "scheduled_for_payment",
    scheduled_for_payment: "paid",
  };
  const to = next[r.status];
  if (!to) return r;
  r.status = to;
  if (to === "approved") r.approvedAt = now();
  if (to === "paid") r.paidAt = now();
  r.updatedAt = now();
  return r;
}

import type { InvoiceRequestStatus, PartnerOrderStatus } from "./types";

export const yen = (amount: number) =>
  new Intl.NumberFormat("ja-JP", { style: "currency", currency: "JPY" }).format(amount);

export const day = (value: string | null) => {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return new Intl.DateTimeFormat("ja-JP", { month: "numeric", day: "numeric", timeZone: "Asia/Tokyo" }).format(d);
};

export const REQUEST_STATUS: Record<InvoiceRequestStatus, { label: string; tone: Tone }> = {
  draft: { label: "下書き", tone: "muted" },
  sent: { label: "確認待ち", tone: "blue" },
  viewed: { label: "確認中", tone: "blue" },
  editing: { label: "修正中", tone: "blue" },
  submitted: { label: "提出済み", tone: "amber" },
  needs_revision: { label: "差し戻し", tone: "red" },
  approved: { label: "承認済み", tone: "green" },
  scheduled_for_payment: { label: "支払い予定", tone: "green" },
  paid: { label: "支払い済み", tone: "green" },
  canceled: { label: "取り消し", tone: "muted" },
};

export const ORDER_STATUS: Record<PartnerOrderStatus, { label: string; tone: Tone }> = {
  draft: { label: "下書き", tone: "muted" },
  active: { label: "進行中", tone: "blue" },
  completed: { label: "完了", tone: "green" },
  canceled: { label: "取り消し", tone: "muted" },
};

export type Tone = "muted" | "blue" | "amber" | "green" | "red";

// 今月（JST）の YYYY-MM-DD
export const monthEnd = (base = new Date()) => {
  const jst = new Date(base.getTime() + 9 * 3600_000);
  const end = new Date(Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth() + 1, 0));
  return end.toISOString().slice(0, 10);
};
export const nextMonthEnd = (base = new Date()) => {
  const jst = new Date(base.getTime() + 9 * 3600_000);
  const end = new Date(Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth() + 2, 0));
  return end.toISOString().slice(0, 10);
};

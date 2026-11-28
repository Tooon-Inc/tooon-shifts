import "server-only";

import { call, listAll } from "./api";
import { demoClient } from "./demo";
import { parseShiftRows, SHIFT_COLUMNS, SHIFT_TABLE_TITLE } from "./shift-table";
import type {
  InvoiceRequest,
  Partner,
  PartnerOrder,
  Shift,
  ShiftTable,
} from "./types";

// このアプリが Tooon にすること。呼び出しは ./api.ts（@tooon-inc/connect-sdk）を通ります。

export type NewPartner = {
  externalRef?: string;
  name: string;
  companyName?: string | null;
  email?: string | null;
  bankAccount?: string | null;
};

export type NewPartnerOrder = {
  externalRef?: string;
  partnerId: string;
  title: string;
  amount: number;
  role?: string | null;
  scope?: string | null;
  contractTerms?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  status?: "draft" | "active";
};

export type NewLine = {
  name: string;
  quantity: number;
  unit?: string | null;
  unitPrice: number;
  taxRate: number;
  isWithholdingTax?: boolean;
};

export type NewInvoiceRequest = {
  externalRef?: string;
  partnerOrderId: string;
  billingDate?: string | null;
  paymentDeadline?: string | null;
  buyerMessage?: string | null;
  lines: NewLine[];
};

export type NewShift = {
  staffId: string;
  staffName: string;
  date: string;
  time?: string | null;
  hours: number;
  site?: string | null;
};

export type TooonClient = {
  mode: "live" | "demo";
  listPartners(): Promise<Partner[]>;
  getPartner(id: string): Promise<Partner>;
  createPartner(input: NewPartner): Promise<Partner>;
  getPartnerOrder(id: string): Promise<PartnerOrder>;
  createPartnerOrder(input: NewPartnerOrder, reason?: string): Promise<PartnerOrder>;
  listInvoiceRequests(): Promise<InvoiceRequest[]>;
  getInvoiceRequest(id: string): Promise<InvoiceRequest>;
  createInvoiceRequest(input: NewInvoiceRequest, reason?: string): Promise<InvoiceRequest>;
  sendInvoiceRequest(id: string): Promise<InvoiceRequest>;
  submitInvoiceRequest(id: string, name: string, reason?: string): Promise<InvoiceRequest>;
  getInvoiceRequestPdf(id: string): Promise<ArrayBuffer | null>;
  findShiftTable(): Promise<ShiftTable | null>;
  createShiftTable(): Promise<ShiftTable>;
  listShifts(table: ShiftTable): Promise<Shift[]>;
  addShifts(table: ShiftTable, shifts: NewShift[], reason?: string): Promise<void>;
  markWorked(table: ShiftTable, rowId: string, hours: number, reason?: string): Promise<void>;
};

const liveClient: TooonClient = {
  mode: "live",
  listPartners: () =>
    listAll<Partner>((cursor) => call("listPartners", { query: { cursor, limit: 100 } })),
  getPartner: async (id) => (await call("getPartner", { path: { id } })).data as unknown as Partner,
  createPartner: async (input) =>
    (
      await call("createPartner", { body: input }, {
        idempotencyKey: input.externalRef ? `partner-${input.externalRef}` : undefined,
      })
    ).data as unknown as Partner,
  getPartnerOrder: async (id) =>
    (await call("getPartnerOrder", { path: { id } })).data as unknown as PartnerOrder,
  createPartnerOrder: async (input, reason) =>
    (
      await call("createPartnerOrder", { body: input }, {
        reason,
        idempotencyKey: input.externalRef ? `order-${input.externalRef}` : undefined,
      })
    ).data as unknown as PartnerOrder,
  listInvoiceRequests: () =>
    listAll<InvoiceRequest>((cursor) => call("listPartnerInvoiceRequests", { query: { cursor, limit: 100 } })),
  getInvoiceRequest: async (id) =>
    (await call("getPartnerInvoiceRequest", { path: { id } })).data as unknown as InvoiceRequest,
  createInvoiceRequest: async (input, reason) =>
    (await call("createPartnerInvoiceRequest", { body: input }, { reason })).data as unknown as InvoiceRequest,
  // delivery: none … Tooonからはメールを送らない。このアプリの画面でスタッフに見せる
  sendInvoiceRequest: async (id) =>
    (await call("sendPartnerInvoiceRequest", { path: { id }, body: { delivery: "none" } }))
      .data as unknown as InvoiceRequest,
  submitInvoiceRequest: async (id, name, reason) =>
    (await call("submitPartnerInvoiceRequest", { path: { id }, body: { submittedBy: { name } } }, { reason }))
      .data as unknown as InvoiceRequest,
  getInvoiceRequestPdf: async (id) => {
    const pdf = await call("getPartnerInvoiceRequestPdf", { path: { id } });
    return (pdf.data as Blob).arrayBuffer();
  },

  // シフト表は Tooon の表（データベース）に置く。Tooon の画面からも見られ、直せる
  async findShiftTable() {
    const pages = await call("listPages", { query: { query: SHIFT_TABLE_TITLE } });
    for (const page of pages.data.filter((p) => p.title === SHIFT_TABLE_TITLE)) {
      const detail = await call("getPage", { path: { id: page.pageId }, query: { rowLimit: 1 } });
      const databaseId = (detail.data as { database?: { databaseId?: string } | null }).database?.databaseId;
      if (databaseId) return { databaseId, pageId: page.pageId };
    }
    return null;
  },
  async createShiftTable() {
    const created = await call(
      "createDatabase",
      { body: { title: SHIFT_TABLE_TITLE, scope: "WORKSPACE", properties: [...SHIFT_COLUMNS] } },
      { reason: "シフト管理アプリのシフト表をつくる" },
    );
    const { id, pageId } = created.data as { id: string; pageId: string };
    return { databaseId: id, pageId };
  },
  async listShifts(table) {
    const rows: unknown[] = [];
    let properties: unknown[] = [];
    let after: string | undefined;
    do {
      const page = await call("getPage", { path: { id: table.pageId }, query: { rowLimit: 50, afterRowId: after } });
      const database = (page.data as {
        database?: { properties?: unknown[]; rows?: unknown[]; nextRowId?: string | null } | null;
      }).database;
      properties = database?.properties ?? properties;
      rows.push(...(database?.rows ?? []));
      after = database?.nextRowId ?? undefined;
    } while (after);
    return parseShiftRows(properties, rows);
  },
  async addShifts(table, shifts, reason) {
    // 1回に20行まで
    for (let i = 0; i < shifts.length; i += 20) {
      await call(
        "createDatabaseRows",
        {
          path: { id: table.databaseId },
          body: {
            rows: shifts.slice(i, i + 20).map((s) => ({
              title: s.staffName,
              values: {
                日付: s.date,
                時間帯: s.time ?? null,
                時間: s.hours,
                現場: s.site ?? null,
                スタッフID: s.staffId,
                出勤: false,
              },
            })),
          },
        },
        { reason },
      );
    }
  },
  async markWorked(table, rowId, hours, reason) {
    await call(
      "updateDatabaseRow",
      { path: { id: table.databaseId, rowId }, body: { values: { 出勤: true, 時間: hours } } },
      { reason },
    );
  },
};

export { TooonApiError } from "./api";

export const tooon = (): TooonClient =>
  process.env.TOOON_DEMO === "1" ? demoClient : liveClient;

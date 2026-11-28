import type { Shift } from "./types";

// Tooon に置くシフト表の名前と項目。名前の列には、スタッフの名前を入れる
export const SHIFT_TABLE_TITLE = process.env.SHIFT_TABLE_TITLE || "シフト表";

export const SHIFT_COLUMNS = [
  { name: "日付", type: "DATE" },
  { name: "時間帯", type: "TEXT" },
  { name: "時間", type: "NUMBER" },
  { name: "現場", type: "TEXT" },
  { name: "スタッフID", type: "TEXT" },
  { name: "出勤", type: "CHECKBOX" },
] as const;

type Property = { id: string; name: string; type?: string };
type Cell = { propertyId: string; kind?: string; value?: { type?: string; value?: unknown } };
type Row = { pageId?: string; id?: string; title?: string; cells?: Cell[] };

// 文字の項目は、書式つきの形で返ることがあるので、文字だけを取り出す
export function plain(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map(plain).join("");
  if (typeof value === "object") {
    const o = value as Record<string, unknown>;
    if (typeof o.text === "string") return o.text;
    if (typeof o.plainText === "string") return o.plainText;
    if ("content" in o) return plain(o.content);
    if ("children" in o) return plain(o.children);
    if ("value" in o) return plain(o.value);
  }
  return "";
}

const dateOf = (value: unknown) => {
  if (typeof value === "string") return value.slice(0, 10);
  if (value && typeof value === "object" && "start" in value) return String((value as { start: unknown }).start).slice(0, 10);
  return "";
};

/** GET /v1/pages/{id} の database.rows を、シフトの形にする */
export function parseShiftRows(properties: unknown[], rows: unknown[]): Shift[] {
  const nameOf = new Map((properties as Property[]).map((p) => [p.id, p.name]));
  const shifts: Shift[] = [];
  for (const raw of rows as Row[]) {
    const values = new Map<string, unknown>();
    for (const cell of raw.cells ?? []) {
      if (cell.kind && cell.kind !== "available") continue;
      const name = nameOf.get(cell.propertyId);
      if (name) values.set(name, cell.value?.value);
      if (cell.value?.type === "TITLE") values.set("__title", cell.value.value);
    }
    const id = raw.pageId ?? raw.id;
    const date = dateOf(values.get("日付"));
    if (!id || !date) continue;
    shifts.push({
      id,
      staffId: plain(values.get("スタッフID")),
      staffName: plain(values.get("__title") ?? values.get("名前") ?? raw.title ?? ""),
      date,
      time: plain(values.get("時間帯")) || null,
      hours: Number(plain(values.get("時間")) || 0),
      site: plain(values.get("現場")) || null,
      worked: values.get("出勤") === true,
    });
  }
  return shifts.sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? ""));
}

/** 月末の締め: 出勤したシフトを現場ごとに「時間」でまとめる */
export function hoursBySite(shifts: Shift[]) {
  const sites = new Map<string, number>();
  for (const s of shifts) {
    if (!s.worked) continue;
    const site = s.site ?? "勤務";
    sites.set(site, (sites.get(site) ?? 0) + s.hours);
  }
  return [...sites].map(([site, hours]) => ({ site, hours: Math.round(hours * 100) / 100 }));
}

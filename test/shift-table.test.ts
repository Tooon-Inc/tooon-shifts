import assert from "node:assert/strict";
import { test } from "node:test";
import { hoursBySite, parseShiftRows, plain } from "../src/lib/shift-table.ts";

const properties = [
  { id: "p_title", name: "名前", type: "TITLE" },
  { id: "p_date", name: "日付", type: "DATE" },
  { id: "p_time", name: "時間帯", type: "TEXT" },
  { id: "p_hours", name: "時間", type: "NUMBER" },
  { id: "p_site", name: "現場", type: "TEXT" },
  { id: "p_staff", name: "スタッフID", type: "TEXT" },
  { id: "p_worked", name: "出勤", type: "CHECKBOX" },
];

const row = (id: string, date: string, hours: string, worked: boolean, site = "幕張") => ({
  pageId: id,
  cells: [
    { propertyId: "p_title", kind: "available", value: { type: "TITLE", value: "田中 ゆい" } },
    { propertyId: "p_date", kind: "available", value: { type: "DATE", value: { mode: "date", start: date, end: null } } },
    { propertyId: "p_time", kind: "available", value: { type: "TEXT", value: [{ text: "10:00-18:00" }] } },
    { propertyId: "p_hours", kind: "available", value: { type: "NUMBER", value: hours } },
    { propertyId: "p_site", kind: "available", value: { type: "TEXT", value: site } },
    { propertyId: "p_staff", kind: "available", value: { type: "TEXT", value: "partner_1" } },
    { propertyId: "p_worked", kind: "available", value: { type: "CHECKBOX", value: worked } },
  ],
});

test("Tooon の表の行をシフトにする", () => {
  const shifts = parseShiftRows(properties, [row("r2", "2026-12-02", "5.5", false), row("r1", "2026-12-01", "7", true)]);
  assert.equal(shifts.length, 2);
  assert.deepEqual(shifts[0], {
    id: "r1",
    staffId: "partner_1",
    staffName: "田中 ゆい",
    date: "2026-12-01",
    time: "10:00-18:00",
    hours: 7,
    site: "幕張",
    worked: true,
  });
});

test("日付のない行は飛ばす", () => {
  const broken = row("r3", "", "1", true);
  broken.cells = broken.cells.filter((c) => c.propertyId !== "p_date");
  assert.equal(parseShiftRows(properties, [broken]).length, 0);
});

test("出勤したものだけを現場ごとにまとめる", () => {
  const shifts = parseShiftRows(properties, [
    row("a", "2026-12-01", "7", true, "幕張"),
    row("b", "2026-12-02", "7.5", true, "幕張"),
    row("c", "2026-12-03", "5", true, "渋谷"),
    row("d", "2026-12-04", "8", false, "渋谷"),
  ]);
  assert.deepEqual(hoursBySite(shifts), [
    { site: "幕張", hours: 14.5 },
    { site: "渋谷", hours: 5 },
  ]);
});

test("書式つきの文字から文字だけを取り出す", () => {
  assert.equal(plain([{ text: "早" }, { text: "番" }]), "早番");
  assert.equal(plain({ content: [{ text: "a" }] }), "a");
  assert.equal(plain(null), "");
});

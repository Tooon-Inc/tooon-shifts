// 月（JST）の扱い
export const thisMonth = (base = new Date()) => new Date(base.getTime() + 9 * 3600_000).toISOString().slice(0, 7);
export const shiftMonth = (month: string, delta: number) => {
  const d = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
};
export const validMonth = (value: string | undefined) => (value && /^\d{4}-\d{2}$/.test(value) ? value : thisMonth());
export const monthLabel = (month: string) => `${Number(month.slice(0, 4))}年${Number(month.slice(5, 7))}月`;
export const dayLabel = (date: string) => {
  const d = new Date(`${date}T00:00:00+09:00`);
  return new Intl.DateTimeFormat("ja-JP", { month: "numeric", day: "numeric", weekday: "short", timeZone: "Asia/Tokyo" }).format(d);
};

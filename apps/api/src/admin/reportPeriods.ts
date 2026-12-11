const colomboOffset = (5 * 60 + 30) * 60000;
const day = 86400000;
export const reportPeriods = ['day', 'week', 'month'] as const;
export type ReportPeriod = (typeof reportPeriods)[number];

export function closedReportWindow(period: ReportPeriod, now = new Date()) {
  const local = new Date(now.getTime() + colomboOffset);
  const year = local.getUTCFullYear();
  const month = local.getUTCMonth();
  const today = Date.UTC(year, month, local.getUTCDate());
  const monday = today - ((local.getUTCDay() + 6) % 7) * day;
  const [first, boundary] = {
    day: [today - day, today],
    week: [monday - 7 * day, monday],
    month: [Date.UTC(year, month - 1, 1), Date.UTC(year, month, 1)],
  }[period];
  return {
    period, start: new Date(first - colomboOffset), end: new Date(boundary - colomboOffset),
    key: period + ':' + new Date(first).toISOString().slice(0, 10),
  };
}

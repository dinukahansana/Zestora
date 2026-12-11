import { User } from '../auth/models.ts';
import { Order } from '../ordering/models.ts';
import { orderView } from '../ordering/routes.ts';
import { paidSales, rankProducts } from '../ordering/sales.ts';
import { Stock } from './models.ts';
import { closedReportWindow, type ReportPeriod } from './reportPeriods.ts';

const timezone = 'Asia/Colombo';
const dayMs = 24 * 60 * 60 * 1000;
const recentStates = ['pending', 'confirmed', 'preparing', 'ready_for_pickup', 'out_for_delivery'];

export async function revenueReport(period: ReportPeriod, window?: { start: Date; end: Date }) {
  const start = window?.start ?? new Date(Date.now() - dayMs * (period === 'day' ? 31 : 366));
  return Order.aggregate<{ period: string; revenue: number; paidOrders: number }>([
    { $match: { ...paidSales, paidAt: { $gte: start, ...(window && { $lt: window.end }) } } },
    { $group: {
      _id: { $dateTrunc: { date: '$paidAt', unit: period, timezone, ...(period === 'week' ? { startOfWeek: 'monday' } : {}) } },
      revenue: { $sum: '$totals.total' }, paidOrders: { $sum: 1 },
    } },
    { $sort: { _id: 1 } },
    { $project: { _id: 0, period: { $dateToString: { date: '$_id', format: '%Y-%m-%d', timezone } }, revenue: 1, paidOrders: 1 } },
  ]);
}

function sumRevenue(rows: Awaited<ReturnType<typeof revenueReport>>) {
  return rows.reduce((totals, row) => ({ revenue: totals.revenue + row.revenue, paidOrders: totals.paidOrders + row.paidOrders }), { revenue: 0, paidOrders: 0 });
}

function reportDates({ start, end }: { start: Date; end: Date }) {
  return { start: start.toISOString(), end: end.toISOString() };
}

export async function salesSnapshot(period: ReportPeriod, window?: { start: Date; end: Date }) {
  const current = window ?? closedReportWindow(period);
  const previous = closedReportWindow(period, current.start);
  const [rows, currentRows, previousRows, topProducts] = await Promise.all([
    revenueReport(period, window),
    window ? undefined : revenueReport(period, current),
    revenueReport(period, previous),
    rankProducts({ ...paidSales, paidAt: { $gte: current.start, $lt: current.end } }, 5),
  ]);
  const comparison = {
    current: { ...reportDates(current), ...sumRevenue(currentRows ?? rows) },
    previous: { ...reportDates(previous), ...sumRevenue(previousRows) },
  };
  return { totals: sumRevenue(rows), rows, comparison, topProducts, ...(window && { window: reportDates(window) }) };
}

export async function dashboard() {
  const [metrics, customers, recentOrders, popular, lowStock, sales] = await Promise.all([
    Order.aggregate<{ total: number; pending: number; completed: number; revenue: number }>([
      { $group: {
        _id: null,
        total: { $sum: 1 },
        pending: { $sum: { $cond: [{ $in: ['$orderStatus', recentStates] }, 1, 0] } },
        completed: { $sum: { $cond: [{ $eq: ['$orderStatus', 'completed'] }, 1, 0] } },
        revenue: { $sum: { $cond: [{ $and: [{ $eq: ['$paymentStatus', 'paid'] }, { $ne: ['$orderStatus', 'cancelled'] }, { $not: [{ $in: [{ $ifNull: ['$paymentEnvironment', 'cash'] }, ['simulator', 'sandbox']] }] }] }, '$totals.total', 0] } },
      } },
      { $project: { _id: 0 } },
    ]),
    User.countDocuments({ role: 'customer' }),
    Order.find().sort({ createdAt: -1 }).limit(8).lean(),
    rankProducts({ orderStatus: { $ne: 'cancelled' } }, 8),
    Stock.find({ $expr: { $lte: ['$onHand', '$threshold'] } }).sort({ onHand: 1 }).limit(20).lean(),
    revenueReport('day'),
  ]);
  return { metrics: { ...(metrics[0] ?? { total: 0, pending: 0, completed: 0, revenue: 0 }), customers }, recentOrders: recentOrders.map(orderView), popular, lowStock, sales };
}

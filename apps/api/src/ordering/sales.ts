import type { PipelineStage } from 'mongoose';
import { Order } from './models.ts';
import type { LocalText } from './schemas.ts';

export const paidSales = {
  paymentStatus: 'paid',
  orderStatus: { $ne: 'cancelled' },
  paymentEnvironment: { $nin: ['sandbox', 'simulator'] },
};

export function rankProducts(filter: PipelineStage.Match['$match'], limit: number, slugs?: string[]) {
  const selected = slugs && { 'items.productSlug': { $in: slugs } };
  return Order.aggregate<{ _id: string; name: LocalText; units: number }>([
    { $match: { ...filter, ...selected } },
    { $unwind: '$items' },
    ...(selected ? [{ $match: selected }] : []),
    { $group: { _id: '$items.productSlug', name: { $first: '$items.name' }, units: { $sum: '$items.quantity' } } },
    { $sort: { units: -1, _id: 1 } },
    { $limit: limit },
  ]);
}

import { createHash, randomBytes } from 'node:crypto';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { accountEmail } from '../auth/routes.ts';
import type { AppConfig } from '../config.ts';
import { HttpError, parseInput } from '../http.ts';
import type { SendEmail } from '../mail.ts';
import { Order } from './models.ts';
import { guestKeySchema, orderReference } from './schemas.ts';

const requestInput = z.strictObject({ reference: orderReference, email: accountEmail, language: z.enum(['en', 'si']).default('en') });
const redeemInput = z.strictObject({ reference: orderReference, token: guestKeySchema });
const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const minute = 60000;

export function guestRecoveryRouter(config: AppConfig, sendEmail?: SendEmail) {
  const router = Router();
  const limit = rateLimit({
    windowMs: 15 * minute, limit: 12, standardHeaders: 'draft-8', legacyHeaders: false,
    handler: (_request, _response, next) => next(new HttpError(429, 'TOO_MANY_REQUESTS', 'Try again later.')),
  });
  router.use((_request, response, next) => { response.set('Cache-Control', 'no-store'); next(); });
  router.post('/request', limit, async (request, response) => {
    const { reference, email, language } = parseInput(requestInput, request.body);
    if (!sendEmail) throw new HttpError(503, 'TRACKING_RECOVERY_UNAVAILABLE', 'Tracking recovery email is unavailable.');
    const token = randomBytes(32).toString('base64url');
    const recoveryHash = hash(token);
    const now = new Date();
    const order = await Order.findOneAndUpdate({
      reference, 'customer.email': email, userId: { $exists: false }, guestHash: { $type: 'string' },
      $or: [{ guestRecoverySentAt: { $exists: false } }, { guestRecoverySentAt: { $lte: new Date(now.getTime() - 5 * minute) } }],
    }, { $set: { guestRecoveryHash: recoveryHash, guestRecoveryExpiry: new Date(now.getTime() + 30 * minute), guestRecoverySentAt: now } },
    { projection: { 'customer.email': 1 } });
    response.status(202).end();
    if (!order) return;

    const url = new URL('/track/recover', config.siteOrigin);
    url.hash = new URLSearchParams({ reference, token }).toString();
    const subject = language === 'si' ? 'ඇණවුම සෙවීමේ යතුර යළි ලබා ගන්න' : 'Recover your order tracking key';
    const instruction = language === 'si' ? 'නව යතුරක් ලබා ගැනීමට මිනිත්තු 30ක් තුළ මෙම සබැඳිය භාවිත කරන්න.'
      : 'Use this link within 30 minutes to get a new guest tracking key.';
    try {
      await sendEmail({ to: order.customer.email, subject, text: `${instruction}\n${url}` });
    } catch {
      await Order.updateOne({ _id: order._id, guestRecoveryHash: recoveryHash }, { $unset: { guestRecoveryHash: 1, guestRecoveryExpiry: 1 } });
      console.error('Guest tracking recovery email could not be sent.');
    }
  });
  router.post('/redeem', limit, async (request, response) => {
    const { reference, token } = parseInput(redeemInput, request.body);
    const key = randomBytes(32).toString('base64url');
    const result = await Order.updateOne({
      reference, userId: { $exists: false }, guestRecoveryHash: hash(token), guestRecoveryExpiry: { $gt: new Date() },
    }, { $set: { guestHash: hash(key) }, $unset: { guestRecoveryHash: 1, guestRecoveryExpiry: 1 } });
    if (!result.matchedCount) throw new HttpError(400, 'TRACKING_RECOVERY_INVALID', 'This link is invalid or has expired.');
    response.json({ reference, key });
  });
  return router;
}

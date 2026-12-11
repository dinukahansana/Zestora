import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { currentShop } from './admin/settings.ts';
import { accountEmail, accountName } from './auth/routes.ts';
import { HttpError, parseInput } from './http.ts';
import type { SendEmail } from './mail.ts';

const contactInput = z.strictObject({
  name: accountName, email: accountEmail, message: z.string().trim().min(10).max(1500),
  language: z.enum(['en', 'si']).default('en'),
});

export function contactRouter(sendEmail?: SendEmail) {
  const router = Router();
  const limit = rateLimit({
    windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: 'draft-8', legacyHeaders: false,
    handler: (_request, _response, next) => next(new HttpError(429, 'TOO_MANY_REQUESTS', 'Try again later.')),
  });
  router.post('/', limit, async (request, response) => {
    const { name, email, message, language } = parseInput(contactInput, request.body);
    const { presentation } = await currentShop();
    if (!sendEmail || !presentation.email) throw new HttpError(503, 'CONTACT_UNAVAILABLE', 'Contact email is unavailable.');
    try {
      await sendEmail({
        to: presentation.email, replyTo: email,
        subject: language === 'si' ? 'වෙළඳසැල් වෙබ් අඩවියෙන් පණිවිඩයක්' : 'Message from the shop website',
        text: `${name} <${email}>\n\n${message}`,
      });
    } catch {
      throw new HttpError(502, 'CONTACT_SEND_FAILED', 'The message could not be sent.');
    }
    response.set('Cache-Control', 'no-store').status(204).end();
  });
  return router;
}

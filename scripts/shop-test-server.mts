import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import path from 'node:path';
import { promisify } from 'node:util';
import express from 'express';
import { MongoMemoryReplSet } from 'mongodb-memory-server-core';
import { createServer } from 'vite';
import { User } from '../apps/api/src/auth/models.ts';
import { hashPassword } from '../apps/api/src/auth/passwords.ts';
import { createApp } from '../apps/api/src/app.ts';
import { readConfig } from '../apps/api/src/config.ts';
import { connectDatabase, disconnectDatabase } from '../apps/api/src/database.ts';
import type { Email } from '../apps/api/src/mail.ts';

const demo = process.argv.includes('--demo');
const port = demo ? 4176 : Number(process.env.ZESTORA_SHOP_TEST_PORT ?? 4176);
const host = '127.0.0.1';
const origin = `http://${host}:${port}`;
const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
const uri = mongo.getUri('zestora_shop_test');
const seed = promisify(execFile);
await seed(process.execPath, ['scripts/seed-demo.mts'], { env: { ...process.env, MONGODB_URI: uri } });
await connectDatabase(uri);
const adminEmail = 'browser-owner@zestora.example';
const adminPassword = demo ? randomBytes(18).toString('base64url') : process.env.ZESTORA_TEST_ADMIN_PASSWORD;
if (adminPassword) await User.create({ name: 'Browser Owner', email: adminEmail, passwordHash: await hashPassword(adminPassword), role: 'admin' });
const inbox: Email[] = [];
const localApi = express();
if (!demo) localApi.get('/api/__test/inbox', (request, response) => {
  const to = request.query.to;
  response.set('Cache-Control', 'no-store').json(typeof to === 'string' && to.endsWith('@zestora.example') ? inbox.filter(message => message.to === to) : []);
});
const config = readConfig({ NODE_ENV: 'test', SITE_ORIGIN: origin, ALLOWED_ORIGINS: origin, PAYHERE_SIMULATOR: 'true' });
localApi.use(createApp(config, demo ? undefined : async message => { inbox.push(message); }));
const api = localApi.listen(0, host);
await once(api, 'listening');
const address = api.address();
if (!address || typeof address === 'string') throw new Error('Could not start the test API.');
process.env.API_PROXY_TARGET = `http://${host}:${address.port}`;
process.env.VITE_CATALOGUE_MODE = 'api';
const vite = await createServer({ root: path.resolve('apps/web'), server: { host, port, strictPort: true } });
await vite.listen();
console.log(`${demo ? 'Demo' : 'Test'} storefront listening on ${origin}`);
if (demo) {
  console.log(`Open ${origin}/admin and sign in with ${adminEmail}.`);
  console.log(`Temporary local demo password: ${adminPassword}`);
  console.log('This session uses a temporary database and simulated payments.');
}
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await vite.close();
    await new Promise<void>(resolve => api.close(() => resolve()));
    await disconnectDatabase();
    await mongo.stop();
    process.exit(0);
  });
}

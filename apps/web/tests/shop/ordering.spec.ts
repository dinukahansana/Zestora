import { randomBytes, randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';

async function startCheckout(page: Page, size = 'regular', qty = '1') {
  await page.goto('/menu/golden-mango');
  await page.getByRole('radio', { name: new RegExp(size, 'i') }).check();
  await page.getByLabel('Quantity', { exact: true }).selectOption(qty);
  if (size === 'large') await page.getByRole('checkbox', { name: /Chia seeds/ }).check();
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await page.getByRole('button', { name: 'Cart', exact: true }).click();
  const drawer = page.getByRole('dialog', { name: 'Cart' });
  await expect(drawer.getByLabel('Quantity: Golden Mango')).toHaveValue(qty);
  await drawer.getByRole('link', { name: 'Cart' }).click();
  await expect(page.getByRole('heading', { name: 'Cart', level: 1 })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Quantity: Golden Mango')).toHaveValue(qty);
  await page.getByRole('link', { name: 'Checkout' }).click();
}

test('guest can place a delivery order and track it with the separate key', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startCheckout(page, 'large', '2');
  await expect(page.getByRole('checkbox', { name: 'Email me one feedback invitation for this order.' })).not.toBeChecked();
  await page.getByLabel('Your name').fill('Guest Example');
  await page.getByLabel('Email', { exact: true }).fill('guest-order@zestora.example');
  await page.getByLabel('Phone').fill('+94 71 000 0000');
  await page.getByRole('radio', { name: 'Delivery' }).check();
  await page.getByLabel(/Delivery zone/).selectOption('colombo');
  await page.getByLabel('Street address').fill('Example home, Colombo');
  await page.getByLabel(/Coupon code/).fill('fresh10');
  await page.getByRole('button', { name: 'Review total' }).click();
  await expect(page.getByText(/LKR\s*1,896/)).toBeVisible();
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('heading', { name: 'Order confirmation' })).toBeVisible();
  const key = await page.getByLabel('Guest tracking key').inputValue();
  expect(key).toMatch(/^[A-Za-z0-9_-]{43}$/);
  await page.getByRole('main').getByRole('link', { name: 'Track order' }).click();
  await page.getByLabel('Guest tracking key').fill(randomBytes(32).toString('base64url'));
  await page.getByRole('button', { name: 'Find order' }).click();
  await expect(page.getByRole('alert')).toContainText('No order matches');
  await page.getByLabel('Guest tracking key').fill(key);
  await page.getByRole('button', { name: 'Find order' }).click();
  await expect(page.getByText('Cash on delivery')).toBeVisible();
  await expect(page.getByText('Example home, Colombo')).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('a customer saves an address, places a pickup order, and reorders from history', async ({ page }) => {
  const email = 'account-' + randomUUID() + '@zestora.example';
  await page.goto('/account');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByLabel('Your name').fill('Account Buyer');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password').fill(randomBytes(18).toString('base64url'));
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Profile' })).toBeVisible();
  await page.getByLabel('Address label').fill('Home');
  await page.getByLabel('Street address').fill('Example residence, Colombo');
  await page.getByRole('button', { name: 'Save address' }).click();
  await expect(page.getByText('Example residence, Colombo')).toBeVisible();

  await startCheckout(page);
  await expect(page.getByLabel('Email', { exact: true })).toHaveValue(email);
  await page.getByLabel('Phone').fill('+94 71 000 0000');
  await page.getByRole('button', { name: 'Review total' }).click();
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByText('Cash on pickup')).toBeVisible();
  await expect(page.getByLabel('Guest tracking key')).toHaveCount(0);

  await page.getByRole('link', { name: 'Account' }).click();
  await expect(page.getByRole('heading', { name: 'Order history' })).toBeVisible();
  await page.getByRole('button', { name: 'Reorder' }).click();
  await expect(page.getByLabel('Quantity: Golden Mango')).toHaveValue('1');
});

test('checkout can simulate a PayHere decline and success without a real charge', async ({ page }) => {
  await startCheckout(page);
  await page.getByLabel('Your name').fill('Simulator Buyer');
  await page.getByLabel('Email', { exact: true }).fill('simulator@zestora.example');
  await page.getByLabel('Phone').fill('+94 71 000 0000');
  await page.getByLabel(/Payment method/).selectOption('payhere');
  await expect(page.getByText('Development simulator. No real charge.')).toBeVisible();
  await page.getByLabel('Billing address').fill('Example billing address');
  await page.getByLabel('Billing city').fill('Colombo');
  await page.getByRole('button', { name: 'Review total' }).click();
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('heading', { name: 'Order confirmation' })).toBeVisible();
  await page.getByRole('button', { name: 'Continue to PayHere' }).click();
  await page.getByRole('button', { name: 'Simulate failure' }).click();
  await expect(page.getByText('Simulated payment status: Failed')).toBeVisible();
  await page.getByRole('button', { name: 'Simulate success' }).click();
  await expect(page.getByText('Paid', { exact: true })).toBeVisible();
  await expect(page.getByText('Development simulator. No real charge.')).toBeVisible();
});

test('a guest can recover a lost tracking key on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const email = `recovery-${randomUUID()}@zestora.example`;
  const oldKey = randomBytes(32).toString('base64url');
  const placed = await page.request.post('/api/orders', { data: {
    checkoutKey: randomUUID(), guestKey: oldKey,
    items: [{ productSlug: 'golden-mango', sizeId: 'regular', addOnIds: [], quantity: 1 }],
    customer: { name: 'Guest Recovery', email, phone: '+94 71 000 0000' },
    fulfillment: { type: 'pickup' }, expectedTotal: 690,
  } });
  expect(placed.status()).toBe(201);
  const { order } = await placed.json();
  await page.goto(`/track?reference=${order.reference}`);
  const recover = page.getByRole('link', { name: 'Lost your guest tracking key?' });
  await recover.focus();
  await expect(recover).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Order reference')).toHaveValue(order.reference);
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByRole('button', { name: 'Email recovery link' }).click();
  await expect(page.getByRole('status')).toContainText('a recovery link will be sent');
  const received = async () => {
    const response = await page.request.get('/api/__test/inbox', { params: { to: email } });
    const messages = await response.json() as { subject: string; text: string }[];
    return messages.find(message => message.subject === 'Recover your order tracking key');
  };
  await expect.poll(received).toBeTruthy();
  const link = (await received())?.text.split('\n').at(-1) ?? '';
  await page.goto(link);
  await page.getByRole('button', { name: 'Get new tracking key' }).click();
  await expect(page.getByRole('status')).toContainText('Your new tracking key is ready');
  const newKey = await page.getByLabel('Guest tracking key').inputValue();
  expect(newKey).not.toBe(oldKey);
  await expect(page).toHaveURL(/\/track\/recover$/);
  await page.getByRole('main').getByRole('link', { name: 'Track order' }).click();
  await expect(page.getByLabel('Guest tracking key')).toHaveValue(newKey);
  await page.getByRole('button', { name: 'Find order' }).click();
  await expect(page.getByText('Cash on pickup')).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

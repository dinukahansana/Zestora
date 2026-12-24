import { expect, test } from '@playwright/test';

// Exercise the 3D renderer in headless Chrome even on runners without a GPU.
test.use({ launchOptions: {
  executablePath: process.env.PLAYWRIGHT_CHROME_PATH, args: ['--enable-unsafe-swiftshader'],
} });

test('desktop home presents the catalogue with working imagery and links', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Golden Mango');
  const hero = page.locator(".showcase").getByRole('img', { name: 'Golden Mango', exact: true });
  await expect(hero).toBeVisible();
  await expect.poll(() => hero.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(1000);
  await page.getByRole('link', { name: 'Smoothies', exact: true }).click();
  await expect(page).toHaveURL(/\/menu\?category=smoothies$/);
  await expect(page.getByRole('article')).toHaveCount(1);
  await expect(page.getByRole('heading', { name: 'Berry Bliss' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('catalogue filters, sorts, and restores its state from the URL', async ({ page }) => {
  await page.goto('/menu');
  await expect(page.getByRole('article')).toHaveCount(6);
  await page.getByRole('button', { name: 'Quick view Golden Mango' }).click();
  await expect(page.getByRole('dialog')).toContainText('Lime');
  await page.keyboard.press('Escape');
  await page.getByLabel('Sort by').selectOption('high');
  await expect(page.getByRole('article').first()).toContainText('Island Fruit Bowl');
  await page.getByRole('searchbox').fill('lime');
  await expect(page.getByRole('article')).toHaveCount(2);
  await page.reload();
  await expect(page.getByRole('searchbox')).toHaveValue('lime');
  await expect(page.getByLabel('Sort by')).toHaveValue('high');
  await page.getByRole('searchbox').fill('not a real flavour');
  await expect(page.getByText('No products match your search.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.getByRole('article')).toHaveCount(6);
  await page.getByRole('button', { name: 'Seasonal Specials' }).click();
  await expect(page.getByText('Sold out')).toBeVisible();
});

test('product pricing responds to size, add-ons, and quantity', async ({ page }) => {
  await page.goto('/menu/golden-mango');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Golden Mango');
  await expect(page.getByText(/LKR\s*690/, { exact: false }).first()).toBeAttached();
  await page.getByRole('radio', { name: /Large/ }).check();
  await page.getByRole('checkbox', { name: /chia seeds/i }).check();
  await page.getByLabel('Quantity').selectOption('2');
  await expect(page.getByText('Preview total').locator('..')).toContainText(/LKR\s*1,940/);
  await expect(page.getByRole('heading', { name: 'You might also like' })).toBeVisible();
  await page.goto('/menu/unknown');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Product unavailable');
});

test('mobile navigation works by touch and keyboard; Sinhala survives reload', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const menu = page.getByRole('button', { name: 'Open menu' });
  await menu.click();
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await menu.click();
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Menu' }).click();
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('main')).toBeFocused();
  await page.getByLabel('Language').selectOption('si');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('අපේ මෙනුව');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'si');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('අපේ මෙනුව');
  await page.getByRole('searchbox').fill('දෙහි');
  await expect(page.getByRole('article')).toHaveCount(2);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('රන්වන් අඹ');
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('gallery lightbox, FAQ disclosure, policy and missing routes work', async ({ page }) => {
  await page.goto('/gallery');
  await page.getByRole('button', { name: 'Open Golden Mango photo' }).click();
  await expect(page.getByRole('dialog', { name: 'Golden Mango' })).toBeVisible();
  await expect(page.getByRole('dialog').getByRole('img')).toHaveAttribute('src', '/images/mango.webp');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.goto('/faq');
  await page.getByText('Can I order online?', { exact: true }).click();
  await expect(page.getByText(/You can browse the demo menu/)).toBeVisible();
  for (const [path, title] of [
    ['/about', 'About Zestora'],
    ['/privacy', 'Privacy policy'],
    ['/terms', 'Terms and conditions'],
    ['/refunds', 'Refund policy'],
    ['/cancellation', 'Cancellation policy'],
    ['/unknown', 'Page not found'],
  ]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
  }
});

test('configured contact links and translated form validation are visible', async ({ page }) => {
  await page.goto('/contact');
  await expect(page.getByRole('link', { name: 'hello@zestora.example' }).first()).toHaveAttribute('href', 'mailto:hello@zestora.example');
  await expect(page.getByRole('link', { name: 'Open in Google Maps' })).toHaveAttribute('href', /google\.com/);
  await page.getByRole('button', { name: 'Open email draft' }).click();
  await expect(page.getByRole('alert')).toHaveCount(3);
  await page.getByLabel('Language').selectOption('si');
  await expect(page.getByText('වලංගු විද්‍යුත් තැපැල් ලිපිනයක් ඇතුළත් කරන්න.')).toBeVisible();
});

test('featured drinks update the order link, wrap around and open a dismissible viewer', async ({ page }) => {
  await page.goto('/');
  const hero = page.locator('.showcase');
  await hero.getByRole('button', { name: 'Next drink' }).click();
  await expect(hero.getByRole('heading')).toHaveText('Berry Bliss');
  await expect(hero.locator('.eyebrow')).toHaveText('Smoothies');
  await expect(hero.getByRole('link', { name: 'Order now' })).toHaveAttribute('href', '/menu/berry-bliss');
  await hero.getByRole('button', { name: 'Green Glow', exact: true }).click();
  await hero.getByRole('button', { name: /in 3D/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await hero.getByRole('button', { name: 'Next drink' }).click();
  await expect(hero.getByRole('heading')).toHaveText('Golden Mango');
});

test('mobile flavor swipes preserve vertical scrolling and reduced motion skips the 3D story', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  const hero = page.locator('.showcase');
  await expect(page.locator('.drink-story')).toHaveCount(0);
  await expect(hero.locator('.ingredient, .motion-toggle')).toHaveCount(0);
  const swipe = async (x: number, y: number) => {
    await hero.evaluate((element, end) => {
      const touch = (x: number, y: number) => new Touch({ identifier: 0, target: element, clientX: x, clientY: y });
      element.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: [touch(270, 260)] }));
      element.dispatchEvent(new TouchEvent('touchend', { bubbles: true, changedTouches: [touch(end.x, end.y)] }));
    }, { x, y });
  };
  await swipe(210, 60);
  await expect(hero.getByRole('heading')).toHaveText('Golden Mango');
  await swipe(50, 265);
  await expect(hero.getByRole('heading')).toHaveText('Berry Bliss');
  await hero.getByRole('link', { name: 'Order now' }).click();
  await expect(page).toHaveURL(/\/menu\/berry-bliss$/);
});

test('a missing 3D renderer keeps a photo and the ordering link available', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value(this: HTMLCanvasElement, type: string, options: unknown) {
        return type.startsWith('webgl') ? null : Reflect.apply(original, this, [type, options]);
      },
    });
  });
  await page.goto('/');
  await page.getByRole('button', { name: /in 3D/ }).click();
  const viewer = page.getByRole('dialog');
  await expect(viewer).toContainText('Photo preview');
  await expect(viewer.getByRole('img')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Order now' }).click();
  await expect(page).toHaveURL(/\/menu\/golden-mango$/);
});

test.describe('scrolling drink preview', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('hero motion pauses, stays paused across flavors and resumes', async ({ page }) => {
    await page.goto('/');
    const hero = page.locator('.showcase');
    const fruit = hero.locator('.scene-art[aria-hidden="false"] .ingredient.fruit');
    await expect(fruit).toHaveCSS('animation-play-state', 'running');
    await hero.getByRole('button', { name: 'Pause hero animation' }).click();
    await expect(fruit).toHaveCSS('animation-play-state', 'paused');
    await hero.getByRole('button', { name: 'Next drink' }).click();
    await expect(hero.getByRole('heading')).toHaveText('Berry Bliss');
    await expect(fruit).toHaveCSS('animation-play-state', 'paused');
    await hero.getByRole('button', { name: 'Play hero animation' }).click();
    await expect(fruit).toHaveCSS('animation-play-state', 'running');
    const position = () => fruit.evaluate(el => getComputedStyle(el).transform);
    const initial = await position();
    await expect.poll(position).not.toEqual(initial);
  });

  test('mixes the selected drink, unlocks rotation at the end and resets on replay', async ({ page }) => {
    await page.setViewportSize({ width: 1100, height: 680 });
    await page.goto('/');
    const hero = page.locator('.showcase');
    const story = page.locator('.drink-story');
    await expect(story.getByRole('heading')).toHaveText('Sun-ripened mango.');
    await hero.getByRole('button', { name: 'Next drink' }).click();
    await hero.getByRole('button', { name: 'See how this drink is made' }).click();
    await expect(story.getByRole('heading')).toHaveText('Fresh strawberries.');
    const scroll = (progress: number) => story.evaluate((element, p) => {
      const travel = element.clientHeight - element.firstElementChild!.clientHeight;
      window.scrollTo({ top: scrollY + element.getBoundingClientRect().top + travel * p, behavior: 'instant' });
    }, progress);
    await expect.poll(() => story.evaluate(el => Math.round(el.getBoundingClientRect().top))).toBe(0);
    await scroll(.59);
    await expect(story.getByRole('heading')).toHaveText('Pour over ice.');
    const canvas = story.locator('canvas');
    await expect(canvas).toHaveAttribute('tabindex', '-1');
    await expect(story.getByRole('button', { name: 'Rotate left' })).toHaveCount(0);
    await scroll(.85);
    await expect(canvas).toHaveAttribute('tabindex', '0', { timeout: 10000 });
    await expect(story.getByRole('link')).toHaveAttribute('href', '/menu/berry-bliss');
    await expect(story.getByText(/360°/)).toBeVisible();
    const before = await canvas.screenshot();
    await page.mouse.move(735, 360);
    await page.mouse.down();
    await page.mouse.move(895, 360);
    await page.mouse.up();
    await expect.poll(async () => before.equals(await canvas.screenshot())).toBe(false);
    await story.getByRole('button', { name: 'Replay' }).click();
    await expect(story.getByRole('heading')).toHaveText('Fresh strawberries.');
    await expect(canvas).toHaveAttribute('tabindex', '-1');
  });

  test('mobile keeps vertical scrolling and ordering available for Green Glow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.getByRole('button', { name: 'Green Glow', exact: true }).click();
    const story = page.locator('.drink-story');
    await expect(story.getByRole('heading')).toHaveText('Crisp green apple.');
    await story.evaluate(el => el.scrollIntoView({ block: 'end', behavior: 'instant' }));
    await expect(story.getByRole('button', { name: 'Rotate right' })).toBeVisible({ timeout: 10000 });
    await expect(story.locator('canvas')).toHaveCSS('touch-action', /pan-y/);
    await expect(story.getByRole('link')).toHaveAttribute('href', '/menu/green-glow');
    await expect(story.getByRole('link')).toBeInViewport();
  });
});

test('the glass carousel moves one drink per drag and the center glass opens its order options', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/menu');
  const track = page.locator('.glass-track');
  const current = track.locator('[aria-current="true"]');
  await expect(track).toHaveAttribute('data-ready', 'true', { timeout: 10000 });
  await expect(current).toHaveAttribute('href', '/menu/golden-mango');
  const box = (await track.boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * .85, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * .12, y, { steps: 6 });
  await page.mouse.up();
  await expect(page).toHaveURL(/\/menu$/);
  await expect(current).toHaveAttribute('href', '/menu/berry-bliss');
  await expect(page.locator('.carousel-order')).toContainText(/790/);
  await expect(page.locator('.carousel-order a')).toHaveAttribute('href', '/menu/berry-bliss');
  await current.click();
  await expect(page).toHaveURL(/\/menu\/berry-bliss$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Berry Bliss');
  await expect(page.getByRole('radio', { name: /Regular/ })).toBeVisible();
});

test('carousel wraps, skips sold-out products and supports keyboard and side links without WebGL', async ({ page }) => {
  await page.addInitScript(() => {
    const context = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value(this: HTMLCanvasElement, type: string, options: unknown) {
        return type === 'webgl2' ? null : Reflect.apply(context, this, [type, options]);
      },
    });
  });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/menu');
  const carousel = page.locator('.drink-carousel');
  const current = carousel.locator('[aria-current="true"]');
  await expect(carousel.locator('.glass-target img')).toHaveCount(3);
  await carousel.getByRole('button', { name: 'Previous drink' }).click();
  await expect(current).toHaveAttribute('href', '/menu/cocoa-cloud');
  await page.keyboard.press('ArrowRight');
  await expect(current).toHaveAttribute('href', '/menu/golden-mango');
  await carousel.getByRole('link', { name: 'Order Berry Bliss' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Berry Bliss');
});

test('the Sinhala price and glass controls stay separate on small tablets', async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 655 });
  await page.addInitScript(() => localStorage.setItem('zestora.language', 'si'));
  await page.goto('/');
  const section = page.locator('.drink-carousel[data-full="true"]');
  await section.scrollIntoViewIfNeeded();
  const tools = section.locator('.glass-tools');
  await expect(tools).toBeVisible({ timeout: 12000 });
  await expect(section.locator('.carousel-name')).toHaveText('රන්වන් අඹ');
  await page.evaluate(() => document.fonts.ready);
  const price = (await section.locator('.carousel-order span').boundingBox())!;
  const controls = (await tools.boundingBox())!;
  expect(price.y + price.height <= controls.y || price.x + price.width <= controls.x).toBe(true);
});

test('full-screen drinks follow the pour and support top view, rotation and click to order', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 1100, height: 680 });
  await page.goto('/');
  const section = page.locator('.drink-story + .drink-carousel[data-full="true"]');
  await expect(section).toHaveCount(1);
  await section.evaluate(el => el.scrollIntoView({ behavior: 'instant' }));
  const track = section.locator('.glass-track');
  await expect(track).toHaveAttribute('data-ready', 'true', { timeout: 12000 });
  const glass = section.locator('.glass-target');
  await expect(glass).toHaveCount(1);
  await section.getByRole('button', { name: 'Previous glass' }).click();
  await expect(glass).toHaveAttribute('href', '/menu/cocoa-cloud');
  await section.getByRole('button', { name: 'Top view' }).click();
  await expect(section).toHaveAttribute('data-top', 'true');
  await expect(track).toHaveCSS('touch-action', 'none');
  const box = (await track.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x - 120, y + 150);
  await page.mouse.down();
  await page.mouse.move(x + 110, y - 140, { steps: 5 });
  await page.mouse.up();
  await expect(section).toHaveAttribute('data-top', 'false');
  await expect(glass).toHaveAttribute('href', '/menu/cocoa-cloud');
  await page.keyboard.press('Escape');
  await expect(track).toHaveCSS('touch-action', /pan-y/);
  await section.getByRole('button', { name: 'Pause glass motion' }).click();
  await expect(section.getByRole('button', { name: 'Resume glass motion' })).toBeVisible();
  await glass.click();
  await expect(page).toHaveURL(/\/menu\/cocoa-cloud$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cocoa Cloud');
});

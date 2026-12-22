import { expect, test, type Page } from '@playwright/test';

const fill = async (page: Page, values: Record<string, string>) => {
  for (const [label, v] of Object.entries(values)) await page.getByLabel(label, { exact: true }).fill(v);
};
const band = (page: Page) => page.getByRole('region', { name: 'Your last price' });
const NOTEBOOK = { 'Chicks you bought': '100', Died: '4', Chicks: '220000', 'Feed so far': '412800' };

test('from an empty notebook to an answer, kept after a reload', async ({ page }) => {
  await page.goto('/');
  await fill(page, { 'Chicks you bought': '100', Died: '4', Chicks: '220000' });
  await expect(band(page)).toContainText('Still needed: feed so far.');
  await fill(page, { 'Feed so far': '412800' });
  await page.getByLabel('Everything else').fill('45000');
  await expect(band(page)).toContainText('₦7,100');

  await page.getByLabel('Price for one bird').fill('6800');
  await expect(page.getByText('Selling all 96 at ₦6,800 loses ₦25,000.')).toBeVisible();
  await fill(page, { 'Bags they finish in a week': '4', 'Price of one bag': '25800' });
  await expect(page.getByRole('listitem')).toHaveText([/Next week, at least.*₦7,900/, /Your last price.*₦7,100/, /Offer today.*₦6,800/]);
  await expect(page.getByText(/The money you've spent is gone/)).toBeVisible();

  await page.getByLabel('Price for one bird').fill('7500');
  await expect(page.getByText('Selling all 96 at ₦7,500 leaves you ₦42,200.')).toBeVisible();
  await expect(page.getByText(/The money you've spent is gone/)).toBeHidden();

  await page.reload();
  await expect(band(page)).toContainText('₦7,100');
  await expect(page.getByLabel('Feed so far')).toHaveValue('412,800');
});

test('nothing changes place while typing; the offer comes first on the next visit', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'one column only on phones');
  const above = async () => (await page.getByLabel('Price for one bird').boundingBox())!.y < (await page.getByLabel('Chicks you bought').boundingBox())!.y;
  await page.goto('/');
  await fill(page, NOTEBOOK);
  expect(await above()).toBe(false);
  await page.reload();
  expect(await above()).toBe(true);
});

test('some sold, then all sold', async ({ page }) => {
  await page.goto('/');
  await fill(page, { ...NOTEBOOK, 'Sold already': '50' });
  await expect(band(page)).toContainText('Still needed: money received for birds sold.');
  await fill(page, { 'Received for birds sold': '400000' });
  await expect(band(page)).toContainText('₦5,100');
  await fill(page, { 'Received for birds sold': '700000' });
  await expect(band(page)).toContainText('Covered');
  await fill(page, { 'Sold already': '96' });
  await expect(band(page)).toContainText('This batch made ₦67,200.');
  await expect(band(page)).toContainText('From 96 birds sold and 4 that died.');
});

test('more birds gone than bought is explained', async ({ page }) => {
  await page.goto('/');
  await fill(page, { ...NOTEBOOK, 'Sold already': '97' });
  await expect(page.getByRole('alert')).toContainText('Check the three numbers');
  await expect(page.getByLabel('Died')).toHaveAttribute('aria-invalid', 'true');
});

test('the example is labelled and never saved', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'See an example' }).click();
  await expect(band(page)).toContainText('This is an example, not your farm.');
  await page.getByLabel('Died', { exact: true }).fill('10');
  await page.reload();
  await expect(page.getByRole('button', { name: 'See an example' })).toBeVisible();
});

test('a new batch can be undone', async ({ page }) => {
  await page.goto('/');
  await fill(page, NOTEBOOK);
  await page.getByRole('button', { name: 'Start a new batch' }).click();
  await expect(page.getByLabel('Chicks you bought')).toHaveValue('');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByLabel('Chicks you bought')).toHaveValue('100');
  await page.reload();
  await expect(page.getByLabel('Chicks you bought')).toHaveValue('100');
});

test('the invitation carries the app and none of the numbers', async ({ page, baseURL }) => {
  await page.goto('/');
  await fill(page, { ...NOTEBOOK, 'Price for one bird': '6800' });
  const href = (await page.getByRole('link', { name: 'Send to another farmer' }).getAttribute('href'))!;
  const text = new URL(href).searchParams.get('text')!;
  expect(text).toContain(baseURL!);
  expect(text.replace(baseURL!, '')).not.toMatch(/\d/);
});

test('works offline after the first visit, and leaves Nexus Agri records alone', async ({ page, context }) => {
  await page.addInitScript(() => localStorage.setItem('na:farms', '["old"]'));
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await fill(page, NOTEBOOK);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByLabel('Chicks you bought')).toHaveValue('100');
  expect(await page.evaluate(() => localStorage.getItem('na:farms'))).toBe('["old"]');
});

for (const width of [320, 360, 768, 1024]) {
  test(`fits ${width}px with long numbers and full-size taps`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    await fill(page, { 'Chicks you bought': '10', Chicks: '999999', 'Feed so far': '9999999' });
    await page.getByLabel('Price for one bird').fill('1000000');
    await expect(band(page)).toContainText('₦1,100,000');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.getByLabel('Feed so far').fill('0');
    await expect(band(page)).toContainText('₦100,000');
    await page.getByLabel('Chicks', { exact: true }).fill('999400');
    await expect(band(page)).toContainText('₦99,950');
    const clipped = await page.evaluate(() => [...document.querySelectorAll('.band *')].some((e) => e.getBoundingClientRect().right > e.closest('.band')!.getBoundingClientRect().right));
    expect(clipped).toBe(false);
    for (const el of await page.locator('button, input, a').all()) expect((await el.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  });
}

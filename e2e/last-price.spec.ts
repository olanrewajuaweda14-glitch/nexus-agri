import { expect, test, type Page } from '@playwright/test';
import { mockApi, nav, startSample } from './mocks';

const band = (page: Page) => page.getByRole('region', { name: 'Your last price' });
const fill = async (page: Page, values: Record<string, string>) => {
  for (const [label, v] of Object.entries(values)) await page.getByLabel(label, { exact: true }).fill(v);
};
const NOTEBOOK = { 'Chicks you bought': '100', Died: '4', Chicks: '220000', 'Feed so far': '412800', };
const daysAgo = (n: number) => new Date(Date.now() + 3600_000 - n * 864e5).toISOString().slice(0, 10);

async function open(page: Page) {
  await mockApi(page);
  await startSample(page, 'Home');
  await nav(page, 'Animals');
  await page.getByRole('button', { name: /^Last price/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Last price' })).toBeVisible();
}
async function notebook(page: Page) {
  await open(page);
  await page.getByRole('radio', { name: 'Birds not in the app' }).click();
}

/** The sample farm plus a pen of broilers, put straight into storage. */
async function withBroilers(page: Page, extra: object[] = []) {
  await mockApi(page);
  await startSample(page, 'Home');
  await page.evaluate(([start, day, more]) => {
    const groups = JSON.parse(localStorage.getItem('na:animals')!);
    groups.push({ id: 'pen', species: 'broiler', name: 'Pen B', startDate: start, ageAtStart: 0, startCount: 100, createdAt: `${start}T08:00:00Z` });
    localStorage.setItem('na:animals', JSON.stringify(groups));
    const e = (id: string, x: object) => ({ id, date: day, ...x });
    localStorage.setItem('na:animal-log:pen', JSON.stringify([
      e('1', { kind: 'cost', category: 'animals', amount: 220000 }), e('2', { kind: 'cost', category: 'feed', amount: 412800 }),
      e('3', { kind: 'cost', category: 'other', amount: 45000 }), e('4', { kind: 'died', count: 4 }), ...(more as object[]),
    ]));
  }, [daysAgo(42), daysAgo(3), extra] as const);
  await page.reload();
}

test('a pen’s own records fill in the price; only the offer and feed price are typed', async ({ page }) => {
  await withBroilers(page);
  await nav(page, 'Animals');
  await page.getByRole('button', { name: /Pen B/ }).first().click();
  await page.getByRole('button', { name: "Check a buyer's offer" }).click();
  await expect(page).toHaveURL(/#last-price$/);
  await expect(page.getByRole('radio', { name: 'Pen B' })).toBeChecked();
  await expect(band(page)).toContainText('₦7,100');
  await expect(band(page)).toContainText('for the 96 you have left');

  await fill(page, { 'Price for one bird': '6800' });
  await expect(page.getByText('Selling all 96 at ₦6,800 loses ₦25,000.')).toBeVisible();
  await expect(page.getByLabel('Bags they finish in a week')).not.toHaveValue('');
  await page.getByLabel('Bags they finish in a week').fill('4');
  await fill(page, { 'Price of one bag': '25800' });
  await expect(page.getByRole('list', { name: 'Prices for one bird, highest first' }).getByRole('listitem')).toHaveText([/Next week, at least.*₦7,900/, /Your last price.*₦7,100/, /Offer today.*₦6,800/]);

  await page.reload();
  await expect(band(page)).toContainText('₦7,100');
  await expect(page.getByLabel('Price for one bird')).toHaveValue('6,800');
  // The offer belongs to this pen and doesn't follow to another group.
  await page.getByRole('radio', { name: 'Sample goats' }).click();
  await expect(page.getByLabel('Price for one goat')).toHaveValue('');
  await expect(band(page)).toContainText('₦34,450');
});

test('a sale recorded from the page changes the price', async ({ page }) => {
  await withBroilers(page);
  await page.goto('/#last-price');
  await page.getByRole('button', { name: 'Sold some? Record it' }).click();
  const form = page.getByRole('form', { name: 'Money received' });
  await form.getByLabel('Amount in naira').fill('340000');
  await form.getByRole('radio', { name: 'Animals' }).or(form.getByRole('button', { name: 'Animals' })).first().click();
  await form.getByRole('combobox').selectOption({ label: 'Pen B' });
  await form.getByLabel('How many birds sold').fill('46');
  await form.getByRole('button', { name: /^Save/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Last price' })).toBeVisible();
  await expect(band(page)).toContainText('for the 50 you have left');
  await expect(band(page)).toContainText('₦6,800');
});

test('a running withdrawal period is shown before the offer', async ({ page }) => {
  await withBroilers(page, [{ id: '9', date: daysAgo(1), kind: 'health', product: 'Amprolium', meatDays: 7 }]);
  await page.goto('/#last-price');
  await expect(page.getByRole('alert')).toContainText("Don't sell for meat before");
  await expect(page.getByRole('alert')).toContainText('Amprolium');
});

test('from an empty notebook to an answer, kept after a reload', async ({ page }) => {
  await notebook(page);
  await fill(page, { 'Chicks you bought': '100', Died: '4', Chicks: '220000' });
  await expect(band(page)).toContainText('Still needed: feed so far.');
  await fill(page, { 'Feed so far': '412800' });
  await page.getByLabel('Everything else').fill('45000');
  await expect(band(page)).toContainText('₦7,100');
  await fill(page, { 'Price for one bird': '7500' });
  await expect(page.getByText('Selling all 96 at ₦7,500 leaves you ₦42,200.')).toBeVisible();
  await page.reload();
  await expect(band(page)).toContainText('₦7,100');
  await expect(page.getByLabel('Feed so far')).toHaveValue('412,800');
});

test('some sold, all sold, and more gone than bought', async ({ page }) => {
  await notebook(page);
  await fill(page, { ...NOTEBOOK, 'Sold already': '50' });
  await expect(band(page)).toContainText('Still needed: money received for birds sold.');
  await fill(page, { 'Received for birds sold': '700000' });
  await expect(band(page)).toContainText('Covered');
  await fill(page, { 'Sold already': '96' });
  await expect(band(page)).toContainText('This batch made ₦67,200.');
  await fill(page, { 'Sold already': '97' });
  await expect(page.getByRole('alert')).toContainText('Check the three numbers');
});

test('the example is never saved, and a new batch can be undone', async ({ page }) => {
  await notebook(page);
  await page.getByRole('button', { name: 'See an example' }).click();
  await expect(band(page)).toContainText('This is an example, not your farm.');
  await page.getByLabel('Died', { exact: true }).fill('10');
  await page.getByRole('button', { name: 'Clear and use my numbers' }).click();
  await expect(page.getByLabel('Chicks you bought')).toHaveValue('');
  await fill(page, NOTEBOOK);
  await page.getByRole('button', { name: 'Start a new batch' }).click();
  await expect(page.getByLabel('Chicks you bought')).toHaveValue('');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByLabel('Chicks you bought')).toHaveValue('100');
});

for (const width of [320, 360, 768, 1024, 1280]) {
  test(`fits ${width}px with long numbers`, async ({ page }) => {
    await notebook(page);
    await page.setViewportSize({ width, height: 800 });
    await fill(page, { 'Chicks you bought': '10', Chicks: '999999', 'Feed so far': '9999999' });
    await fill(page, { 'Price for one bird': '1000000' });
    await expect(band(page)).toContainText('₦1,100,000');
    await fill(page, { 'Feed so far': '0', Chicks: '999400' });
    await expect(band(page)).toContainText('₦99,950');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    expect(await page.evaluate(() => [...document.querySelectorAll('.band *')].some((e) => e.getBoundingClientRect().right > e.closest('.band')!.getBoundingClientRect().right))).toBe(false);
  });
}

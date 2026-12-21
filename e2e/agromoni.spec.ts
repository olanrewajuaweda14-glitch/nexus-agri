import { expect, test, type Browser, type Page } from '@playwright/test';
import { mockApi, nav, startSample } from './mocks';

/** These run against the real /api/network on an in-memory database, with two or three people in separate browsers. */

const newPhone = () => `0803${String(Math.floor(Math.random() * 1e7)).padStart(7, '0')}`;
const PASSWORD = 'a good test password';

const errorsOf = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/ERR_FAILED|net::|Failed to load resource/.test(m.text())) errors.push(m.text());
  });
  return errors;
};

async function open(browser: Browser, page?: Page) {
  const p = page ?? (await (await browser.newContext()).newPage());
  await mockApi(p);
  p.on('dialog', (d) => d.accept());
  await p.goto('/#agromoni');
  await p.getByRole('heading', { level: 1, name: 'Agromoni' }).waitFor();
  return p;
}
async function join(p: Page, role: string, name: string, org = '') {
  const phone = newPhone();
  const form = p.getByRole('form', { name: 'Join Agromoni' });
  await form.getByLabel('I am a').selectOption({ label: role });
  await form.getByLabel('Phone number').fill(phone);
  await form.getByLabel(/^Password/).fill(PASSWORD);
  await form.getByLabel('Your name').fill(name);
  if (org) await form.getByLabel(/Business or organisation|Farm or business name/).fill(org);
  await form.getByLabel('State', { exact: true }).selectOption('Oyo');
  await form.getByRole('button', { name: 'Join Agromoni' }).click();
  await expect(p.getByRole('navigation', { name: 'Agromoni' })).toBeVisible();
  return phone;
}
const demo = async (p: Page, role: string) => {
  await p.getByRole('region', { name: 'Demo accounts' }).getByRole('button', { name: role }).click();
  await expect(p.getByRole('navigation', { name: 'Agromoni' })).toBeVisible();
};
const to = (p: Page, view: string) => p.getByRole('navigation', { name: 'Agromoni' }).getByRole('button', { name: view }).click();
const refresh = async (p: Page) => {
  await p.reload();
  await expect(p.getByRole('navigation', { name: 'Agromoni' })).toBeVisible();
};

test('a farmer sells to a buyer, gets paid, and files the sale in the farm records', async ({ page, browser }) => {
  test.slow(); // several people, each in their own browser
  const errors = errorsOf(page);
  const title = `Maize ${newPhone()}`;
  await mockApi(page);
  page.on('dialog', (d) => d.accept());
  await startSample(page, 'Home');
  await nav(page, 'Agromoni');
  await join(page, 'Farmer', 'Ade Test');
  await to(page, 'Market');
  await page.getByRole('button', { name: 'Sell something' }).click();
  const form = page.getByRole('form', { name: 'New listing' });
  await form.getByRole('button', { name: 'Put it on the market' }).click();
  await expect(form.getByRole('alert')).toHaveText('Enter how much.');
  await form.getByLabel(/^Short description/).fill(title);
  await form.getByLabel('How much', { exact: true }).last().fill('20');
  await form.getByLabel('Price for one bag (100 kg)').last().fill('58000');
  await form.getByRole('button', { name: 'Put it on the market' }).click();
  await expect(page.getByRole('list', { name: 'My listings' })).toContainText(title);

  const buyer = await open(browser);
  await join(buyer, 'Produce buyer', 'Bisi Test', 'Bisi Mills');
  await to(buyer, 'Market');
  await buyer.getByRole('listitem').filter({ hasText: title }).getByRole('button', { name: 'Order' }).click();
  const order = buyer.getByRole('form', { name: `Order ${title}` });
  await order.getByLabel('How many bags (100 kg)').last().fill('5');
  await expect(order).toContainText('₦290,000');
  await order.getByRole('button', { name: 'Send the order' }).click();
  const theirs = buyer.getByRole('region', { name: 'Orders under way' }).getByRole('listitem').filter({ hasText: title });
  await expect(theirs).toContainText('Waiting for an answer');
  await expect(theirs.getByRole('link', { name: /Call/ })).toHaveCount(0);

  await to(page, 'Overview');
  await page.getByRole('region', { name: 'Waiting for you' }).getByRole('button', { name: /An order is waiting for your answer/ }).click();
  await page.getByRole('radio', { name: 'My orders' }).click();
  const mine = page.getByRole('listitem').filter({ hasText: title });
  await mine.getByRole('button', { name: 'Accept' }).click();
  await expect(mine.getByRole('link', { name: 'Call Bisi Mills' })).toBeVisible();
  await mine.getByRole('button', { name: 'I have sent it' }).click();
  await expect(mine).toContainText('On the way');

  await refresh(buyer);
  await buyer.getByRole('radio', { name: 'My orders' }).click();
  await theirs.getByRole('button', { name: 'I have received it' }).click();
  await expect(theirs).toContainText('Received');
  await mine.getByRole('button', { name: 'I have been paid' }).click();
  await expect(mine).toContainText('Paid');

  await mine.getByRole('button', { name: 'Add to my records' }).click();
  await expect(mine).toContainText('In your farm records');
  await nav(page, 'Money');
  await expect(page.getByText(new RegExp(`${title}.*Bisi Mills`))).toBeVisible();
  expect(errors).toEqual([]);
  await buyer.context().close();
});

test('a new lender waits for an administrator, then lends to a farmer who shares records', async ({ page, browser }) => {
  test.slow(); // several people, each in their own browser
  const name = `Test Bank ${newPhone()}`;
  const loan = `Loan ${newPhone()}`;
  await open(browser, page);
  await join(page, 'Financial institution', 'Loan Officer', name);
  await expect(page.getByText('An administrator is checking your account.')).toBeVisible();

  const admin = await open(browser);
  await demo(admin, 'Administrator');
  await to(admin, 'Members');
  await admin.getByLabel('Search members').fill(name);
  await admin.getByRole('listitem').filter({ hasText: name }).getByRole('button', { name: 'Approve', exact: true }).click();
  await expect(admin.getByText('Nobody matches.')).toBeVisible();

  await refresh(page);
  await to(page, 'Loans');
  await page.getByRole('button', { name: 'Add a loan' }).click();
  const product = page.getByRole('form', { name: 'New loan' });
  await product.getByLabel('Name', { exact: true }).fill(loan);
  await product.getByLabel('Interest, % a month').last().fill('2');
  await product.getByLabel('Smallest amount').last().fill('100000');
  await product.getByLabel('Largest amount').last().fill('500000');
  await product.getByRole('button', { name: 'Publish the loan' }).click();
  await expect(page.getByRole('region', { name: 'Loans on offer' })).toContainText(loan);

  const farmer = await open(browser);
  await join(farmer, 'Farmer', 'Chidi Test');
  await to(farmer, 'Loans');
  const offer = farmer.getByRole('region', { name: 'Loans on offer' }).getByRole('listitem').filter({ hasText: loan });
  await offer.getByRole('button', { name: 'Apply' }).click();
  await offer.getByLabel('How much').last().fill('200000');
  await offer.getByLabel('Over how many months').last().fill('10');
  await expect(offer).toContainText('You pay back ₦240,000 in all');
  await offer.getByLabel('What it is for').fill('Seed and fertilizer');
  await offer.getByRole('checkbox').check();
  await offer.getByRole('button', { name: 'Send the application' }).click();
  await expect(farmer.getByRole('region', { name: 'My loans' })).toContainText('₦200,000 over 10 months');

  await refresh(page);
  const application = page.getByRole('region', { name: 'Applications' }).getByRole('listitem').filter({ hasText: 'Chidi Test' });
  await application.getByRole('button', { name: 'See the farm records they shared' }).click();
  await expect(application).toContainText('Agromoni has not checked it');
  await application.getByRole('button', { name: 'Make an offer' }).click();
  await application.getByRole('button', { name: 'Send the offer' }).click();
  await expect(application).toContainText('Offer made');
  await refresh(farmer);
  await farmer.getByRole('button', { name: 'Accept the offer' }).click();
  await expect(farmer.getByRole('region', { name: 'My loans' })).toContainText('Offer accepted');
  await admin.context().close();
  await farmer.context().close();
});

test('every role opens every one of its screens, with no sideways scroll on a small phone', async ({ page, browser }) => {
  test.slow();
  const errors = errorsOf(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await open(browser, page);
  for (const role of ['Farmer', 'Produce buyer', 'Input supplier', 'Transport provider', 'Storage provider', 'Financial institution', 'Investor', 'Government agency', 'Administrator']) {
    await demo(page, role);
    const views = page.getByRole('navigation', { name: 'Agromoni' }).getByRole('button');
    for (const label of await views.allTextContents()) {
      await to(page, label);
      await expect(page.getByRole('status', { name: 'Loading' })).toHaveCount(0);
      await expect(page.getByText('This could not be loaded')).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${role}: ${label}`).toBeLessThanOrEqual(0);
    }
    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.getByRole('form', { name: 'Join Agromoni' }).waitFor();
  }
  expect(errors).toEqual([]);
});

test('a partner comes back to Agromoni, Back leaves it, and wrong passwords are refused', async ({ page }) => {
  await mockApi(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Join or sign in' }).click();
  const phone = await join(page, 'Produce buyer', 'Dayo Test');
  await page.goto('about:blank');
  await page.evaluate(() => {});
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: 'Agromoni' })).toBeVisible();
  await to(page, 'Market');
  await expect(page).toHaveURL(/#agromoni\/market$/);
  await page.goBack();
  await expect(page.getByRole('region', { name: 'Waiting for you' })).toBeVisible();
  await to(page, 'My account');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByRole('radio', { name: 'Sign in' }).click();
  const form = page.getByRole('form', { name: 'Sign in to Agromoni' });
  await form.getByLabel('Phone number').fill(phone);
  await form.getByLabel('Password').fill('not the password');
  await form.getByRole('button', { name: 'Sign in' }).click();
  await expect(form.getByRole('alert')).toHaveText('The number or password is not right.');
  await form.getByLabel('Password').fill(PASSWORD);
  await form.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('navigation', { name: 'Agromoni' })).toBeVisible();
});

test('says so plainly when the server has no database', async ({ page }) => {
  await mockApi(page);
  await page.route('**/api/network', (r) => r.fulfill({ status: 503, json: { error: 'network_off', message: 'Agromoni is not switched on for this server yet. It needs a database (DATABASE_URL).' } }));
  await startSample(page, 'Home');
  await nav(page, 'Agromoni');
  await expect(page.getByRole('heading', { name: 'Agromoni is not available' })).toBeVisible();
  await nav(page, 'Money');
  await expect(page.getByRole('heading', { level: 1, name: 'The whole farm' })).toBeVisible();
});

import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { mockApi, nav, openRecord, startSample } from './mocks';

const errorsOf = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/ERR_FAILED|net::|Failed to load resource/.test(m.text())) errors.push(m.text());
  });
  return errors;
};

/** Lagos date `n` days from today (negative for the past), matching the browser's time zone. */
const lagosDay = (n: number) => new Date(Date.now() + 3600_000 + n * 864e5).toISOString().slice(0, 10);
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const short = (iso: string) => { const d = new Date(`${iso}T00:00:00Z`); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; };
const dayDate = (iso: string) => `${DAYS[new Date(`${iso}T00:00:00Z`).getUTCDay()]} ${short(iso)}`;

/** A cowpea field planted `dap` days ago, alone on the phone, opened on its plan. */
async function cowpeaAt(page: Page, dap: number) {
  await page.addInitScript((planted) => {
    localStorage.setItem('na:farms', JSON.stringify([{ id: 'cp', name: 'Cowpea plot', lat: 7.43, lng: 3.93, crop: 'cowpea', plantingDate: planted, maturity: 'medium', sizeHa: 1, water: 'rainfed', createdAt: '' }]));
    localStorage.setItem('na:active', JSON.stringify('cp'));
    sessionStorage.setItem('na:session', '1');
  }, lagosDay(-dap));
  await page.goto('/#plan');
  await page.getByRole('heading', { name: "This week's plan" }).waitFor();
}

test.describe('sprays and the harvest interval', () => {
  test('a spray near harvest holds the harvest until the label says, everywhere a harvest or sale is recorded', async ({ page }) => {
    const errors = errorsOf(page);
    await mockApi(page);
    // Day 66: the harvest window opens on day 70.
    await cowpeaAt(page, 66);
    const safe = lagosDay(6);

    await openRecord(page);
    await page.getByRole('region', { name: 'Record' }).getByRole('button', { name: /^Sprayed a field/ }).click();
    const form = page.getByRole('form', { name: 'Sprayed a field' });
    await form.getByRole('button', { name: 'Save' }).click();
    await expect(form.getByRole('alert')).toHaveText("Write the product's name.");
    await form.getByLabel('Product').fill('Lambda-cyhalothrin');
    await form.getByLabel('Days to wait before harvest').fill('7');
    await form.getByRole('button', { name: 'Yesterday' }).click();
    await form.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('status').filter({ hasText: `Sprayed Cowpea plot. Safe to harvest from ${dayDate(safe)}.` })).toBeVisible();

    await nav(page, 'Plan');
    const banner = page.getByRole('region', { name: `Do not harvest before ${dayDate(safe)}` });
    await expect(banner).toContainText(`Lambda-cyhalothrin sprayed on ${short(lagosDay(-1))}. The label says 7 days.`);
    const sprays = page.getByRole('region', { name: 'Sprays this season' });
    await expect(sprays).toContainText(`Safe from ${dayDate(safe)}`);
    // The late podding spray, open at the top of the plan, warns that its label's wait can hold up picking.
    await expect(page.getByText(`Harvest starts around ${dayDate(lagosDay(4))}. Check the label's days before harvest: a long wait can hold up picking.`)).toBeVisible();
    // The harvest job says why it has to wait.
    await page.getByRole('button', { name: /^Harvest dry pods/ }).click();
    await expect(page.getByText(`Wait until ${dayDate(safe)}: Lambda-cyhalothrin was sprayed on ${short(lagosDay(-1))}.`)).toBeVisible();
    await expect(page.getByText(/Do not use Sniper or any other dichlorvos/)).toBeVisible();

    await nav(page, 'Alerts');
    await expect(page.getByRole('region', { name: 'Needs attention' })).toContainText(`Not safe to harvest yet: wait until ${dayDate(safe)}`);

    // Selling the crop inside the interval warns, without blocking the record.
    await openRecord(page);
    await page.getByRole('region', { name: 'Record' }).getByRole('button', { name: /^Money received/ }).click();
    const sale = page.getByRole('form', { name: 'Money received' });
    await sale.getByRole('radio', { name: 'Crops' }).click();
    await expect(sale.getByRole('note')).toContainText(`not safe to eat or sell before ${dayDate(safe)}`);

    // Deleting the spray lifts the hold.
    await nav(page, 'Plan');
    page.once('dialog', (d) => d.accept());
    await sprays.getByRole('button', { name: `Delete Lambda-cyhalothrin, sprayed ${short(lagosDay(-1))}` }).click();
    await expect(banner).toHaveCount(0);
    await expect(sprays).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('a spray job leads to the spray form, and a spray without label days asks for the label', async ({ page }) => {
    await mockApi(page);
    await cowpeaAt(page, 35);
    await page.getByRole('button', { name: /^Insecticide spray at flower-bud stage/ }).click();
    await page.getByRole('button', { name: 'Record the spray' }).click();
    const form = page.getByRole('form', { name: 'Sprayed a field' });
    await form.getByLabel('Product').fill('Cypermethrin');
    await form.getByLabel('Days to wait before harvest').fill('400');
    await form.getByRole('button', { name: 'Save' }).click();
    await expect(form.getByRole('alert')).toHaveText('Check the days on the label.');
    await form.getByLabel('Days to wait before harvest').fill('');
    await form.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Sprayed Cowpea plot. Read the label for the days to wait before harvest.' })).toBeVisible();
    await nav(page, 'Plan');
    await expect(page.getByRole('region', { name: 'Sprays this season' })).toContainText('No interval entered');
    // Far from harvest: no banner yet.
    await expect(page.getByRole('region', { name: 'Read the label before you harvest' })).toHaveCount(0);
  });
});

test.describe('animal health in the phone calendar', () => {
  test('a flock’s coming health dates download as a calendar file, and each step links to Google Calendar', async ({ page }) => {
    const errors = errorsOf(page);
    await mockApi(page);
    await startSample(page, 'Home');
    await nav(page, 'Animals');

    // Every group at once, from the health panel.
    let download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Put all health dates in my calendar' }).click();
    let file = await download;
    expect(file.suggestedFilename()).toBe('nexus-agri-animal-health.ics');
    let ics = await readFile((await file.path())!, 'utf8');
    expect(ics).toContain('X-WR-CALNAME:Nexus Agri — Animal health');
    expect(ics).toContain('— Sample layers');
    expect(ics).toContain('— Sample goats');
    await expect(page.getByRole('status').filter({ hasText: /^Saved \d+ reminders?\./ })).toContainText('open a group and use Remind me on each step');

    await page.getByRole('button', { name: /^Sample layers \d+ birds,/ }).click();
    const health = page.getByRole('region', { name: 'Health schedule' });
    download = page.waitForEvent('download');
    await health.getByRole('button', { name: 'Put these dates in my calendar' }).click();
    file = await download;
    expect(file.suggestedFilename()).toBe('nexus-agri-sample-layers-health.ics');
    ics = await readFile((await file.path())!, 'utf8');
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics).toContain('UID:sample-layers-ndlay@nexus-agri');
    expect(ics).toContain('RRULE:FREQ=DAILY;INTERVAL=56;');
    expect(ics).not.toContain('— Sample goats');

    const remind = health.getByRole('link', { name: /^Remind me / }).first();
    await expect(remind).toHaveAttribute('href', /^https:\/\/calendar\.google\.com\/calendar\/render\?action=TEMPLATE/);
    expect(errors).toEqual([]);
  });
});

test.describe('prices that cover the costs', () => {
  test('a laying flock shows the cost of a crate and the price per bird that covers what is not yet covered', async ({ page }) => {
    await mockApi(page);
    await startSample(page, 'Home');
    await nav(page, 'Animals');
    await page.getByRole('button', { name: /^Sample layers \d+ birds,/ }).click();
    const prices = page.getByRole('group', { name: 'Prices that cover your costs' });
    // ₦858,000 of feed since the first egg record, over 352 crates; ₦1,908,000 spent less ₦536,000 received, over 298 hens.
    await expect(prices.getByRole('definition').first()).toHaveText('₦2,436');
    await expect(prices).toContainText('Per crate of eggs');
    await expect(prices).toContainText('over 352 crates. Buying the hens not counted.');
    await expect(prices).toContainText('Per bird');
    await expect(prices).toContainText('₦4,605');
    await expect(prices).toContainText("Selling below these prices doesn't cover the costs you have recorded.");
  });

  test('a herd with no weighing shows the price per animal only', async ({ page }) => {
    await mockApi(page);
    await startSample(page, 'Home');
    await nav(page, 'Animals');
    await page.getByRole('button', { name: /^Sample goats \d+ goats,/ }).click();
    const prices = page.getByRole('group', { name: 'Prices that cover your costs' });
    await expect(prices).toContainText('Per goat');
    await expect(prices).toContainText('₦34,445');
    await expect(prices).not.toContainText('Per kg');
    await expect(prices).toContainText("Selling below this price doesn't cover the costs you have recorded.");
  });
});

/** One field of `crop` planted `dap` days ago, alone on the phone, opened on its plan. */
async function fieldAt(page: Page, crop: string, dap: number) {
  await page.addInitScript(([c, planted]) => {
    localStorage.setItem('na:farms', JSON.stringify([{ id: 'f1', name: 'Test plot', lat: 7.43, lng: 3.93, crop: c, plantingDate: planted, maturity: 'medium', sizeHa: 1, water: 'rainfed', createdAt: '' }]));
    localStorage.setItem('na:active', JSON.stringify('f1'));
    sessionStorage.setItem('na:session', '1');
  }, [crop, lagosDay(-dap)] as const);
  await page.goto('/#plan');
  await page.getByRole('heading', { name: "This week's plan" }).waitFor();
}

test.describe('pest count', () => {
  test('the armyworm count checks the early-whorl mark, keeps the count and leads to the mix', async ({ page }) => {
    const errors = errorsOf(page);
    await mockApi(page);
    await fieldAt(page, 'maize', 14);
    await page.getByRole('button', { name: /^Scout for fall armyworm/ }).click();
    await page.getByRole('button', { name: 'Count what you find' }).click();
    const count = page.getByRole('region', { name: 'Fall armyworm count' });
    for (let stop = 1; stop <= 5; stop++) for (let k = 0; k < 2; k++) await count.getByRole('button', { name: `One more at stop ${stop}` }).click();
    await expect(count).toContainText('10 of 50 plants so far, 20%');
    await expect(count.getByText('Act now: 20% of plants have fresh damage')).toBeVisible();
    await expect(count).toContainText('The mark for early whorl is 20%.');

    await count.getByRole('button', { name: 'One fewer at stop 5' }).click();
    await expect(count.getByText('Below the mark: 18% of plants damaged')).toBeVisible();
    await count.getByRole('button', { name: 'Save the count' }).click();
    await expect(count.getByText(`Count saved for ${short(lagosDay(0))}.`)).toBeVisible();
    await expect(count.getByRole('list', { name: 'Earlier counts' })).toContainText('Day 14, 9 of 50 plants');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('na:scout:f1') ?? '[]').length)).toBe(1);
    // Saving does not tick the job off: a ticked weekly job leaves the list, and the result with it.
    await expect(page.getByRole('button', { name: 'Mark "Scout for fall armyworm" as done' })).toBeVisible();

    await count.getByRole('button', { name: 'One more at stop 5' }).click();
    await count.getByRole('button', { name: 'Work out the mix' }).click();
    await expect(page.getByRole('heading', { name: 'Mixing the spray' })).toBeInViewport({ timeout: 3000 });
    expect(errors).toEqual([]);
  });

  test('late whorl uses the 40% mark, and a tomato count is kept without a spray call', async ({ page }) => {
    await mockApi(page);
    await fieldAt(page, 'maize', 38);
    await page.getByRole('button', { name: /^Scout for fall armyworm/ }).click();
    await page.getByRole('button', { name: 'Count what you find' }).click();
    const count = page.getByRole('region', { name: 'Fall armyworm count' });
    for (let stop = 1; stop <= 5; stop++) for (let k = 0; k < 3; k++) await count.getByRole('button', { name: `One more at stop ${stop}` }).click();
    await expect(count.getByText('Below the mark: 30% of plants damaged')).toBeVisible();
    await expect(count).toContainText('The mark for late whorl is 40%.');
    for (let stop = 1; stop <= 5; stop++) await count.getByRole('button', { name: `One more at stop ${stop}` }).click();
    await expect(count.getByText('Act now: 40% of plants have fresh damage')).toBeVisible();
  });

  test('other crops keep the count with no mark', async ({ page }) => {
    await mockApi(page);
    await fieldAt(page, 'tomato', 30);
    await page.getByRole('button', { name: /^Scout for Tuta absoluta/ }).click();
    await page.getByRole('button', { name: 'Count what you find' }).click();
    const count = page.getByRole('region', { name: 'Tuta absoluta count' });
    await count.getByRole('button', { name: 'One more at stop 2' }).click();
    await expect(count.getByText('2% of plants damaged')).toBeVisible();
    await expect(count).toContainText('Kept with today’s date.');
    await expect(count).not.toContainText('mark');
  });
});

test.describe('pest count, cleaned up', () => {
  test('deleting a field removes its counts', async ({ page }) => {
    await mockApi(page);
    await fieldAt(page, 'maize', 14);
    await page.getByRole('button', { name: /^Scout for fall armyworm/ }).click();
    await page.getByRole('button', { name: 'Count what you find' }).click();
    const count = page.getByRole('region', { name: 'Fall armyworm count' });
    await count.getByRole('button', { name: 'One more at stop 1' }).click();
    await count.getByRole('button', { name: 'Save the count' }).click();
    await expect(count.getByText(/^Count saved for /)).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('na:scout:f1'))).not.toBeNull();
    await page.getByRole('button', { name: 'Edit Test plot' }).click();
    page.once('dialog', (dlg) => dlg.accept());
    await page.getByRole('button', { name: 'Delete farm' }).click();
    await expect.poll(() => page.evaluate(() => localStorage.getItem('na:scout:f1'))).toBeNull();
  });
});

test.describe('sale-day plan', () => {
  test('works back from a sale day to booking the chicks, adds the tasks once and saves the reminders', async ({ page }) => {
    const errors = errorsOf(page);
    await mockApi(page);
    await startSample(page, 'Home');
    await nav(page, 'Animals');
    const plan = page.getByRole('region', { name: 'Plan for a sale day' });
    await plan.getByRole('radio', { name: 'Another day' }).click();

    // Ready 3 days before; 7 weeks of growing; chicks booked 12 weeks before they arrive.
    await plan.getByLabel('Sale day', { exact: true }).fill(lagosDay(120));
    const steps = plan.getByRole('list', { name: 'Plan for Sale day' }).getByRole('listitem');
    await expect(steps.first()).toContainText('Now');
    await expect(steps.first()).toContainText('Book 100 day-old chicks');
    await expect(steps.filter({ hasText: 'Chicks arrive' })).toContainText(short(lagosDay(68)));
    await expect(steps.filter({ hasText: 'Switch to broiler finisher' })).toContainText(short(lagosDay(96)));
    await expect(steps.filter({ hasText: 'Ready to sell' })).toContainText(short(lagosDay(117)));
    await expect(steps).toHaveCount(10);
    await expect(plan).toContainText('about 9 bags of starter and 16 bags of finisher (25 kg)');

    await plan.getByRole('button', { name: 'Add these to my tasks' }).click();
    await expect(plan.getByText('Added 10 tasks. They show on Today when they are due.')).toBeVisible();
    await expect(plan.getByRole('button', { name: 'Added to my tasks' })).toBeDisabled();

    const download = page.waitForEvent('download');
    await plan.getByRole('button', { name: 'Put them in my calendar' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('nexus-agri-sale-day.ics');
    const ics = await readFile((await file.path())!, 'utf8');
    expect(ics).toContain('X-WR-CALNAME:Nexus Agri — Sale day');
    expect(ics).toContain('Chicks arrive — Sale day');
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(10);

    // A day too close to grow birds for says so instead of moving the day.
    await plan.getByLabel('Sale day', { exact: true }).fill(lagosDay(30));
    await expect(plan.getByText(/^Too soon for that day: the chicks would have to arrive by /)).toBeVisible();

    // Rams for Eid-el-Kabir: bought lean, the moon date flagged.
    await plan.getByRole('radio', { name: 'Eid-el-Kabir' }).click();
    await plan.getByRole('radio', { name: 'Sheep' }).click();
    await expect(plan.getByRole('list', { name: /^Plan for Eid-el-Kabir \d{4}$/ })).toContainText('Buy 10 lean rams');
    await expect(plan).toContainText('The day depends on the moon');

    await nav(page, 'Today');
    await expect(page.getByText('Book 100 day-old chicks (Sale day)')).toBeVisible();
    expect(errors).toEqual([]);
  });
});

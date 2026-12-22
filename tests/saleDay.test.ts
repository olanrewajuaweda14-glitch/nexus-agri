import { describe, expect, it } from 'vitest';
import { easter, eventDate, salePlan, stepsFor } from '../src/lib/saleDay';

describe('sale-day plan', () => {
  it('works out Easter Sunday', () => {
    expect(easter(2024)).toBe('2024-03-31');
    expect(easter(2025)).toBe('2025-04-20');
    expect(easter(2026)).toBe('2026-04-05');
    expect(easter(2027)).toBe('2027-03-28');
    expect(easter(2038)).toBe('2038-04-25');
  });

  it('knows the fixed days and the expected Eid days', () => {
    expect(eventDate('christmas', 2027)).toBe('2027-12-25');
    expect(eventDate('newyear', 2027)).toBe('2027-01-01');
    expect(eventDate('eid-adha', 2027)).toBe('2027-05-16');
    expect(eventDate('eid-fitr', 2027)).toBe('2027-03-09');
    expect(eventDate('eid-adha', 2040)).toBeNull();
  });

  it('moves to next Christmas when the chicks can no longer arrive in time', () => {
    const r = salePlan({ event: 'christmas', animal: 'broiler', weeks: 7, head: 100, today: '2026-12-21' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.plan.label).toBe('Christmas 2027');
    expect(r.plan.skipped).toMatchObject({ label: 'Christmas 2026', day: '2026-12-25', start: '2026-11-03' });
    const step = (t: string) => r.plan.steps.find((s) => s.title === t)?.date;
    expect(step('Ready to sell')).toBe('2027-12-22'); // three days before
    expect(step('Chicks arrive')).toBe('2027-11-03'); // 7 weeks before that
    expect(step('Book 100 day-old chicks')).toBe('2027-08-11'); // 12 weeks before arrival
    expect(step('Switch to broiler finisher')).toBe('2027-12-01'); // day 28
    expect(step('Newcastle (La Sota) in drinking water')).toBe('2027-11-10'); // day 7
  });

  it('plans for this Christmas while the chicks can still arrive, with booking due now', () => {
    const r = salePlan({ event: 'christmas', animal: 'broiler', weeks: 6, head: 50, today: '2026-10-20' });
    expect(r.ok && r.plan.label).toBe('Christmas 2026');
    if (!r.ok) return;
    expect(r.plan.skipped).toBeUndefined();
    expect(r.plan.steps[0].title).toBe('Book 50 day-old chicks');
    expect(r.plan.steps[0].date < '2026-10-20').toBe(true);
  });

  it('adds up broiler feed in 25 kg bags from the intake table', () => {
    const s = stepsFor('broiler', '2027-12-25', 'Christmas 2027', 7, 100);
    // Starter, weeks 1–4: (25+55+95+135) g × 7 days × 100 birds = 217 kg; finisher, weeks 5–7: (165+190+205) × 7 × 100 = 392 kg.
    expect(s.feed?.starterKg).toBeCloseTo(217);
    expect(s.feed?.finisherKg).toBeCloseTo(392);
    expect(s.feed).toMatchObject({ starterBags: 9, finisherBags: 16 });
  });

  it('gives rams about 90 days of fattening after 14 days to settle, for Eid-el-Kabir', () => {
    const r = salePlan({ event: 'eid-adha', animal: 'sheep', head: 10, today: '2026-12-21' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.plan.expected).toBe(true);
    expect(r.plan.label).toBe('Eid-el-Kabir 2027');
    const step = (t: string) => r.plan.steps.find((s) => s.title === t)?.date;
    expect(step('Buy 10 lean rams')).toBe('2027-01-29');
    expect(step('Start fattening')).toBe('2027-02-12');
    expect(step('Ready to sell')).toBe('2027-05-13');
    expect(r.plan.feed).toBeUndefined();
  });

  it('refuses a day of your own that is too close, instead of moving it', () => {
    const r = salePlan({ event: 'custom', custom: '2027-01-10', animal: 'broiler', weeks: 7, head: 100, today: '2026-12-21' });
    expect(r).toMatchObject({ ok: false, reason: 'too-soon', start: '2026-11-19' });
    expect(salePlan({ event: 'custom', custom: '', animal: 'goat', head: 5, today: '2026-12-21' })).toMatchObject({ ok: false, reason: 'no-date' });
  });
});

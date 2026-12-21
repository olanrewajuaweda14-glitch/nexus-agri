import { describe, expect, it } from 'vitest';
import { CROPS } from '../src/lib/crops';
import { fold, googleCalendarUrl, healthEvents, remindDay, seasonEvents, toIcs, utcStamp, type CalEvent } from '../src/lib/calendar';
import type { AnimalEvent, AnimalGroup } from '../src/lib/livestock';
import { key } from '../src/lib/engine/plan';
import { addDays } from '../src/lib/dates';
import type { Farm } from '../src/lib/types';

const TODAY = '2026-11-23';
const farm: Farm = { id: 'f1', name: 'Back plot, Ibadan', lat: 7.4, lng: 3.9, crop: 'maize', plantingDate: addDays(TODAY, -30), maturity: 'medium', sizeHa: 2, water: 'rainfed', createdAt: '' };
const LAGOS = 3600;

describe('season reminders', () => {
  it('converts farm-local 7 am to UTC', () => {
    expect(utcStamp('2026-11-23', 7, 0, LAGOS)).toBe('20261123T060000Z');
    expect(utcStamp('2026-01-01', 0, 30, LAGOS)).toBe('20251231T233000Z');
  });

  it('lists the jobs still ahead, from today, with amounts for this field', () => {
    const ev = seasonEvents(farm, CROPS.maize, TODAY, new Set());
    const ids = ev.map((e) => e.uid.match(/-([a-z0-9]+)@nexus-agri$/)![1]);
    expect(ids).toEqual(expect.arrayContaining(['topdress', 'weed2', 'harvest', 'faw']));
    expect(ids).not.toContain('basal'); // window 0–14 already closed at day 30
    const topdress = ev.find((e) => e.uid.includes('-topdress@'))!;
    expect(topdress.date).toBe(TODAY); // window 28–42 already open
    expect(topdress.description).toContain('For your 2 ha: 260 kg of urea');
    const faw = ev.find((e) => e.uid.includes('-faw@'))!;
    expect(faw.rrule).toBe(`FREQ=DAILY;INTERVAL=7;UNTIL=${addDays(farm.plantingDate, 55).replace(/-/g, '')}T235959Z`);
    expect(ev.map((e) => e.date)).toEqual([...ev.map((e) => e.date)].sort());
  });

  it('skips jobs already ticked off', () => {
    const ev = seasonEvents(farm, CROPS.maize, TODAY, new Set([key(farm, 'topdress')]));
    expect(ev.some((e) => e.uid.includes('-topdress@'))).toBe(false);
  });

  it('writes a valid calendar file: CRLF, folded lines, escaped text, one alarm per event', () => {
    const ev = seasonEvents(farm, CROPS.maize, TODAY, new Set());
    const ics = toIcs(ev, 'Nexus Agri — Back plot, Ibadan', LAGOS, new Date('2026-11-23T10:00:00Z'));
    const lines = ics.split('\r\n');
    expect(ics.endsWith('\r\n')).toBe(true);
    expect(ics.replace(/\r\n/g, '')).not.toContain('\n');
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    const enc = new TextEncoder();
    for (const l of lines) expect(enc.encode(l).length).toBeLessThanOrEqual(75);
    const count = (s: string) => lines.filter((l) => l === s).length;
    expect(count('BEGIN:VEVENT')).toBe(ev.length);
    expect(count('END:VEVENT')).toBe(ev.length);
    expect(count('BEGIN:VALARM')).toBe(ev.length);
    // Unfolded, the summary keeps its comma escaped.
    const unfolded = ics.replace(/\r\n /g, '');
    expect(unfolded).toContain('SUMMARY:Top-dress with urea — Back plot\\, Ibadan');
    expect(unfolded).toContain(`DTSTART:${utcStamp(TODAY, 7, 0, LAGOS)}`);
    expect(unfolded).toContain('DTSTAMP:20261123T100000Z');
  });

  it('folds multi-byte text without splitting characters', () => {
    const long = 'DESCRIPTION:' + '₦250,000 for urea — '.repeat(10);
    const folded = fold(long);
    expect(folded.replace(/\r\n /g, '')).toBe(long);
    for (const l of folded.split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
  });

  it('builds a pre-filled Google Calendar link', () => {
    const url = new URL(googleCalendarUrl({ date: TODAY, title: 'Top-dress with urea', description: '130 kg/ha', rrule: 'FREQ=DAILY;INTERVAL=7;UNTIL=20261201T235959Z' }, LAGOS));
    expect(url.origin + url.pathname).toBe('https://calendar.google.com/calendar/render');
    expect(url.searchParams.get('action')).toBe('TEMPLATE');
    expect(url.searchParams.get('dates')).toBe('20261123T060000Z/20261123T063000Z');
    expect(url.searchParams.get('recur')).toBe('RRULE:FREQ=DAILY;INTERVAL=7;UNTIL=20261201T235959Z');
  });
});

describe('animal health reminders', () => {
  const T = '2026-11-23';
  const broilers: AnimalGroup = { id: 'B', species: 'broiler', name: 'Broilers', startDate: addDays(T, -8), ageAtStart: 0, startCount: 200, createdAt: '' };
  const byStep = (events: CalEvent[]) => Object.fromEntries(events.map((e) => [e.uid.replace(/@nexus-agri$/, ''), e]));

  it('turns a batch of chicks into dated vaccine reminders, in order', () => {
    // Day 8: the first Newcastle dose (days 7–14) is due; Gumboro (days 12–16) comes next.
    const ev = healthEvents([{ group: broilers, events: [] }], T);
    expect(ev.map((e) => e.date)).toEqual([...ev.map((e) => e.date)].sort());
    const s = byStep(ev);
    expect(Object.keys(s)).toEqual(['B-nd1', 'B-ibd1', 'B-cocci', 'B-ibd2', 'B-nd2']);
    // Already due: rings tomorrow morning instead of at a 7 am that has passed.
    expect(s['B-nd1'].date).toBe(addDays(T, 1));
    expect(s['B-nd1'].title).toBe('Newcastle (La Sota) in drinking water — Broilers');
    expect(s['B-nd1'].description).toContain('Due 22 Nov to 29 Nov.');
    expect(s['B-ibd1'].date).toBe(addDays(T, 4));
    expect(s['B-ibd1'].description).toContain('Timing varies by product: check with your vet.');
    expect(s['B-ibd1'].description).toContain('Mark it done in Nexus Agri when you give it.');
    expect(s['B-ibd1'].rrule).toBeUndefined();
  });

  it('leaves out steps already done, closed groups and groups with no animals left', () => {
    const done: AnimalEvent[] = [{ id: 'h', date: addDays(T, -1), kind: 'health', stepId: 'nd1' }];
    expect(healthEvents([{ group: broilers, events: done }], T).some((e) => e.uid.startsWith('B-nd1'))).toBe(false);
    expect(healthEvents([{ group: { ...broilers, closed: true }, events: [] }], T)).toEqual([]);
    const sold: AnimalEvent[] = [{ id: 's', date: T, kind: 'sold', count: 200 }];
    expect(healthEvents([{ group: broilers, events: sold }], T)).toEqual([]);
  });

  it('repeats a step for a year at most, and stops at the age it stops at', () => {
    const layers: AnimalGroup = { id: 'L', species: 'layer', name: 'Layers', startDate: addDays(T, -10), ageAtStart: 0, startCount: 100, createdAt: '' };
    const worms = byStep(healthEvents([{ group: layers, events: [] }], T))['L-worms'];
    expect(worms.date).toBe(addDays(T, 46));
    expect(worms.rrule).toBe(`FREQ=DAILY;INTERVAL=90;UNTIL=${addDays(T, 365).replace(/-/g, '')}T235959Z`);
    expect(worms.description).toContain('Repeats every 90 days.');

    // Catfish 78 days old: sorting is late (rings tomorrow) and stops at 150 days of age.
    const pond: AnimalGroup = { id: 'P', species: 'catfish', name: 'Pond 1', startDate: addDays(T, -50), ageAtStart: 28, startCount: 1000, createdAt: '' };
    const sort = byStep(healthEvents([{ group: pond, events: [] }], T))['P-sort'];
    expect(sort.date).toBe(addDays(T, 1));
    expect(sort.description).toContain('Was due by');
    expect(sort.rrule).toBe(`FREQ=DAILY;INTERVAL=21;UNTIL=${addDays(T, 72).replace(/-/g, '')}T235959Z`);

    const ics = toIcs([worms, sort], 'Nexus Agri — Animal health', LAGOS, new Date('2026-11-23T10:00:00Z'));
    expect(ics).toContain('RRULE:FREQ=DAILY;INTERVAL=90;');
    expect(ics).toContain(`DTSTART:${utcStamp(addDays(T, 46), 7, 0, LAGOS)}`);
  });

  it('rings a coming step on its first day and a due one tomorrow', () => {
    expect(remindDay('2026-11-30', T)).toBe('2026-11-30');
    expect(remindDay(T, T)).toBe('2026-11-24');
    expect(remindDay('2026-11-01', T)).toBe('2026-11-24');
  });
});

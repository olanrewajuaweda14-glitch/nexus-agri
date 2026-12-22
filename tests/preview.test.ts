import { describe, expect, it } from 'vitest';
import { CROPS } from '../src/lib/crops';
import { bagsFor, doseForFarm } from '../src/lib/engine/plan';
import { seasonWeeks, weekPreview } from '../src/lib/engine/preview';

describe('landing page preview', () => {
  it('lists the jobs that fall in the week, with the fertilizer amount for a hectare', () => {
    const p = weekPreview(CROPS.maize, 5);
    expect(p.dap).toBe(35);
    expect(p.stage).toBe('Rapid growth');
    expect(p.jobs.map((j) => j.id)).toEqual(['faw', 'topdress', 'weed2']);
    expect(p.jobs.find((j) => j.id === 'topdress')).toMatchObject({ days: '28–42', amount: '130 kg a hectare: 2¾ bags' });
    expect(p.jobs[0].days).toBe('Weekly');
    expect(p.next).toBeNull();
  });

  it('starts with the basal fertilizer in the week of planting', () => {
    const p = weekPreview(CROPS.maize, 0);
    expect(p.jobs[0]).toMatchObject({ id: 'basal', amount: '400 kg a hectare: 8 bags' });
  });

  it('points to the next job in a quiet week', () => {
    const p = weekPreview(CROPS.maize, 9);
    expect(p.jobs).toEqual([]);
    expect(p.next).toEqual({ title: 'Harvest', inDays: 110 - 63 });
  });

  it('covers every crop up to the end of its harvest window', () => {
    for (const crop of Object.values(CROPS)) {
      const weeks = seasonWeeks(crop);
      expect(weeks * 7, crop.id).toBeGreaterThanOrEqual(Math.max(...crop.tasks.map((t) => t.toDap)));
      for (let w = 0; w <= weeks; w++) {
        const p = weekPreview(crop, w);
        expect(p.jobs.length > 0 || p.next !== null || w * 7 > Math.max(...crop.tasks.map((t) => t.fromDap)), `${crop.id} week ${w}`).toBe(true);
      }
    }
  });

  it('rounds bags up to the nearest quarter, as the plan does', () => {
    expect(bagsFor(130)).toEqual({ bags: 2.75, text: '2¾' });
    expect(bagsFor(10)).toEqual({ bags: 0.25, text: '¼' });
    expect(doseForFarm({ product: 'urea', kgPerHa: 130 }, 2)).toBe('For your 2 ha: 260 kg of urea — 5¼ bags (50 kg).');
  });
});

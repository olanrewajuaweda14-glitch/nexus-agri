import { describe, expect, it } from 'vitest';
import { CROPS, scaledCrop } from '../src/lib/crops';
import { markFor, pct, scoutWhat, seasonCounts, shareOf, trend, upsertCount, verdict, type ScoutCount } from '../src/lib/scout';

const maize = CROPS.maize;
const count = (date: string, stops: number[], taskId = 'faw', id = date): ScoutCount => ({ id, taskId, date, dap: 0, stops });

describe('pest count', () => {
  it('works out the share from five stops of ten plants', () => {
    expect(shareOf([2, 1, 3, 0, 4])).toBe(0.2);
    expect(pct(shareOf([1, 0, 0, 0, 0]))).toBe(2);
    expect(shareOf([])).toBe(0);
  });

  it('uses 20% in early whorl and 40% in late whorl for maize armyworm', () => {
    expect(markFor(maize, 'faw', 10)).toMatchObject({ share: 0.2, stage: 'early whorl' });
    expect(markFor(maize, 'faw', 24)).toMatchObject({ share: 0.2 });
    expect(markFor(maize, 'faw', 25)).toMatchObject({ share: 0.4, stage: 'late whorl' });
    expect(markFor(maize, 'faw', 54)).toMatchObject({ share: 0.4 });
    expect(markFor(maize, 'faw', 55)).toBeNull(); // tasselling: no mark
    expect(markFor(maize, 'faw', -3)).toBeNull();
  });

  it('moves the stage marks with an early or late variety', () => {
    const early = scaledCrop('maize', 'early');
    const v6 = early.stages[2].startDap;
    expect(v6).toBeLessThan(25);
    expect(markFor(early, 'faw', v6 - 1)?.share).toBe(0.2);
    expect(markFor(early, 'faw', v6)?.share).toBe(0.4);
  });

  it('says act at or above the mark and wait below it', () => {
    expect(verdict(maize, 'faw', 14, [2, 2, 2, 2, 2]).kind).toBe('act'); // 20% at the early mark
    expect(verdict(maize, 'faw', 14, [2, 2, 2, 2, 1]).kind).toBe('wait');
    expect(verdict(maize, 'faw', 35, [3, 3, 3, 3, 3]).kind).toBe('wait'); // 30% is under the late mark
    expect(verdict(maize, 'faw', 35, [4, 4, 4, 4, 4]).kind).toBe('act');
    expect(verdict(maize, 'faw', 70, [9, 9, 9, 9, 9]).kind).toBe('late');
  });

  it('keeps other crops’ counts without a verdict', () => {
    expect(verdict(CROPS.tomato, 'tuta', 30, [5, 5, 5, 5, 5]).kind).toBe('record');
    expect(scoutWhat('tomato', 'tuta')?.pest).toBe('Tuta absoluta');
    expect(scoutWhat('maize', 'weed1')).toBeNull();
  });

  it('every scouting job in the crop table has words for what to count', () => {
    for (const c of Object.values(CROPS)) {
      for (const t of c.tasks.filter((x) => x.kind === 'scout')) expect(scoutWhat(c.id, t.id), `${c.id}:${t.id}`).not.toBeNull();
    }
  });

  it('keeps one count per job per day and lists this season’s, newest first', () => {
    let all: ScoutCount[] = [];
    all = upsertCount(all, count('2026-07-01', [1, 0, 0, 0, 0]));
    all = upsertCount(all, count('2026-07-08', [3, 3, 3, 3, 3]));
    all = upsertCount(all, count('2026-07-08', [2, 2, 2, 2, 2], 'faw', 'recount'));
    all = upsertCount(all, count('2026-03-01', [9, 9, 9, 9, 9])); // last season
    all = upsertCount(all, count('2026-07-08', [1, 1, 1, 1, 1], 'other'));
    const season = seasonCounts(all, 'faw', '2026-06-20');
    expect(season.map((c) => c.id)).toEqual(['recount', '2026-07-01']);
    expect(trend(season)).toEqual({ dir: 'up', from: 2 });
    expect(trend(season.slice(0, 1))).toBeNull();
  });
});

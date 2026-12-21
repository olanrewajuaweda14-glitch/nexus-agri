import type { WeatherBundle } from '../lib/types';
import type { SprayOutlook } from '../lib/engine/spray';
import { formatWindow } from '../lib/engine/plan';
import { hourLabel } from '../lib/dates';
import { wmo } from '../lib/format';

/**
 * Today at the field, hour by hour. Each cell of the strip is one daylight
 * hour, filled by the spray forecast for that hour; the mark is the time now.
 * Every value on it comes from the forecast, nothing is decoration.
 */

type Cell = { hr: number; status: 'good' | 'fair' | 'no' | 'past' };

const FILL: Record<Cell['status'], string> = {
  good: 'bg-field',
  fair: 'bg-field-tint ring-1 ring-inset ring-field',
  no: 'bg-line-2',
  past: 'bg-panel',
};

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export function DayStrip({ weather, spray, today, nowIso, standalone = false }: { weather: WeatherBundle; spray: SprayOutlook; today: string; nowIso: string; standalone?: boolean }) {
  const h = weather.hourly;
  const nowHour = nowIso.slice(0, 13);
  const found = h.time.findIndex((t) => t.slice(0, 13) >= nowHour);
  const iNow = found < 0 ? Math.max(0, h.time.length - 1) : found;
  const todayIdx = h.time.map((t, i) => [t, i] as const).filter(([t]) => t.startsWith(today));
  const daylight = todayIdx.filter(([, i]) => h.isDay[i] === 1);
  const dayStart = daylight.length ? Number(daylight[0][0].slice(11, 13)) : 6;
  const dayEnd = daylight.length ? Number(daylight[daylight.length - 1][0].slice(11, 13)) + 1 : 19;
  const span = Math.max(1, dayEnd - dayStart);
  const localHour = Number(nowIso.slice(11, 13)) + Number(nowIso.slice(14, 16)) / 60;
  const isDay = h.isDay[iNow] === 1;
  const raining = (h.precip[iNow] ?? 0) >= 0.2 || (h.precipProb[iNow] ?? 0) >= 60;
  const di = weather.daily.time.indexOf(today);
  const code = weather.daily.code[di] ?? null;

  const sprayByHour = new Map(spray.hours.map((s) => [s.time.slice(0, 13), s]));
  const cells: Cell[] = Array.from({ length: span }, (_, k) => {
    const hr = dayStart + k;
    const s = sprayByHour.get(`${today}T${String(hr).padStart(2, '0')}`);
    if (hr + 1 <= localHour) return { hr, status: 'past' };
    return { hr, status: s?.status === 'good' || s?.status === 'fair' ? s.status : 'no' };
  });
  const nowF = Math.max(0, Math.min(1, (localHour - dayStart) / span));
  const ticks = [dayStart, 9, 12, 15, dayEnd].filter((hr, i, all) => all.indexOf(hr) === i && hr >= dayStart && hr <= dayEnd && (hr === dayStart || hr === dayEnd || (hr - dayStart >= 2 && dayEnd - hr >= 2)));

  const nowSpray = spray.hours[0];
  const verdict = !isDay
    ? { tone: 'no' as const, text: spray.next ? `Dark now. Next spray window ${lower(formatWindow(spray.next, today))}` : 'Dark now. No safe spray window in the next 3 days', next: undefined as string | undefined }
    : nowSpray?.status === 'good'
      ? { tone: 'good' as const, text: 'Good hour to spray', next: spray.windows[0] ? `Window runs ${lower(formatWindow(spray.windows[0], today)).replace(/^today /, '')}` : undefined }
      : nowSpray?.status === 'fair'
        ? { tone: 'fair' as const, text: `Spraying possible: ${nowSpray.reasons.join(', ')}`, next: undefined }
        : { tone: 'bad' as const, text: `Don't spray now: ${nowSpray?.reasons.filter((r) => r !== 'dark').join(', ') || 'conditions unsafe'}`, next: spray.next ? `Next window ${lower(formatWindow(spray.next, today))}` : 'No safe window in 3 days' };
  const temp = h.temp[iNow];

  return (
    <div className={`bg-paper ${standalone ? 'rounded-[var(--radius-card)] border border-line' : ''}`}>
      <div className="flex items-start justify-between gap-4 px-4 pt-4">
        <div className="min-w-0">
          <p className="flex items-baseline gap-1">
            <span className="num text-figure">{temp != null ? Math.round(temp) : '–'}</span>
            <span className="text-lead text-ink-2">°C</span>
          </p>
          <p className="mt-1 text-label font-medium">{raining ? 'Raining now' : wmo(code)}</p>
        </div>
        <dl className="grid shrink-0 grid-cols-[auto_auto] gap-x-3 gap-y-0.5 text-right text-caption text-ink-2">
          <dt>Wind</dt>
          <dd className="num text-ink">{Math.round(h.wind[iNow] ?? 0)} km/h</dd>
          <dt>Humidity</dt>
          <dd className="num text-ink">{Math.round(h.rh[iNow] ?? 0)}%</dd>
          <dt>Rain today</dt>
          <dd className="num text-ink">{(weather.daily.precip[di] ?? 0).toFixed(1)} mm</dd>
        </dl>
      </div>

      <figure className="px-4 pb-3 pt-4">
        <figcaption className="sr-only">Spray forecast for each daylight hour today</figcaption>
        <div className="relative">
          <ol className="flex gap-0.5" aria-label="Spray forecast by hour">
            {cells.map((c) => (
              <li
                key={c.hr}
                className={`h-6 flex-1 first:rounded-l-[var(--radius-field)] last:rounded-r-[var(--radius-field)] ${FILL[c.status]}`}
                title={`${hourLabel(`${today}T${String(c.hr).padStart(2, '0')}`)}: ${c.status === 'good' ? 'good to spray' : c.status === 'fair' ? 'spraying possible' : c.status === 'past' ? 'gone' : 'not safe'}`}
              >
                <span className="sr-only">
                  {hourLabel(`${today}T${String(c.hr).padStart(2, '0')}`)}: {c.status === 'good' ? 'good to spray' : c.status === 'fair' ? 'spraying possible' : c.status === 'past' ? 'gone' : 'not safe'}
                </span>
              </li>
            ))}
          </ol>
          {isDay && (
            <span className="pointer-events-none absolute -top-1.5 bottom-[-6px] w-0.5 -translate-x-1/2 rounded-full bg-ink" style={{ left: `${nowF * 100}%` }} aria-hidden />
          )}
        </div>
        <div className="relative mt-1.5 h-4 text-caption text-ink-3" aria-hidden>
          {ticks.map((hr) => (
            <span key={hr} className="num absolute -translate-x-1/2 first:translate-x-0 last:-translate-x-full" style={{ left: `${((hr - dayStart) / span) * 100}%` }}>
              {hourLabel(`${today}T${String(hr).padStart(2, '0')}`).replace(' ', '')}
            </span>
          ))}
        </div>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-caption text-ink-2" aria-hidden>
          <li className="inline-flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-sm bg-field" />Good to spray</li>
          <li className="inline-flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-sm bg-field-tint ring-1 ring-inset ring-field" />Possible</li>
          <li className="inline-flex items-center gap-1.5"><span className="h-2.5 w-4 rounded-sm bg-line-2" />Not safe</li>
        </ul>
      </figure>

      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 border-t border-line-2 px-4 py-2.5 text-label font-medium" role="status">
        <span className={`h-2 w-2 shrink-0 rounded-full ${verdict.tone === 'good' ? 'bg-field' : verdict.tone === 'fair' ? 'bg-field-tint ring-1 ring-field' : verdict.tone === 'bad' ? 'bg-danger' : 'bg-control'}`} aria-hidden />
        <span className="min-w-0 flex-1">{verdict.text}</span>
        {verdict.next && <span className="w-full pl-4 text-caption font-normal text-ink-2 sm:ml-auto sm:w-auto sm:pl-0">{verdict.next}</span>}
      </div>
    </div>
  );
}

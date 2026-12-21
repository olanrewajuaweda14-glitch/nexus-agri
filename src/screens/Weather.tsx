import type { Insights } from '../lib/useInsights';
import type { Farm } from '../lib/types';
import { SprayMix } from '../components/SprayMix';
import { farmNow } from '../lib/useInsights';
import { shortDate } from '../lib/dates';
import { ago, wmo } from '../lib/format';
import { formatWindow } from '../lib/engine/plan';
import { mainBlocker } from '../lib/engine/spray';
import { ForecastRows, MonthlyRain, SprayStrip } from '../components/charts';
import { DayStrip } from '../components/DayStrip';
import { ErrorNote, Section, Skeleton, SourceTag, Stat } from '../components/ui';

export function Weather({ farm, ins }: { farm: Farm; ins: Insights }) {
  const { weather, climate, derived, today } = ins;
  const w = ins.forecast;

  if (!w) {
    return weather.status === 'error' || weather.data ? (
      <div className="space-y-8">
        <ErrorNote
          title={weather.data ? 'Saved forecast is out of date' : 'Weather unavailable'}
          detail={weather.data ? 'The forecast saved on this phone no longer covers today. Refresh when you have signal.' : weather.error}
          onRetry={ins.refresh}
        />
        <Section title="Mixing the spray" id="mix">
          <SprayMix farm={farm} />
        </Section>
      </div>
    ) : (
      <div className="space-y-4">
        <Skeleton className="h-24" />
        <Skeleton className="h-48" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  const nowIso = farmNow(w);
  const spray = derived.spray;
  const blocker = spray ? mainBlocker(spray.hours) : null;
  const month = Number(today.slice(5, 7)) - 1;

  return (
    <div className="space-y-8">
      {spray && <DayStrip weather={w} spray={spray} today={today} nowIso={nowIso} standalone />}

      {spray && (
        <Section title="Spray windows" id="spray" aside="next 72 h">
          <div className="card space-y-4 p-4">
            <p className="text-body">
              {spray.next ? (
                <>
                  Best next window: <b className="font-medium">{formatWindow(spray.next, today)}</b>
                  {spray.windows.length > 1 && <span className="text-ink-2">, {spray.windows.length - 1} more in the next 3 days</span>}
                </>
              ) : (
                <>No safe window in the next 3 days{blocker ? <> — mainly <b className="font-medium">{blocker}</b></> : null}.</>
              )}
            </p>
            <SprayStrip hours={spray.hours} />
            <details className="text-label text-ink-2">
              <summary className="cursor-pointer font-medium text-ink">What counts as a safe hour?</summary>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                <li>Wind 3–15 km/h. Dead calm is not safe: temperature inversions carry fine spray droplets off-target.</li>
                <li>No rain that hour or in the 4 hours after, so the product dries onto the leaf.</li>
                <li>Below 30 °C and above 40% humidity, so droplets do not evaporate before landing.</li>
                <li>Daylight only.</li>
              </ul>
              <p className="mt-2">Always follow the product label if it is stricter.</p>
            </details>
          </div>
        </Section>
      )}

      <Section title="Mixing the spray" id="mix">
        <SprayMix farm={farm} />
      </Section>

      <Section title="8-day forecast" id="forecast">
        <ForecastRows weather={w} today={today} label={wmo} />
        <p className="text-caption text-ink-3">Bar strength shows the chance of rain. Temperature bars share one scale across the week. Daily water loss (ET₀) feeds the water balance on the Field tab.</p>
      </Section>

      <Section title="Rainfall against normal" id="climate">
        {climate.data ? (
          <div className="card space-y-5 p-4">
            <div className="grid grid-cols-2 gap-6">
              <Stat label={`30 days to ${shortDate(climate.data.windowEnd)}`} value={climate.data.last30Mm} unit="mm" tone="water" />
              <Stat
                label={`${climate.data.years.length}-year average`}
                value={climate.data.last30NormalMm}
                unit="mm"
                note={climate.data.last30NormalMm > 0 ? `${Math.round((climate.data.last30Mm / climate.data.last30NormalMm) * 100)}% of normal` : 'dry season — little rain is normal'}
              />
            </div>
            <div>
              <div className="stat-label mb-2">Average rain by month, mm ({climate.data.years[0]}–{climate.data.years[climate.data.years.length - 1]})</div>
              <MonthlyRain normals={climate.data.monthlyNormalMm} month={month} />
            </div>
            <p className="text-caption text-ink-3">Reanalysis data runs about 5 days behind, so the window ends {shortDate(climate.data.windowEnd)}.</p>
          </div>
        ) : climate.status === 'error' ? (
          <ErrorNote title="Historical rainfall unavailable" detail={climate.error} />
        ) : (
          <Skeleton className="h-56" />
        )}
      </Section>

      <div className="flex flex-wrap items-center gap-2 text-caption text-ink-3">
        <SourceTag>Open-Meteo forecast (best-match models)</SourceTag>
        <SourceTag>ERA5 reanalysis</SourceTag>
        <span>Updated {ago(weather.savedAt)}, grid point {w.lat.toFixed(2)}, {w.lng.toFixed(2)}</span>
      </div>
    </div>
  );
}

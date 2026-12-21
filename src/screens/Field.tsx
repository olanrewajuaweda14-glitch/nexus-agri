import { useState } from 'react';
import { Flask as FlaskConical } from '../components/icons';
import type { Farm, SoilSummary } from '../lib/types';
import type { Insights } from '../lib/useInsights';
import { textureClass } from '../lib/engine/soil';
import { relativeDay } from '../lib/dates';
import { useNav } from '../lib/nav';
import { WaterLog } from '../components/WaterLog';
import { RootZoneTank, WaterChart } from '../components/charts';
import { ErrorNote, Section, Skeleton, SourceTag, Stat } from '../components/ui';

export function Field({ farm, ins, onUpdateFarm }: { farm: Farm; ins: Insights; onUpdateFarm: (patch: Partial<Farm>) => void }) {
  const nav = useNav();
  const { derived, soil, soilSummary, limits, findings, crop, stage, today } = ins;
  const water = derived.water;
  const hasLab = !!farm.labSoil && Object.values(farm.labSoil).some((v) => v != null);

  return (
    <div className="space-y-10">
      <Section title="Water in the root zone" id="water">
        {!water ? (
          ins.weather.status === 'error' || ins.weather.data ? (
            <ErrorNote title="The water balance needs a current forecast" detail={ins.weather.error ?? 'The forecast saved on this phone no longer covers today.'} onRetry={ins.refresh} />
          ) : (
            <Skeleton className="h-72" />
          )
        ) : (
          <div className="card space-y-5 p-4">
            {farm.crop === 'rice' && farm.water === 'irrigated' && (
              <p className="rounded-lg bg-water-tint px-3 py-2 text-label">For flooded paddy rice, keep 2–5 cm of standing water. This balance applies to upland or rainfed rice.</p>
            )}
            <div className="flex items-center gap-4">
            <RootZoneTank available={water.availableNow} stressAt={1 - crop.p} rootCm={stage.rootDepthM * 100} />
            <div className="grid flex-1 grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
              <Stat
                label="Available water"
                value={Math.round(water.availableNow * 100)}
                unit="%"
                tone={water.stressedNow ? 'danger' : water.availableNow < 1 - crop.p + 0.1 ? 'warning' : 'water'}
                note={water.stressedNow ? 'below stress line' : `stress below ${Math.round((1 - crop.p) * 100)}%`}
              />
              <Stat label="Short of full" value={Math.round(water.depletionNow)} unit="mm" note={`of ${Math.round(water.tawNow)} mm the roots can reach`} />
              <Stat label="Crop use, next 7 d" value={Math.round(water.etcNext7)} unit="mm" note={`Kc ${stage.kc.toFixed(2)} × ET₀`} />
              <Stat label="Useful rain, next 7 d" value={Math.round(water.rainNext7)} unit="mm" tone="water" note="weighted by chance" />
            </div>
            </div>
            <WaterChart water={water} />
            <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-caption text-ink-2">
              <Key swatch="bg-water-tint border border-water" label="Water the roots can use" />
              <span className="inline-flex items-center gap-1.5"><svg width="16" height="4" aria-hidden><line x1="0" y1="2" x2="16" y2="2" stroke="var(--color-danger)" strokeWidth="2" strokeDasharray="4 3" /></svg>Stress line — crop slows below this</span>
              <Key swatch="bg-water" label="Daily rain" />
              {ins.waterLog.some((e) => e.kind === 'irrigation') && <Key swatch="bg-field" label="Irrigation (your log)" />}
            </div>
            <p className="text-label text-ink-2">
              {water.stressedNow
                ? `The crop is already under water stress.`
                : water.stressDate
                  ? `At this rate the crop reaches the stress line ${relativeDay(water.stressDate, today)}.`
                  : `No water stress expected in the next 7 days.`}{' '}
              Roots now reach about {Math.round(stage.rootDepthM * 100)} cm; this soil holds {limits.awcMmPerM} mm of usable water per metre.
            </p>
            <details className="text-label text-ink-2">
              <summary className="cursor-pointer font-medium text-ink">How this is worked out</summary>
              <p className="mt-2">
                A daily soil-water balance (FAO Irrigation Paper 56). Each day the crop uses ET₀ × Kc from the weather model, and rain over 2 mm refills the root zone.
                It starts 30 days ago from {water.initialisedFromModel ? 'the weather model’s soil moisture' : 'an assumed half-full profile'} and runs 7 days ahead on the forecast, weighting forecast rain by its probability.
                Water-holding limits come from {limits.estimated ? 'typical sandy-loam values' : 'your soil’s sand, clay and organic carbon (Saxton & Rawls 2006)'}.
              </p>
              <p className="mt-2">Rain-gauge readings you log replace the model's rain for that day, and irrigation you log is added; "watered fully" refills the root zone.</p>
            </details>
            <WaterLog entries={ins.waterLog} onChange={ins.setWaterLog} today={today} sizeHa={farm.sizeHa} />
          </div>
        )}
      </Section>

      <Section title="Soil" id="soil" aside={hasLab ? 'lab results + SoilGrids' : 'SoilGrids estimate, 0–30 cm'}>
        {soil.status === 'loading' && !soil.data ? (
          <Skeleton className="h-48" />
        ) : (
          <div className="space-y-4">
            {soil.status === 'error' && !soil.data && (
              <ErrorNote title="SoilGrids estimate unavailable" detail={`${soil.error} You can still enter lab results below.`} onRetry={ins.refresh} />
            )}
            <div className="card grid grid-cols-2 gap-x-6 gap-y-5 p-4 sm:grid-cols-3">
              <Stat label="pH (water)" value={soilSummary.ph ?? '–'} decimals={1} note={`${crop.name} likes ${crop.phRange[0]}–${crop.phRange[1]}`} />
              <Stat label="Texture" value={<span className="font-sans text-lead">{textureClass(soilSummary.sandPct, soilSummary.clayPct)}</span>} note={soilSummary.sandPct != null ? `${soilSummary.sandPct}% sand, ${soilSummary.clayPct}% clay` : undefined} />
              <Stat label="Organic carbon" value={soilSummary.socGKg != null ? soilSummary.socGKg / 10 : '–'} decimals={2} unit="%" />
              <Stat label="Total nitrogen" value={soilSummary.nitrogenGKg ?? '–'} decimals={2} unit="g/kg" />
              <Stat label="CEC" value={soilSummary.cecCmolKg ?? '–'} decimals={1} unit="cmol/kg" note="nutrient-holding capacity" />
              <Stat label="Usable water" value={limits.awcMmPerM} unit="mm/m" note={limits.estimated ? 'typical value' : 'from texture + carbon'} />
            </div>

            {findings.length > 0 && (
              <ul className="space-y-2">
                {findings.map((f) => (
                  <li key={f.id} className="card flex gap-3 p-4">
                    <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${{ good: 'bg-field', warn: 'bg-warning', bad: 'bg-danger', info: 'bg-water' }[f.tone]}`} aria-hidden />
                    <div>
                      <p className="font-medium">{f.title}</p>
                      <p className="mt-0.5 text-body leading-relaxed text-ink-2">{f.detail}</p>
                      {f.id === 'ph-low' && (
                        <button type="button" className="mt-2 text-label font-medium text-field underline-offset-2 hover:underline" onClick={() => nav.go('money', { money: 'shop' })}>
                          See the lime on your buy list
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <p className="text-caption leading-relaxed text-ink-3">
              SoilGrids values are machine-learning estimates on a 250 m grid, built from soil profiles and satellite covariates. They describe the area, not your exact field — useful for a first look, not a replacement for a soil test. <SourceTag>ISRIC SoilGrids 2.0</SourceTag>
            </p>

            <LabForm farm={farm} onSave={(lab) => onUpdateFarm({ labSoil: lab })} />
          </div>
        )}
      </Section>
    </div>
  );
}

function Key({ swatch, label }: { swatch: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`inline-block h-2.5 w-4 rounded-sm ${swatch}`} aria-hidden />
      {label}
    </span>
  );
}

const LAB_FIELDS: { k: keyof SoilSummary; label: string; unit: string; step: string }[] = [
  { k: 'ph', label: 'pH (water)', unit: '', step: '0.1' },
  { k: 'sandPct', label: 'Sand', unit: '%', step: '1' },
  { k: 'clayPct', label: 'Clay', unit: '%', step: '1' },
  { k: 'socGKg', label: 'Organic carbon', unit: 'g/kg', step: '0.1' },
  { k: 'nitrogenGKg', label: 'Total N', unit: 'g/kg', step: '0.01' },
  { k: 'cecCmolKg', label: 'CEC', unit: 'cmol/kg', step: '0.1' },
];

function LabForm({ farm, onSave }: { farm: Farm; onSave: (lab: Partial<SoilSummary> | undefined) => void }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [vals, setVals] = useState<Record<string, string>>(() =>
    Object.fromEntries(LAB_FIELDS.map((f) => [f.k, farm.labSoil?.[f.k] != null ? String(farm.labSoil[f.k]) : ''])),
  );

  if (!open) {
    return (
      <button type="button" className="btn btn-secondary" onClick={() => setOpen(true)}>
        <FlaskConical className="h-4 w-4" aria-hidden /> {farm.labSoil ? 'Edit lab results' : 'Have a soil test? Enter lab results'}
      </button>
    );
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const lab: Partial<SoilSummary> = {};
    for (const f of LAB_FIELDS) {
      const v = parseFloat(vals[f.k]);
      if (Number.isFinite(v)) (lab as any)[f.k] = v;
    }
    const problem =
      lab.ph != null && (lab.ph < 3 || lab.ph > 10) ? 'pH should be between 3 and 10.'
      : (lab.sandPct ?? 0) + (lab.clayPct ?? 0) > 100 ? 'Sand and clay together cannot be more than 100%.'
      : Object.values(lab).some((v) => (v as number) < 0) ? 'Values cannot be negative.'
      : lab.socGKg != null && lab.socGKg > 150 ? 'Organic carbon looks too high — enter it in g/kg (1% = 10 g/kg).'
      : null;
    if (problem) return setError(problem);
    setError(null);
    onSave(Object.keys(lab).length ? lab : undefined);
    setOpen(false);
  };

  return (
    <form onSubmit={submit} className="card space-y-4 p-4">
      <p className="text-label text-ink-2">Lab values replace the SoilGrids estimate. Leave a box empty to keep the estimate. Organic carbon in g/kg = % × 10.</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {LAB_FIELDS.map((f) => (
          <label key={f.k} className="text-label">
            <span className="mb-1 block text-ink-2">{f.label} {f.unit && <span className="text-ink-3">({f.unit})</span>}</span>
            <input className="field num" inputMode="decimal" type="number" step={f.step} value={vals[f.k]} onChange={(e) => setVals({ ...vals, [f.k]: e.target.value })} />
          </label>
        ))}
      </div>
      {error && <p role="alert" className="text-label text-danger">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn btn-primary">Save</button>
        <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>Cancel</button>
        {farm.labSoil && (
          <button type="button" className="btn ml-auto text-danger" onClick={() => { onSave(undefined); setOpen(false); }}>Clear lab results</button>
        )}
      </div>
    </form>
  );
}

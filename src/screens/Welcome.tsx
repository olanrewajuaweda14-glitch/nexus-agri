import { useId, useMemo, useState, type ReactNode } from 'react';
import { ArrowRight, CaretDown, Minus, PawPrint, Plant, Plus } from '../components/icons';
import { Logo } from '../components/Logo';
import { Band } from '../components/Band';
import { CropGlyph } from '../components/CropGlyph';
import { CROPS } from '../lib/crops';
import type { CropId } from '../lib/types';
import { seasonWeeks, weekPreview } from '../lib/engine/preview';
import { SPECIES } from '../lib/livestock';
import { sampleFacts } from '../lib/sampleFacts';
import { shortDate } from '../lib/dates';
import { naira } from '../lib/format';
import { Chips } from './Record';

/**
 * The landing page, in the order the rules set: header, hero, problem,
 * solution, pricing, questions, call to action, footer. No trust section: no
 * customers to name yet. Words: copy/*.md. Figures: the sample farm, worked
 * out by the app (src/lib/sampleFacts.ts). The hero's card runs the real crop
 * table, so the product is on the page, working.
 */

type Start = { onStart: () => void; onAnimals: () => void };

const FAQ = [
  { q: 'Does it work without internet?', a: 'Yes, after the first visit. The plan uses the last forecast it saved and says how old it is. Recording works offline; the advisor needs a signal.' },
  { q: 'Where are my records kept?', a: 'On your phone only. Save a backup file, send it to yourself on WhatsApp or Google Drive, and restore it on a new phone.' },
  { q: 'Which crops and animals does it know?', a: 'Maize, rice, sorghum, soybean, cowpea, tomato and cassava. Layers, broilers, goats, sheep, pigs, cattle and catfish.' },
  { q: 'Is the advice right for my field?', a: 'It uses your field’s location for the forecast and the soil map, and your planting date for the crop’s stage. When a soil test or your extension officer says otherwise, go with them.' },
  { q: 'Which languages?', a: 'The advisor answers in English, Pidgin, Hausa, Yorùbá and Igbo, and the weekly plan can be translated into them.' },
];

/** The maize season strip on the first card: jobs from the crop table, the plant drawn at that day. */
const SEASON: { dap: number; days: string; job: string }[] = (() => {
  const t = (id: string) => CROPS.maize.tasks.find((x) => x.id === id)!;
  const flower = CROPS.maize.stages[CROPS.maize.heat?.stageIndex ?? 3];
  return [
    { dap: 7, days: `${t('basal').fromDap}–${t('basal').toDap}`, job: 'Basal NPK' },
    { dap: 19, days: `${t('weed1').fromDap}–${t('weed1').toDap}`, job: 'First weeding' },
    { dap: 35, days: `${t('topdress').fromDap}–${t('topdress').toDap}`, job: 'Top-dress urea' },
    { dap: 60, days: `${flower.startDap}+`, job: 'Water and heat' },
    { dap: 116, days: `${t('harvest').fromDap}–${t('harvest').toDap}`, job: 'Harvest' },
  ];
})();

/** Vaccines on the third card, from the layer schedule the app follows. */
const VACCINES = ['nd1', 'ibd1', 'kom1', 'kom2'].map((id) => {
  const s = SPECIES.layer.health.find((h) => h.id === id)!;
  const when = s.fromDay < 35 ? `Day ${s.fromDay}–${s.toDay}` : `Week ${Math.floor(s.fromDay / 7)}–${Math.floor(s.toDay / 7)}`;
  return { id, when, title: s.title };
});

export function Welcome({ onStart, onAnimals, onSample, onBackup }: Start & { onSample: () => void; onBackup: () => void }) {
  const facts = useMemo(sampleFacts, []);
  return (
    <div className="min-h-dvh bg-panel">
      <header>
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Logo />
          <button type="button" className="btn btn-quiet btn-sm" onClick={onBackup}>
            Restore a backup
          </button>
        </div>
      </header>

      <main>
        <Band as="section" aria-labelledby="hero-h" className="mx-3 px-4 pb-40 pt-12 text-center sm:mx-4 sm:px-6 sm:pb-44 sm:pt-20">
          <h1 id="hero-h" className="text-display text-paper sm:text-display-lg">
            <span className="block">What your farm</span>
            <span className="block">needs this week</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lead text-on-indigo-2">
            Say what you planted and what you keep. Nexus Agri reads the forecast and your records and gives you a short list of jobs, with the day and the amount.
          </p>
          <StartButtons onBand onStart={onStart} onAnimals={onAnimals} secondary={<button type="button" className="btn btn-on-band press" onClick={onSample}>Try a sample farm</button>} />
        </Band>

        {/* Positioned so it paints over the band it overlaps. */}
        <div className="relative -mt-32 px-4 sm:-mt-36 sm:px-6">
          <TryIt />
        </div>

        <section aria-labelledby="problem-h" className="px-4 py-20 sm:px-6 sm:py-28">
          <div className="mx-auto max-w-2xl text-center">
            <h2 id="problem-h" className="text-title-sm sm:text-title">
              <span className="block">Most farms run on memory</span>
              <span className="block">and an exercise book</span>
            </h2>
            <p className="mt-5 text-lead text-ink-2">
              Fertilizer goes on by habit, a sick flock is noticed when the eggs drop, and at the end of the season nobody can say which field paid for itself.
            </p>
          </div>
        </section>

        <section aria-labelledby="solution-h" className="px-4 pb-20 sm:px-6 sm:pb-28">
          <div className="mx-auto max-w-5xl">
            <h2 id="solution-h" className="max-w-xl text-title-sm sm:text-title">
              <span className="block">One book for the whole farm</span>
              <span className="block">that tells you what to do</span>
            </h2>
            <ul className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-6">
              <Card className="md:col-span-2 lg:col-span-4 lg:row-span-2" title="The week’s jobs, with the day and the amount." body="Top-dress with urea on Thursday, before the rain: 5¼ bags for your 2 hectares.">
                <figure className="mt-auto pt-6">
                  <div className="grid grid-cols-5 items-end gap-1">
                    {SEASON.map((s, i) => (
                      <div key={s.dap} className="flex justify-center [&>svg]:h-auto [&>svg]:max-w-full">
                        <CropGlyph crop={CROPS.maize} dap={s.dap} size={52 + i * 17} />
                      </div>
                    ))}
                  </div>
                  <ol className="mt-3 grid grid-cols-5 gap-1 border-t-2 border-soil pt-3">
                    {SEASON.map((s) => (
                      <li key={s.dap} className="min-w-0 text-center">
                        <span className="num block text-caption text-ink-3">{s.days}</span>
                        <span className="mt-0.5 block text-caption font-medium leading-tight text-ink sm:text-label">{s.job}</span>
                      </li>
                    ))}
                  </ol>
                  <figcaption className="mt-3 text-caption text-ink-3">Maize, from the crop table. Days after planting above each job.</figcaption>
                </figure>
              </Card>

              <Card className="lg:col-span-2 lg:row-span-2" title="Write it down in a few taps." body="Eggs, losses, money in and out, rain. Each entry goes in the farm’s book under its date.">
                <p className="mt-4 text-caption text-ink-3">From the sample farm.</p>
                <div className="-mx-5 -mb-5 mt-auto pt-4 sm:-mx-6 sm:-mb-6">
                  <ul className="ruled overflow-hidden rounded-none border-x-0 border-b-0" aria-label="Sample record book">
                    {facts.book.map((b) => (
                      <li key={b.text} className="ruled-row pr-3">
                        <span className="ruled-date">{shortDate(b.date)}</span>
                        <span className="min-w-0 flex-1 truncate">{b.text}</span>
                        {b.amount != null && <span className="num text-leaf shrink-0">+{naira(b.amount, true)}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              </Card>

              <Card className="lg:col-span-3" title="Vaccines on time." body="Dates come from each flock’s age, using the NVRI Vom and Nigerian Newcastle schedules where they apply.">
                <dl className="mt-5 divide-y divide-line-2 border-t border-line-2">
                  {VACCINES.map((v) => (
                    <div key={v.id} className="flex gap-4 py-2">
                      <dt className="num w-24 shrink-0 text-label text-ink-3">{v.when}</dt>
                      <dd className="min-w-0 text-label">{v.title}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-2 text-caption text-ink-3">Layers, from day-old chicks.</p>
              </Card>

              <Card className="lg:col-span-3" title="Which part of the farm pays." body="Money in and out for each field and each flock.">
                <table className="mt-5 w-full text-label">
                  <caption className="sr-only">Money by part of the sample farm, last 30 days</caption>
                  <thead>
                    <tr className="text-caption text-ink-3">
                      <th scope="col" className="pb-1 text-left font-normal">Part</th>
                      <th scope="col" className="pb-1 text-right font-normal">In</th>
                      <th scope="col" className="pb-1 text-right font-normal">Out</th>
                      <th scope="col" className="pb-1 text-right font-normal">Left</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-2 border-t border-line-2">
                    {facts.parts.map((p) => (
                      <tr key={p.name}>
                        <th scope="row" className="py-2 text-left font-normal">{p.name}</th>
                        <td className="num py-2 text-right text-ink-2">{naira(p.in, true)}</td>
                        <td className="num py-2 text-right text-ink-2">{naira(p.out, true)}</td>
                        <td className={`num py-2 text-right font-medium ${p.net < 0 ? 'text-danger' : 'text-ink'}`}>{naira(p.net, true)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-2 text-caption text-ink-3">The sample farm, last 30 days.</p>
              </Card>

              <Card className="lg:col-span-2" title="Save for the next season." body="A goal, the amount to put aside each week, and a list of who still owes you.">
                <SavingsPicture facts={facts} />
              </Card>

              <Card className="md:col-span-2 lg:col-span-4" title="Send the week." body="The last 7 days as a picture for your WhatsApp group or the relative who helps pay.">
                <WeekPicture facts={facts} />
              </Card>
            </ul>
          </div>
        </section>

        <section aria-labelledby="pricing-h" className="px-4 pb-20 sm:px-6 sm:pb-28">
          <div className="mx-auto max-w-2xl border-y border-line-2 py-12 text-center">
            <h2 id="pricing-h" className="text-title-sm sm:text-title">Free to use</h2>
            <p className="mt-4 text-lead text-ink-2">No account and no sign-up. Your records stay on your phone. Save a backup to WhatsApp or Google Drive when you like.</p>
          </div>
        </section>

        <section aria-labelledby="faq-h" className="px-4 pb-20 sm:px-6 sm:pb-28">
          <div className="mx-auto max-w-2xl">
            <h2 id="faq-h" className="text-title-sm sm:text-title">Questions farmers ask</h2>
            <div className="mt-6 divide-y divide-line border-y border-line">
              {FAQ.map((f, i) => (
                <details key={f.q} open={i === 0} className="group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-lead [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <CaretDown className="h-5 w-5 shrink-0 text-ink-3 transition-transform duration-200 group-open:rotate-180" aria-hidden />
                  </summary>
                  <p className="max-w-prose pb-5 text-ink-2">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <Band as="section" aria-labelledby="cta-h" className="mx-3 px-4 py-20 text-center sm:mx-4 sm:px-6 sm:py-24">
          <h2 id="cta-h" className="text-title text-paper sm:text-display">
            <span className="block">Start with one field</span>
            <span className="block">or one flock</span>
          </h2>
          <StartButtons onBand onStart={onStart} onAnimals={onAnimals} />
        </Band>
      </main>

      <footer className="px-4 py-12 sm:px-6">
        <div className="mx-auto grid max-w-5xl gap-8 sm:grid-cols-3">
          <div>
            <Logo />
            <p className="mt-3 max-w-xs text-label text-ink-2">A farm record book that tells you what to do this week.</p>
          </div>
          <div>
            <h2 className="text-label font-medium">Where the numbers come from</h2>
            <ul className="mt-3 space-y-1.5 text-label text-ink-2">
              <li>Weather: Open-Meteo</li>
              <li>Soil: ISRIC SoilGrids</li>
              <li>Water: FAO Irrigation Paper 56</li>
              <li>Market prices: WFP</li>
              <li>Animal schedules: NVRI Vom and Nigerian practice; your vet’s advice comes first</li>
            </ul>
          </div>
          <div>
            <h2 className="text-label font-medium">Help</h2>
            <ul className="mt-2 space-y-0.5">
              <li>
                <button type="button" className="btn btn-quiet btn-sm -ml-2" onClick={onBackup}>Restore a backup</button>
              </li>
              <li>
                <button type="button" className="btn btn-quiet btn-sm -ml-2" onClick={onSample}>Try a sample farm</button>
              </li>
            </ul>
          </div>
        </div>
        <p className="mx-auto mt-10 max-w-5xl border-t border-line pt-5 text-caption text-ink-3">Your records stay on this phone.</p>
      </footer>
    </div>
  );
}

/** "Set up my farm" asks one thing first: a field or animals. */
function StartButtons({ onStart, onAnimals, secondary, onBand = false }: Start & { secondary?: ReactNode; onBand?: boolean }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button type="button" className={`btn press ${onBand ? 'btn-gold' : 'btn-primary'}`} aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
          Set up my farm <ArrowRight className="nudge h-5 w-5" aria-hidden />
        </button>
        {secondary}
      </div>
      <div className="expand" data-open={open} id={id} inert={!open}>
        <div>
          <div role="group" aria-label="Start with" className="flex flex-wrap justify-center gap-2 pt-4">
            <button type="button" className={`btn press ${onBand ? 'btn-on-band' : 'btn-secondary'}`} onClick={onStart}>
              <Plant className={`h-5 w-5 ${onBand ? '' : 'text-indigo'}`} aria-hidden /> Add a field
            </button>
            <button type="button" className={`btn press ${onBand ? 'btn-on-band' : 'btn-secondary'}`} onClick={onAnimals}>
              <PawPrint className={`h-5 w-5 ${onBand ? '' : 'text-indigo'}`} aria-hidden /> Add animals
            </button>
          </div>
          <p className={`mt-2 text-caption ${onBand ? 'text-on-indigo-2' : 'text-ink-3'}`}>You can add the other later.</p>
        </div>
      </div>
    </>
  );
}

/** The product, working: pick a crop and how long ago it went in, and see the week's jobs from the crop table. */
function TryIt() {
  const [crop, setCrop] = useState<CropId>('maize');
  const [weeks, setWeeks] = useState(5);
  const def = CROPS[crop];
  const max = seasonWeeks(def);
  const w = Math.min(weeks, max);
  const p = weekPreview(def, w);
  return (
    <section aria-labelledby="try-h" className="mx-auto max-w-4xl rounded-sheet bg-paper p-4 shadow-float ring-1 ring-line sm:p-6">
      <div className="grid gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-8">
        <div className="space-y-5">
          <h2 id="try-h" className="text-heading">Try it with your crop</h2>
          <Chips label="What’s growing?" value={crop} options={(Object.keys(CROPS) as CropId[]).map((id) => ({ value: id, label: CROPS[id].name }))} onChange={setCrop} />
          <div className="flex items-end justify-between gap-4">
            <div>
              <span id="try-weeks" className="mb-1 block font-medium">Planted (weeks ago)</span>
              <div role="group" aria-labelledby="try-weeks" className="inline-flex items-center rounded-full border border-control bg-paper">
                <button type="button" aria-label="One week less" disabled={w <= 0} onClick={() => setWeeks(Math.max(0, w - 1))} className="press flex h-11 w-11 items-center justify-center rounded-full hover:bg-panel disabled:text-line">
                  <Minus className="h-5 w-5" aria-hidden />
                </button>
                <span className="num w-10 text-center text-lead font-medium">{w}</span>
                <button type="button" aria-label="One week more" disabled={w >= max} onClick={() => setWeeks(Math.min(max, w + 1))} className="press flex h-11 w-11 items-center justify-center rounded-full hover:bg-panel disabled:text-line">
                  <Plus className="h-5 w-5" aria-hidden />
                </button>
              </div>
            </div>
            <CropGlyph crop={def} dap={p.dap + 3} size={72} />
          </div>
        </div>

        <div>
          <h3 className="text-label font-medium">
            This week <span className="font-normal text-ink-2">· {p.stage}, day {p.dap} to {p.dap + 6}</span>
          </h3>
          <p role="status" className="sr-only">
            {def.name}, {w} weeks after planting: {p.jobs.length ? `${p.jobs.length} job${p.jobs.length === 1 ? '' : 's'} this week` : 'nothing on the list this week'}.
          </p>
          <ul className="ruled ruled-wrap mt-2 min-h-45 overflow-hidden" aria-label="This week’s jobs">
            {p.jobs.map((j) => (
              <li key={j.id} className="ruled-row pr-3">
                <span className="ruled-date">{j.days}</span>
                <span className="min-w-0 flex-1">
                  <span className="block">{j.title}</span>
                  {j.amount && <span className="block text-label leading-9 text-ink-2">{j.amount}</span>}
                </span>
              </li>
            ))}
            {!p.jobs.length && (
              <li className="ruled-row pr-3">
                <span className="ruled-date" />
                <span className="min-w-0 flex-1 text-ink-2">{p.next ? `Nothing on the list this week. Next: ${p.next.title}, in ${p.next.inDays} days.` : 'The crop table has nothing left for this season.'}</span>
              </li>
            )}
          </ul>
          <p className="mt-2 text-caption text-ink-3">Days after planting on the left; bags of 50 kg. Worked out from the crop’s stage only. Add your field to time each job by its forecast.</p>
        </div>
      </div>
    </section>
  );
}

function Card({ title, body, className = '', children }: { title: string; body: string; className?: string; children?: ReactNode }) {
  return (
    <li className={`card flex flex-col overflow-hidden p-5 sm:p-6 ${className}`}>
      <h3 className="text-heading">{title}</h3>
      <p className="mt-2 max-w-prose text-ink-2">{body}</p>
      {children}
    </li>
  );
}

function SavingsPicture({ facts }: { facts: ReturnType<typeof sampleFacts> }) {
  const { goal, owed } = facts;
  const s = goal.status;
  const share = Math.min(1, s.saved / goal.target);
  return (
    <div className="mt-auto space-y-3 pt-5">
      <div>
        <p className="text-label">{goal.name}</p>
        <p className="num mt-1 text-label text-ink-2">
          <span className="text-lead font-medium">{naira(s.saved)}</span> of {naira(goal.target)}
        </p>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-line-2" role="img" aria-label={`${Math.round(share * 100)}% saved`}>
          <div className="h-full rounded-full bg-leaf" style={{ width: `${share * 100}%` }} />
        </div>
        {'perWeek' in s && <p className="num mt-2 text-label text-ink-2">Put aside {naira(s.perWeek)} a week for {s.weeks} weeks.</p>}
      </div>
      <p className="border-t border-line-2 pt-3 text-label">
        {owed.who.split(',')[0]} owes you <span className="num font-medium">{naira(owed.left)}</span>
        <span className="block text-caption text-ink-3">{owed.what}. From the sample farm.</span>
      </p>
    </div>
  );
}

function WeekPicture({ facts }: { facts: ReturnType<typeof sampleFacts> }) {
  const { week } = facts;
  const rows: [string, string][] = [
    ['Eggs collected', week.eggs.toLocaleString('en-NG')],
    ['Money in', naira(week.in)],
    ['Money out', naira(week.out)],
  ];
  return (
    <figure className="mt-auto flex flex-col pt-4">
      <figcaption className="text-caption text-ink-3">The sample farm’s week. In the app, Today has a button that turns it into a picture to send.</figcaption>
      <div className="ruled -mx-5 -mb-5 mt-4 overflow-hidden rounded-none border-x-0 border-b-0 sm:-mx-6 sm:-mb-6">
        <p className="ruled-row pr-5 sm:pr-6">
          <span className="ruled-date" />
          <span className="min-w-0 flex-1 truncate text-label font-medium">The last 7 days</span>
        </p>
        {rows.map(([k, v]) => (
          <p key={k} className="ruled-row pr-5 sm:pr-6">
            <span className="ruled-date" />
            <span className="min-w-0 flex-1 text-label text-ink-2">{k}</span>
            <span className="num shrink-0 font-medium">{v}</span>
          </p>
        ))}
      </div>
    </figure>
  );
}

import { useState, type ReactNode } from 'react';
import {
  ArrowRight, Bell, CalendarBlank, ChatCircle, Check, CheckCircle, CloudRain, CurrencyNgn, Drop, Egg, HandCoins, House, Info, Package, PawPrint, PencilSimple, PiggyBank, Plant, Plus, Printer, Trash, Wallet, Warning, WarningCircle,
} from '../components/icons';
import { CHART, COLOR, PLANT, contrast } from '../lib/tokens';
import { lastMonths, type MonthTotal } from '../lib/moni';
import { PERIODS, type Period } from '../lib/ledger';
import { addDays, localToday, shortDate } from '../lib/dates';
import { naira } from '../lib/format';
import { Segmented, Stat, Tabs } from '../components/ui';
import { MonthChart } from '../components/MonthChart';
import { Chips, Field, Naira } from './Record';

/**
 * "How it looks": the design system, drawn with the same tokens and parts the
 * screens use. Colours come from src/lib/tokens.ts and are painted through the
 * CSS variables, so a value that drifts between the two shows here and fails
 * tests/tokens.test.ts. Words: copy/design-system.md.
 */

const kebab = (k: string) => k.replace(/([a-z])([A-Z0-9])/g, '$1-$2').toLowerCase();
const ratio = (fg: string, bg: string) => `${contrast(fg, bg).toFixed(1)}:1`;

type Swatch = { token: string; hex: string; use: string; check?: string };
const C = COLOR;
const colour = (key: keyof typeof COLOR, use: string, check?: [fg: string, bg: string, what: string]): Swatch => ({
  token: kebab(key),
  hex: C[key],
  use,
  check: check && `${ratio(check[0], check[1])} ${check[2]}`,
});

const GROUPS: { title: string; swatches: Swatch[] }[] = [
  {
    title: 'Brand',
    swatches: [
      colour('field', 'Actions, selection and the app’s advice', [C.paper, C.field, 'white text on it']),
      colour('fieldDeep', 'Hover and press for field', [C.paper, C.fieldDeep, 'white text on it']),
      colour('fieldTint', 'Selected and done fills', [C.field, C.fieldTint, 'field text on it']),
      colour('biro', 'What the farmer wrote', [C.biro, C.paper, 'on paper']),
      colour('biroTint', 'Behind grouped entries', [C.biro, C.biroTint, 'biro text on it']),
    ],
  },
  {
    title: 'Status',
    swatches: [
      colour('warning', 'Due soon, running low', [C.warning, C.paper, 'on paper']),
      colour('warningTint', 'Warning fills', [C.warning, C.warningTint, 'warning text on it']),
      colour('danger', 'Late, losses, money behind', [C.danger, C.paper, 'on paper']),
      colour('dangerTint', 'Danger fills', [C.danger, C.dangerTint, 'danger text on it']),
    ],
  },
  {
    title: 'Greys',
    swatches: [
      colour('ink', 'Text', [C.ink, C.paper, 'on paper']),
      colour('ink2', 'Second-line text', [C.ink2, C.paper, 'on paper']),
      colour('ink3', 'Captions and units', [C.ink3, C.paper, 'on paper']),
      colour('control', 'Edges of inputs and tick circles', [C.control, C.paper, 'on paper']),
      colour('line', 'Card edges and dividers'),
      colour('line2', 'Row dividers'),
      colour('panel', 'Sidebar, bars, inputs at rest'),
      colour('paper', 'The page'),
    ],
  },
  {
    title: 'Weather, soil and the book',
    swatches: [
      colour('water', 'Rain and water', [C.water, C.paper, 'on paper']),
      colour('waterTint', 'Water fills', [C.water, C.waterTint, 'water text on it']),
      colour('soil', 'Costs in a field’s charts', [C.soil, C.paper, 'on paper']),
      colour('ruled', 'Ruled lines in the record book'),
      colour('margin', 'The record book’s margin'),
    ],
  },
];

const CHART_SWATCHES: Swatch[] = [
  { token: 'chart-in', hex: CHART.in, use: 'Money in', check: `${ratio(CHART.in, C.paper)} on paper` },
  { token: 'chart-out', hex: CHART.out, use: 'Money out', check: `${ratio(CHART.out, C.paper)} on paper, so it never carries text` },
];

const PLANT_SWATCHES: Swatch[] = (Object.keys(PLANT) as (keyof typeof PLANT)[]).map((k) => ({ token: `plant-${kebab(k)}`, hex: PLANT[k], use: 'Crop drawings' }));

const TYPE: { cls: string; token: string; spec: string; sample: string }[] = [
  { cls: 'text-display sm:text-display-lg', token: 'display', spec: '44px, 56px on wider screens, 400', sample: 'What your farm needs this week' },
  { cls: 'text-title', token: 'title', spec: '32px, 400', sample: 'Maize, day 46' },
  { cls: 'text-heading', token: 'heading', spec: '22px, 400', sample: 'Needs attention' },
  { cls: 'text-lead', token: 'lead', spec: '18px, 400', sample: 'Spray before ten while the wind is low.' },
  { cls: 'text-body', token: 'body', spec: '16px, 400', sample: 'Put the second bag of urea on when the soil is moist and no heavy rain is due for two days.' },
  { cls: 'text-label font-medium', token: 'label', spec: '14px, 500', sample: 'Record a payment' },
  { cls: 'text-caption', token: 'caption', spec: '13px, 400', sample: 'From the Open-Meteo forecast' },
  { cls: 'num text-figure font-medium', token: 'figure', spec: '28px, 500, figures line up', sample: '₦96,000' },
];

const RADII = [
  { token: 'radius-control', value: 'Fully round', cls: 'rounded-full', use: 'Buttons, chips, segmented controls' },
  { token: 'radius-field', value: '10px', cls: 'rounded-field', use: 'Text boxes and selects' },
  { token: 'radius-card', value: '14px', cls: 'rounded-card', use: 'Cards and the record book' },
  { token: 'radius-sheet', value: '20px', cls: 'rounded-sheet', use: 'Sidebar, menu, dialogs' },
];

const SPACE: [number, string][] = [[4, 'w-1'], [8, 'w-2'], [12, 'w-3'], [16, 'w-4'], [20, 'w-5'], [24, 'w-6'], [32, 'w-8'], [40, 'w-10'], [56, 'w-14'], [80, 'w-20']];

const ICONS: [typeof House, string][] = [
  [House, 'Today'], [Plant, 'Fields'], [PawPrint, 'Animals'], [Wallet, 'Money'], [ChatCircle, 'Ask'], [Bell, 'Alerts'],
  [Drop, 'Water'], [CloudRain, 'Rain'], [Egg, 'Eggs'], [CurrencyNgn, 'Naira'], [PiggyBank, 'Savings'], [HandCoins, 'Owed'],
  [Package, 'Store'], [CalendarBlank, 'Date'], [Printer, 'Print'], [PencilSimple, 'Edit'], [Trash, 'Delete'], [Plus, 'Add'],
];

const STATUS = [
  { cls: 'bg-field-tint text-field', Icon: CheckCircle, label: 'Done' },
  { cls: 'bg-warning-tint text-warning', Icon: Warning, label: 'Due in 3 days' },
  { cls: 'bg-danger-tint text-danger', Icon: WarningCircle, label: '4 days late' },
  { cls: 'bg-panel text-ink-2', Icon: Info, label: 'Good to know' },
];

const MOTION: [string, string][] = [
  ['Button press, scale to 96%', '150 ms'],
  ['Arrow inside a button, 2px on hover', '150 ms'],
  ['Open and close a section', '250 ms'],
  ['Menu drawer, undo bar', '300 ms'],
];

/** Sample money for the chart, shaped like a maize and poultry farm: inputs early, sales after harvest. */
const SAMPLE_MONEY: [number, number][] = [[0, 185000], [42000, 96000], [96000, 61000], [120000, 58000], [310000, 74000], [88000, 40000]];

function Part({ id, title, note, children }: { id: string; title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={`ds-${id}`} className="scroll-mt-20 space-y-4 border-t border-line pt-8">
      <div className="max-w-prose space-y-1">
        <h2 id={`ds-${id}`} className="text-heading">{title}</h2>
        {note && <p className="text-ink-2">{note}</p>}
      </div>
      {children}
    </section>
  );
}

function SwatchList({ swatches, label }: { swatches: Swatch[]; label: string }) {
  return (
    <ul aria-label={label} className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3 lg:grid-cols-4">
      {swatches.map((s) => (
        <li key={s.token} className="min-w-0">
          <span className="block h-14 rounded-field border border-line" style={{ background: `var(--color-${s.token})` }} aria-hidden />
          <span className="mt-2 block text-label font-medium">{s.token}</span>
          <span className="num block text-caption text-ink-3">{s.hex.toUpperCase()}</span>
          <span className="block text-caption text-ink-2">{s.use}</span>
          {s.check && <span className="num block text-caption text-ink-2">{s.check}</span>}
        </li>
      ))}
    </ul>
  );
}

export function DesignSystem() {
  const today = localToday();
  const [name, setName] = useState('North field');
  const [amount, setAmount] = useState(62000);
  const [period, setPeriod] = useState<Period>('month');
  const [paid, setPaid] = useState<'now' | 'credit'>('now');
  const [tab, setTab] = useState<'overview' | 'savings' | 'owed' | 'statement'>('overview');
  const [ticked, setTicked] = useState(false);
  const months: MonthTotal[] = lastMonths(today, SAMPLE_MONEY.length).map((month, i) => {
    const [inn, out] = SAMPLE_MONEY[i];
    return { month, in: inn, out, net: inn - out };
  });
  const book = [
    { date: addDays(today, -1), text: 'Sold 40 crates of eggs', amount: 96000, dir: 'in' as const },
    { date: addDays(today, -3), text: 'NPK 15-15-15, 2 bags', amount: 62000, dir: 'out' as const },
    { date: addDays(today, -4), text: 'Rain, 18 mm', amount: null, dir: null },
    { date: addDays(today, -6), text: 'Layer mash, 5 bags', amount: 71500, dir: 'out' as const },
  ];

  return (
    <div className="space-y-10">
      <header className="max-w-prose">
        <h1 className="text-title">How it looks</h1>
        <p className="mt-2 text-lead text-ink-2">Every screen is built from the colours, letters and parts on this page. They are read from the app’s code, so this page cannot drift from the screens.</p>
      </header>

      <Part id="book" title="The farm’s exercise book" note="Ink is what the app worked out. Biro blue is what you wrote. The record book is the one page that looks like paper: ruled lines, a red margin, the date in the margin.">
        <div className="grid gap-6 md:grid-cols-[1fr_14rem] md:items-start">
          <ul className="ruled overflow-hidden" aria-label="Sample record book">
            {book.map((e) => (
              <li key={e.text} className="ruled-row pr-3">
                <span className="ruled-date">{shortDate(e.date)}</span>
                <span className="ink-biro min-w-0 flex-1 truncate">{e.text}</span>
                {e.amount !== null && <span className={`num shrink-0 ${e.dir === 'in' ? 'ink-biro' : 'text-ink'}`}>{e.dir === 'in' ? '+' : '−'}{naira(e.amount)}</span>}
              </li>
            ))}
          </ul>
          <div className="space-y-4">
            <Stat label="Profit this month" value={naira(96000 - 62000 - 71500)} tone="danger" note="Worked out, so it is in ink" />
            <p className="text-caption text-ink-3">Sample entries, not your records.</p>
          </div>
        </div>
      </Part>

      <Part id="colour" title="Colour" note="Two brand colours, four for status, two for money on charts, and greys. The ratio under each is its contrast; body text needs 4.5:1, large text and edges 3:1. No gradients. The only see-through surface is the dim behind the phone menu.">
        <div className="space-y-8">
          {GROUPS.map((g) => (
            <div key={g.title} className="space-y-3">
              <h3 className="text-label font-medium text-ink-2">{g.title}</h3>
              <SwatchList swatches={g.swatches} label={`${g.title} colours`} />
            </div>
          ))}
          <div className="space-y-3">
            <h3 className="text-label font-medium text-ink-2">Crop drawings</h3>
            <SwatchList swatches={PLANT_SWATCHES} label="Crop drawing colours" />
          </div>
        </div>
      </Part>

      <Part id="type" title="Type" note="Fira Sans at two weights, 400 and 500. Titles stay at 400. It draws every Hausa, Yorùbá and Igbo letter and the naira sign.">
        <ul className="divide-y divide-line-2" aria-label="Type scale">
          {TYPE.map((t) => (
            <li key={t.token} className="grid gap-1 py-4 sm:grid-cols-[9rem_1fr] sm:gap-6">
              <span className="text-caption text-ink-3">
                <span className="block text-label font-medium text-ink-2">text-{t.token}</span>
                {t.spec}
              </span>
              <span className={`${t.cls} min-w-0 text-ink`}>{t.sample}</span>
            </li>
          ))}
          <li className="grid gap-1 py-4 sm:grid-cols-[9rem_1fr] sm:gap-6">
            <span className="text-caption text-ink-3">
              <span className="block text-label font-medium text-ink-2">Letters</span>
              Hausa, Yorùbá, Igbo, naira
            </span>
            <span className="text-heading text-ink" lang="und">ɓ ɗ ƙ ƴ · ẹ ọ ṣ ẹ́ ọ̀ · ị ụ ṅ · ₦</span>
          </li>
        </ul>
      </Part>

      <Part id="shape" title="Corners and spacing" note="Buttons and chips are fully round. Boxes get a smaller corner the smaller they are. Spacing goes in steps of 4 pixels: tight inside a group, wider between groups.">
        <div className="grid gap-8 md:grid-cols-2">
          <ul className="grid grid-cols-2 gap-4" aria-label="Corners">
            {RADII.map((r) => (
              <li key={r.token}>
                <span className={`block h-16 border-2 border-field bg-field-tint ${r.cls}`} aria-hidden />
                <span className="mt-2 block text-label font-medium">{r.token}</span>
                <span className="block text-caption text-ink-3">{r.value}. {r.use}</span>
              </li>
            ))}
          </ul>
          <ul className="space-y-2" aria-label="Spacing steps">
            {SPACE.map(([px, w]) => (
              <li key={px} className="flex items-center gap-3">
                <span className="num w-10 shrink-0 text-right text-caption text-ink-3">{px}px</span>
                <span className={`h-3 bg-field ${w}`} aria-hidden />
              </li>
            ))}
          </ul>
        </div>
      </Part>

      <Part id="buttons" title="Buttons" note="Fully round, no shadow. The arrow in a button that takes you somewhere moves a little when you point at it. A pressed button shrinks for a moment.">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="btn btn-primary press">
              Set up my farm <ArrowRight className="nudge h-5 w-5" aria-hidden />
            </button>
            <button type="button" className="btn btn-secondary press">Try a sample farm</button>
            <button type="button" className="btn btn-quiet press">See all</button>
            <button type="button" className="btn btn-danger press">
              <Trash className="h-5 w-5" aria-hidden /> Delete
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="btn btn-sm btn-primary press">
              <Plus className="h-4 w-4" aria-hidden /> Add
            </button>
            <button type="button" className="btn btn-sm btn-secondary press">
              <Printer className="h-4 w-4" aria-hidden /> Print
            </button>
            <button type="button" className="btn btn-primary" disabled>
              Save
            </button>
          </div>
          <p className="text-caption text-ink-3">Primary, secondary, quiet and danger; 44px tall, 36px small. The last one is switched off.</p>
        </div>
      </Part>

      <Part id="inputs" title="Inputs" note="44 pixels tall and 16-pixel text, so phones do not zoom in. A wrong entry gets a red edge and a line that says how to fix it.">
        <div className="grid max-w-2xl gap-5 sm:grid-cols-2">
          <Field label="Name of the field">
            <input className="field" value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Amount">
            <Naira value={amount} onChange={setAmount} label="Amount" />
          </Field>
          <Field label="Crop">
            <select className="field" defaultValue="maize">
              <option value="maize">Maize</option>
              <option value="cassava">Cassava</option>
              <option value="rice">Rice</option>
            </select>
          </Field>
          <Field label="Due by">
            <input className="field num" type="date" defaultValue={addDays(today, 14)} />
          </Field>
          <label className="block sm:col-span-2">
            <span className="mb-1 block font-medium">How much was paid</span>
            <input className="field num" aria-invalid="true" aria-describedby="ds-paid-error" defaultValue="0" />
            <span id="ds-paid-error" className="mt-1 block text-label text-danger">Enter an amount above ₦0.</span>
          </label>
        </div>
      </Part>

      <Part id="controls" title="Controls" note="Two to four views of one thing: a segmented control. Longer choices: chips that wrap. Places inside a section: tabs. A job is ticked off with a round tick.">
        <div className="space-y-6">
          <Segmented label="Period" value={period} options={PERIODS} onChange={setPeriod} />
          <Chips label="Paid" value={paid} options={[{ value: 'now', label: 'Paid now' }, { value: 'credit', label: 'Sold on credit' }]} onChange={setPaid} />
          <div className="border-b border-line">
            <Tabs
              label="Sample tabs"
              value={tab}
              options={[{ value: 'overview', label: 'Overview' }, { value: 'savings', label: 'Savings' }, { value: 'owed', label: 'Owed', count: 2 }, { value: 'statement', label: 'Statement' }]}
              onChange={setTab}
            />
          </div>
          <button type="button" aria-pressed={ticked} onClick={() => setTicked((t) => !t)} className="group flex items-center gap-3 text-left">
            <span className={`flex h-7 w-7 items-center justify-center rounded-full border-2 transition-colors duration-150 ${ticked ? 'border-field bg-field text-paper' : 'border-ink-3 group-hover:border-field group-hover:bg-field-tint'}`}>
              <Check className={`h-4 w-4 ${ticked ? '' : 'text-field opacity-0 group-hover:opacity-100'}`} aria-hidden />
            </span>
            <span className={ticked ? 'text-ink-3 line-through' : 'font-medium'}>Weed the north field</span>
          </button>
        </div>
      </Part>

      <Part id="status" title="Status" note="Green for done, amber for soon, red for late or lost money. Each comes with an icon and words, never colour alone.">
        <div className="space-y-4">
          <ul className="flex flex-wrap gap-2" aria-label="Status chips">
            {STATUS.map((s) => (
              <li key={s.label} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-label font-medium ${s.cls}`}>
                <s.Icon className="h-4 w-4" aria-hidden /> {s.label}
              </li>
            ))}
          </ul>
          <div className="card flex max-w-2xl items-start gap-3 border-warning bg-warning-tint p-4">
            <Warning className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden />
            <div>
              <p className="font-medium">Layer mash runs out in 4 days</p>
              <p className="text-label text-ink-2">A banner has an edge all round and an icon in front. Never a stripe down one side.</p>
            </div>
          </div>
        </div>
      </Part>

      <Part id="icons" title="Icons" note="Phosphor, regular weight, one set across the app. Every icon that means something has words next to it. The current section’s icon is filled.">
        <ul className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-6" aria-label="Icons">
          {ICONS.map(([Icon, label]) => (
            <li key={label} className="flex flex-col items-center gap-1.5 text-caption text-ink-2">
              <Icon className="h-6 w-6 text-ink" aria-hidden />
              {label}
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-6">
          <span className="flex flex-col items-center gap-1 text-caption font-medium">
            <span className="flex h-10 w-14 items-center justify-center rounded-full bg-field-tint text-field">
              <House className="h-6 w-6" weight="fill" aria-hidden />
            </span>
            Current
          </span>
          <span className="flex flex-col items-center gap-1 text-caption font-medium text-ink-2">
            <span className="flex h-10 w-14 items-center justify-center rounded-full">
              <Wallet className="h-6 w-6" aria-hidden />
            </span>
            Other
          </span>
        </div>
      </Part>

      <Part id="charts" title="Charts" note="One chart to a screen. Money in is green and money out is tan. The tan is light, so every chart that uses it has a legend, a tooltip and a table.">
        <SwatchList swatches={CHART_SWATCHES} label="Chart colours" />
        <div className="card p-4 sm:p-5">
          <MonthChart months={months} title="Sample: money in and out by month" />
        </div>
        <p className="text-caption text-ink-3">Sample figures, not your records.</p>
      </Part>

      <Part id="motion" title="Shadow and motion" note="One shadow, for things that float above the page. Motion only on things you touch, never longer than 300 ms. Phones set to reduce motion get none.">
        <div className="grid gap-6 md:grid-cols-2 md:items-start">
          <div className="flex items-center gap-3 rounded-card bg-ink px-4 py-3 text-paper shadow-float">
            <Check className="h-5 w-5 text-field-tint" aria-hidden />
            <span className="min-w-0 flex-1">Weeding ticked off</span>
            <span className="text-label font-medium underline">Undo</span>
          </div>
          <table className="w-full text-left text-label">
            <caption className="sr-only">Motion durations</caption>
            <tbody className="divide-y divide-line-2">
              {MOTION.map(([what, ms]) => (
                <tr key={what}>
                  <th scope="row" className="py-2 pr-4 font-normal text-ink-2">{what}</th>
                  <td className="num py-2 text-right">{ms}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Part>
    </div>
  );
}

# Nexus Agri

**What your farm needs this week.** Say what you planted and what you keep. Nexus Agri reads the forecast and your records and gives you a short list of jobs, with the day and the amount. It also keeps the farm's book: eggs, losses, money in and out, savings, and who owes whom.

Built for smallholder farms and extension agents in Nigeria: phone-first, readable in direct sun, small downloads, and it keeps the last plan when the network drops.

## What it does

Five sections and a Record button. On a phone: a bottom bar with Today, Fields, Record, Animals and Money, and Ask in the top bar. On a computer: a floating sidebar with Record at the top and the farm and settings at the foot.

| Section | What you get | Where the numbers come from |
|---|---|---|
| **Record** | The round button in the middle of the phone bar (top of the sidebar on a computer): eggs collected, animals died, money spent, money received, rain at a field, watering, **a spray** (with the days its label says to wait before harvest), store in or out, a job done. Money can be paid now or **on credit**, which starts a debt instead of an entry. A few taps each, today or yesterday in one tap, undo on every save. Each entry goes where the rest of the app already looks: the flock's log, the field's record book, the water balance, the store, or the farm ledger. | Your records |
| **Today** | The day at a glance: today's weather and spray window; **Needs attention** (fertilizer the store can't cover, heavy rain, heat, water stress, overdue jobs, vaccines due, sudden losses, egg drops of 10% or more, heat stress for animals, withdrawal periods, a spray whose harvest interval is still running as harvest nears, low stock, money due or late, and no backup for 30 days; a dismissed alert comes back when its facts change); **This week**, one list of crop jobs from every field, animal health work and your own tasks (once, daily, weekly or monthly), with the next 30 days and what is finished; the farm in a few lines; and **the last 7 days** to send on WhatsApp as a picture or as text. "Listen to today" reads it out. | Everything below |
| **Fields** | Four tabs per field. **Plan**: this week's jobs, sorted *do now / this week / keep an eye on*, fertilizer timed for moist soil and away from heavy rain, sprays tied to the next safe window, the amount for the field in kg and 50 kg bags, readable in Pidgin, Hausa, Yorùbá or Igbo (any job whose figures change in translation stays in English), and the rest of the season as calendar reminders. **Pest count** on scouting jobs: five stops of ten plants, a tap for each damaged one; for fall armyworm on maize the share is checked against the mark for the stage (20% in early whorl, 40% in late whorl) and leads to the mix calculator and the spray record; every count is kept with its date. **Sprays this season** with the first safe day to harvest after each; from a week before harvest a banner gives the day, the harvest job says why, and a harvest or crop sale recorded too early carries a warning. **Weather**: today's daylight hours coloured by spray conditions, 72 h of spray windows, an 8-day forecast with ET₀, the last 30 days of rain against the 10-year normal. **Soil and water**: the root-zone water balance corrected by your rain gauge and irrigation log; soil pH, texture, organic carbon, N, CEC and usable water with plain findings and a lime estimate. **Money**: budget with break-evens, **buy list** of seed, fertilizer and lime against what the store holds, the field's **record book** (CSV and print), **sell or store** with storage losses and interest, and the salt-bottle drying check. Seasons keep their own record books and totals. | Crop calendar, forecast, FAO-56 water balance, ISRIC SoilGrids, your inputs; CIMMYT's field guide and a sub-Saharan review for the armyworm marks; translation by Claude |
| **Animals** | Layers, broilers, goats, sheep, pigs, cattle and catfish ponds. Head count from additions, losses, sales and home use; eggs with the laying rate; feed for the week in 25 kg bags; weights; money per group, and the **prices that cover your costs**: the running cost of a crate of eggs (after four weeks of egg records), and the price per animal and per kg of live weight that gets back what is not yet covered. **Last price**, a page of its own: when a buyer names a price, it shows the least you can take for one, what the offer leaves you or loses, and the price next week that would pay for another week of feed, filled in from the group's records or from a paper notebook. **Health** on the same page: vaccinations and deworming worked out from each group's age, withdrawal periods (copied from the label) that block meat and egg sales until they end, losses flagged for the vet, and the coming dates in the phone's calendar: one file for a group or for every group, or one step at a time in Google Calendar. **Plan for a sale day**: pick Christmas, New Year, Easter, either Eid or a date of your own, and broilers, sheep or goats; the plan works back to the day to book chicks or buy lean animals, with the vaccine dates, the switch to finisher, feed in 25 kg bags and the day they should be ready, then goes into your tasks or the phone calendar. Easter is worked out for any year; the Eid dates are expected ones, and the plan says so. | Your records; NVRI Vom and the Nigerian Newcastle schedule where they pin a date, "check with your vet" where practice varies; Nigerian ram-fattening trials for the 90 days |
| **Money** | **Overview**: money in and out for the month, three months, the year or all time; twelve months as paired bars (with a table view); which field or animal group pays; where the money goes; every entry behind the totals. **Savings**: goals with the amount to put aside each week and whether you are on track; money set aside is never counted as spent. **Owed**: credit sales and credit purchases, part payments, due dates and alerts; each payment is filed once, in the same place a cash sale or purchase would be. **Statement**: twelve months of the farm's records on one page, printed or saved as PDF, for a bank, a lender or a cooperative; debts and savings are listed beside the books, not mixed into them. **Store**: fertilizer, seed, chemicals, feed, medicine and harvest as a running balance, with stock-takes and low-stock warnings. | Your records |
| **Ask** | Questions answered from the farm's computed data (fields, animals, the store) in English, Pidgin, Hausa, Yorùbá or Igbo. A crop photo check returns ranked likely causes and the field checks that tell them apart. | Claude (Anthropic API), given only the app's computed context |

Also: **Backup** (everything on the phone in one small file, shared to WhatsApp or Drive, restored on a new phone; files that aren't Nexus Agri backups are refused before anything is touched), **market prices** (the nearest WFP-monitored market's latest price and 24-month trend, feeding the budget and storage tools), and **field tools** (measure a field by tapping corners on satellite imagery or walking the edge with GPS; knapsack spray-mix calculator with sprayer calibration).

Crops: maize, rice, sorghum, soybean, cowpea, tomato, cassava, in early, medium or late varieties. Animals: layers, broilers, goats, sheep, pigs, cattle, catfish.

### How it looks

The farm's almanac, dyed in indigo. Indigo, the blue of Kano's dye pits and Abeokuta's adire, is the colour of every action and of the app's advice; gold, the colour of dry maize, marks *now* and nothing else (today's date, the Record button, the next spray window). Today opens on the adire band, an indigo panel with a resist-dye pattern and the day's number in gold, and every field carries a season ruler: its crop's stages as one bar with today standing above it. Type is [Merriweather](https://github.com/SorkinType/Merriweather) by Sorkin Type in two cuts trimmed for this app by `scripts/fonts.py` (105 KB together, served from the app itself so they work offline): of about 200 families tested, it is one of 17 that draw every Hausa, Yorùbá and Igbo letter and the naira sign at both weights, and one of two of those with optical sizes. Icons are [Phosphor](https://phosphoricons.com). Motion only on things you touch, 150 to 300 ms.

Every colour, size, corner and duration is a named token in [`design.md`](design.md) and `src/index.css`. The app's **How it looks** page (menu, then How it looks) draws them live, and `tests/tokens.test.ts` fails if the CSS and the code disagree, if a text pair drops below WCAG AA, or if a component uses a raw colour. The idea, the PRD and every screen's words are in [`idea.md`](idea.md), [`PRD.md`](PRD.md) and [`copy/`](copy).

## What it deliberately does not do

- **No invented data.** If a source is down the screen says so and shows the last saved copy with its age. With no forecast at all, calendar jobs still appear, with plain field checks in place of weather timing. There is no "simulated" AI fallback: if the Claude API key isn't configured, the advisor says it is off and everything else keeps working.
- **No fake satellite or market feeds.** There is no free, keyless NDVI feed, so the app shows none. Market prices are WFP's monitored-market figures, shown with the market and month they come from; where there are none, prices are entered by the user.
- **No accounts.** Farms, ticks and budgets live in the browser's storage on the device. A backup file moves them to a new phone.
- **No unchecked translation.** Claude translates only the plan's text. The app compares the figures in every translated job with the English and keeps the English for any job where a number changed.
- **No double counting.** A store purchase whose cost was filed in a record book or a flock's money is not counted again as a store cost; one filed nowhere else counts as a whole-farm cost. A debt is not money until it is paid: each payment is filed once, and deleting it takes it back out of the book it went into.
- **No invented figures on the landing page.** Every number there is worked out by the app from the sample farm, and "Try a sample farm" opens the same records.
- **No guessed medicine or pesticide data.** Withdrawal periods and pre-harvest intervals differ by product, so the farmer copies them from the label and the app counts the days; a spray with no interval entered gets "read the label", never a made-up safe day. Vaccination timings that differ between products and vets are labelled as such.

## The agronomy

All logic is in `src/lib/` and is plain, tested TypeScript — no AI involved.

- **Crop calendar** (`crops.ts`): stage boundaries and FAO-56 stage lengths/Kc per crop, plus field operations by days after planting with rates in kg/ha *and* 50 kg bags (e.g. maize: basal NPK 15-15-15 8 bags/ha at 0–14 DAP; urea 2½ bags/ha at 28–42 DAP). Rates follow standard Nigerian extension guidance and should be adjusted to a soil test.
- **Water balance** (`engine/water.ts`): `Dr = Dr − Peff + Ks·Kc·ET0`, root depth growing through development, TAW from soil texture, stress when depletion exceeds `p·TAW`. Forecast rain is weighted by its probability. Initialised from the weather model's soil moisture. The farmer's log overrides the model: a rain-gauge reading replaces gridded rain for that day, irrigation is added, and "watered fully" refills the root zone.
- **Spray windows** (`engine/spray.ts`): daylight, wind 3–15 km/h (calm = inversion risk), no rain that hour or the 4 h after, ≤30 °C, RH ≥ 40%.
- **Plan** (`engine/plan.ts`): calendar tasks + weather timing + irrigation amount (mm and m³) + heavy-rain, heat-at-flowering and leaf-wetness disease alerts + rain-onset check before planting.
- **Livestock** (`livestock.ts`): health steps by age window. Where a source fixes the timing it is used as is: Newcastle disease Hitchner B1 at day old, La Sota at 1–2 weeks and Komarov at 7–10 weeks (Nigerian schedule); PPR from 3 months of age, then every 12 months (NVRI Vom); piglet iron at about day 3. Gumboro days, fowl pox age, deworming intervals and the yearly cattle vaccines vary by product and vet, and are shown as "check with your vet". Repeats count from the day a step was actually done; a group bought older starts with an unrecorded vaccine due on arrival. Feed: typical commercial broiler and pullet intake by week, layer mash at 115 g a day, catfish at a share of weighed body weight (7% below 5 g down to 1.2% above 600 g, after FAO guidance). Alerts: poultry losses of 3% in a week (or 1% and two birds in a day), any loss in a small herd, a 10% fall in the laying rate week on week, and forecast highs at or above each species' heat-stress temperature.
- **Sprays** (`sprays.ts`): a spray's safe day is its date plus the label's pre-harvest interval; the latest one holds the field, and the field is safe on that day. Banner and alert start a week before the harvest window, because that is when an interval can clash with picking. In a 2025 study, 40% of Nigerian tomato farmers harvested 1 to 5 days after spraying against a 7-day interval, and the EU stopped Nigerian dried beans in 2015 over dichlorvos residues.
- **Prices that cover the costs** (`livestock.ts`, `coverPrices`): per crate, the group's costs other than buying the birds since the first egg record, over the crates since then, shown only after four weeks of egg records kept on 80% of days (feed is bought in lumps, and a shorter run swings the figure); per animal, what has been spent less what has been received, over the animals still there; per kg, the same over their live weight at the last weighing. Rounded up.
- **Last price** (`lastPrice.ts`): spent, plus unpaid credit, less received, over the animals left, rounded up to ₦50. Next week's price is the offer for every animal left plus a week of feed, over the same animals; money already spent plays no part.
- **Agenda and alerts** (`agenda.ts`): one ordered list of crop jobs, animal health steps and own tasks, and the alerts built from the same data, with stable ids so a dismissed alert returns only when its facts change.

## Run it

```bash
npm install
cp .env.example .env    # add ANTHROPIC_API_KEY to enable the advisor (optional)
npm run dev             # http://localhost:3000
```

```bash
npm test                # unit tests: agronomy and livestock engines, store, tasks, alerts, data normalisers, API handler, calendar, backup, translation checks
npm run e2e             # browser tests on phone and desktop sizes (first run: npx playwright install chromium)
npm run lint            # strict TypeScript
npm run build && npm start
```

### Hosting

- **Vercel** — import the repo with the Vite preset. The static app is built from `dist/`, and `api/[route].ts` becomes a serverless function for every `/api/*` route. To turn on the AI advisor, add `ANTHROPIC_API_KEY` (and optionally `ANTHROPIC_MODEL`) under *Project → Settings → Environment Variables*, then redeploy.
- **Any Node host** — Render, Railway, Fly, Cloud Run, AI Studio, a VPS: `npm run build && npm start`. The server needs outbound HTTPS to `api.open-meteo.com`, `archive-api.open-meteo.com`, `rest.isric.org`, `nominatim.openstreetmap.org`, `data.humdata.org` (market prices) and `api.anthropic.com`.
- **Static only** — GitHub Pages, Netlify without functions, `vite preview`: deploy `dist/`. The app notices there is no server behind `/api` and fetches weather, climate, soil and place names straight from the public APIs in the browser. Only the Ask tab is unavailable, and it says so.

Express (`server.ts`) and the Vercel function share one implementation in `server/handlers.ts`.

Map tiles always load in the browser from `server.arcgisonline.com`.

## Layout

```
server.ts            Express server (local dev, Node hosts)
api/[route].ts       Vercel serverless function
server/handlers.ts   All /api routes: weather, climate, soil, place, prices, ask, diagnose, translate, health
server/sources.ts    Upstream fetch, trim (~15 KB weather bundle), cache per location
server/ai.ts         Claude prompts with Zod-validated structured output; no made-up fallback answers
src/Shell.tsx        Navigation: the five sections, floating sidebar on a computer, bottom bar and menu on a phone
src/lib/crops.ts     Crop knowledge base
src/lib/livestock.ts Animal knowledge base: health schedules, feed, losses, eggs, withdrawal periods
src/lib/engine/      stage, water, spray, soil, plan, economics, preview (the landing page's live card)
src/lib/             agenda (tasks and alerts), stock (the store), tasks, hub (farm-wide records),
                     ledger (whole-farm money), moni (savings and debts), fileMoney (where money is filed),
                     statement (the farm statement), report and reportImage (the week, as text and a picture),
                     tokens and printPage (design tokens for canvas and print), sampleFacts (landing figures),
                     seasons, calendar (iCalendar, field jobs and animal health), sprays (harvest intervals),
                     saveFile, backup, translate (figure check), records
src/screens/         Home (Today), Today (a field's plan), Weather, Field (soil and water), FieldMoney,
                     Animals, LastPrice, Health, Stock (Store), money/ (Overview, Savings, Owed, Statement),
                     Record, Ask, DesignSystem (How it looks), FarmForm, Backup, Welcome
src/components/icons.tsx  The icons, written by scripts/icons.mjs (two weights instead of six)
tests/               Vitest suites and weather fixtures
e2e/                 Playwright: every screen on phone and desktop sizes
```

## Data sources and licences

Phosphor Icons (MIT) · Open-Meteo (CC BY 4.0) · ERA5 / Copernicus Climate Change Service · ISRIC SoilGrids 2.0 (CC BY 4.0) · OpenStreetMap Nominatim (ODbL) · Esri World Imagery · FAO Irrigation and Drainage Paper 56 (Allen et al., 1998) · Saxton & Rawls, SSSAJ 70:1569 (2006).

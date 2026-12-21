# Nexus Agri: product requirements

Version: farm hub, rebrand. Users: smallholder farmers in Nigeria with crops and a few animals, and the extension agents who visit them. Device: a low-cost Android phone, outdoors, often on a weak signal.

## Must-haves

1. **Today.** One list of this week's jobs from every field and every animal group, with the day to do each one and why. Alerts (weather, losses, egg drops, low stock, money due) sit at the top of the same screen.
2. **Record in a few taps.** One place to write down eggs, losses, money spent, money received, rain, watering, store in or out, and jobs done. Each entry can be undone.
3. **Fields.** Per field: the week's plan (fertilizer timing and amounts, spray windows, water), weather, soil and water balance, and the field's own money tools (budget, buy list, record book, sell or store).
4. **Animals.** Layers, broilers, goats, sheep, pigs, cattle and catfish: head count, eggs, feed for the week, losses, and vaccination and deworming dates worked out from age.
5. **Money for the whole farm.** In, out and net by period; which field or group pays its way; where the money goes.
6. **Agric money (agri moni).**
   - Savings goals with the weekly amount needed to reach them.
   - Money owed both ways (buyers who owe you, dealers you owe), with payments filed once into the farm's money.
   - A printable farm statement for a bank, a microfinance lender or a cooperative.
7. **Works offline, no account.** Records stay on the phone. One-file backup that can be sent to WhatsApp or Drive and restored on a new phone.
8. **Languages.** The advisor answers in English, Pidgin, Hausa, Yorùbá and Igbo, and the weekly plan can be translated. The typeface draws every letter of those languages.
9. **Safe to harvest.** Each spray is recorded with the days its label says to wait before harvest. The field shows the first safe day, and a harvest or crop sale recorded before it carries a warning.

## Nice-to-haves

- The last 7 days as a picture to send on WhatsApp.
- Calendar reminders for the season's jobs.
- Photo check of a sick crop through the advisor.
- Listen to today's summary with the phone's voice.
- Market prices from WFP's monitored markets.
- Animal health dates in the phone calendar, with a 7 am alarm.
- What each crate of eggs, kilogram of live weight or animal has cost so far, so the farmer knows the price below which a sale loses money.

## Functional requirements

- The week's crop jobs come from the crop calendar, the forecast and the water balance; nothing is shown as advice that the engine did not compute.
- Animal health steps come from the species schedule and the group's age; timings that vary by product say so.
- Every amount of money is entered by the farmer or derived from entries; a store purchase counts once.
- Money owed is not income or spending until it is paid; marking a payment files it where the farmer chooses.
- A savings goal shows saved so far, what is left, weeks left and the amount per week to finish on time.
- The farm statement covers the last 12 months by month, by part of the farm, and lists debts and savings.
- Every record can be deleted; quick entries can be undone.
- Backups include every record and leave out caches.
- A spray's harvest interval is copied from the label, never guessed. With no interval entered, the app says to read the label and shows no safe day.
- The first safe harvest day is the spray date plus the interval; on a field with several sprays, the latest safe day counts.
- Harvest warnings reach Today only when the field is near harvest, so a spray early in the season does not raise an alert.
- Cost per crate counts the group's running costs (feed, medicine, other; not buying the birds) and its eggs from the first egg recorded. It shows only after four weeks of egg records kept on at least 80% of days and 10 crates, because feed is bought in lumps and a shorter run swings the figure.
- The price per animal and per kilogram is what has been spent less what has been received, over the animals still there; per kilogram uses the last weighing and is left out for laying flocks. Prices are rounded up, so selling at the price shown covers the costs recorded. Once money in covers money out, the screen says so instead.

## Non-functional requirements

- **Readable in sunlight:** light ground, body text contrast at least 4.5:1, large text 3:1, tap targets at least 44 px.
- **Low-cost phones:** one JavaScript bundle under 200 KB gzipped, no web fonts beyond one family in two weights, works with the network off after the first visit.
- **Languages:** every glyph of Hausa (ɓ ɗ ƙ ƴ), Yorùbá (ẹ ọ ṣ with tone marks), Igbo (ị ọ ụ ṅ) and the naira sign renders in the app's own typeface.
- **Privacy:** no accounts, no analytics, records never leave the phone unless the farmer shares them.
- **Accessibility:** keyboard reachable, visible focus, names on every control, reduced motion respected.
- **Motion:** only on things people touch, 150–300 ms.

## Colour suggestions

Tested for contrast on the page and panel grounds; see design.md for the full table.

| Role | Hex |
|---|---|
| Page | `#FFFFFF` |
| Panel (sidebar, sheets, toolbars) | `#F3F5F2` |
| Ink | `#15191C` |
| Field green (actions, the app's advice) | `#1C6B43` |
| Biro blue (what the farmer wrote) | `#2445A6` |
| Warning | `#8F5400` |
| Danger | `#B42318` |
| Water (charts) | `#0D6A84` |
| Soil (charts, costs) | `#835428` |

## Design direction

The farm's exercise book. Most farms already keep records in a school exercise book; the app keeps that habit and makes it talk back.

- What the app works out is printed in ink; what the farmer wrote shows in biro blue, so it is always clear which numbers are theirs.
- The record book is the one signature surface: ruled lines and a red margin, the dates in the margin, entries in biro blue.
- Everything else stays quiet: white pages, one typeface (Fira Sans, made for the small screens of low-cost phones), one icon set (Phosphor, regular), fully round buttons, no ambient motion.

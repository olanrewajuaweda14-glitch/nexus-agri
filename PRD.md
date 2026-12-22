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

- **Pest count (round four).** On a maize field, the fall armyworm job opens a count: five stops of ten plants, tap the plants with fresh damage. The app shows the share, the mark for the crop's stage and what to do. Every count is kept with its date.
- **Sale-day plan (round four).** On Animals: choose Christmas, New Year, Easter, Eid-el-Fitr, Eid-el-Kabir or a date of your own, and broilers, sheep or goats. The plan gives the dates to book, start, vaccinate, feed and sell, and puts them in your tasks or the phone calendar.
- **Last price.** A page in Animals for the moment a buyer names a price. It gives the least to take for one animal, says what the offer leaves or loses, and gives next week's price that would make another week of feed worth it. A group in the app fills it in from its own records; birds that aren't in the app are copied from the notebook.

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

- The pest count uses 5 stops of 10 plants. The share is plants with fresh damage over plants looked at. For maize fall armyworm the mark is 20% in early whorl (before day 25 in the crop table) and 40% in late whorl (day 25 to tasselling), from the CIMMYT field guide for Africa and a review of fall armyworm in sub-Saharan Africa. After tasselling the count is kept without a verdict. Other crops' scouting jobs keep the count and the trend without a verdict. Saving a count does not tick the job off, because a ticked weekly job leaves the list and the result with it.
- A count at or above the mark says to act in the next good spray window and links to the mix calculator, the spray record and the photo check. Below the mark it says when to count again (7 days).
- Last price is what has been spent, plus what was bought on credit and is still unpaid, less what has been received, over the animals left, rounded up to the next ₦50. Money buyers still owe is shown but not counted until it is paid. Layers and catfish are left out: they sell by the crate and by weight.
- Last price treats a blank as unknown, never as zero. When a group's records show no purchase cost, or no feed for broilers and pigs, the page says the true price is higher. A meat withdrawal period that is still running is shown above the offer.
- Next week's price is today's offer for every animal left plus one week of feed, over the same animals, rounded up to ₦50. Money already spent plays no part in it. The bags start from the app's feed guide for the animals' age and can be changed.
- The sale-day plan aims to have animals ready 3 days before the day. Broilers: 6, 7 or 8 weeks of growing (default 7); chicks booked 12 weeks before they arrive; vaccine dates from the broiler schedule the app already follows; feed from its broiler intake table, in 25 kg bags of starter (first 4 weeks) and finisher. Sheep and goats: lean animals bought 104 days before (14 days to settle, 90 days of fattening), dewormed and given PPR vaccine in the first week.
- Easter is worked out for any year. The Eid dates are the expected ones and the plan says so: the day depends on the moon and is announced in Nigeria by the Sultan of Sokoto. A date already too close for the plan moves to the next year and says why.

## Non-functional requirements

- **Readable in sunlight:** light ground, body text contrast at least 4.5:1, large text 3:1, tap targets at least 44 px.
- **Low-cost phones:** one JavaScript bundle under 200 KB gzipped, one font family in two small files from the app's own server (105 KB together), works with the network off after the first visit.
- **Languages:** every glyph of Hausa (ɓ ɗ ƙ ƴ), Yorùbá (ẹ ọ ṣ with tone marks), Igbo (ị ọ ụ ṅ) and the naira sign renders in the app's own typeface.
- **Privacy:** no accounts, no analytics, records never leave the phone unless the farmer shares them.
- **Accessibility:** keyboard reachable, visible focus, names on every control, reduced motion respected.
- **Motion:** only on things people touch, 150–300 ms.

## Colour suggestions

Tested for contrast on the paper and panel grounds; see design.md for the full table.

| Role | Hex |
|---|---|
| Paper (cards, sheets) | `#FFFFFF` |
| Panel (the page ground) | `#F2F3F6` |
| Ink | `#12152B` |
| Indigo (actions, the app's advice) | `#2B3990` |
| Indigo deep (the band, the sidebar) | `#161E4D` |
| Gold (now: today's date, Record, the next spray window) | `#F0B429` |
| Leaf (done, money in) | `#1E7A46` |
| Warning | `#8F5400` |
| Danger | `#B42318` |
| Water (charts) | `#0D6A84` |
| Soil (charts, costs) | `#835428` |

## Design direction

The farm's almanac, dyed in indigo. The first version looked like an exercise book and read as plain. This one borrows from two things already around Nigerian farms: indigo cloth, and the printed almanac or extension leaflet.

- Indigo has been dyed at the Kofar Mata pits in Kano for about five hundred years, and adire from Abeokuta and Ibadan uses the same blue. It is the colour of every action and of the app's advice.
- Gold, the colour of dry maize, marks now and nothing else: today's date, the Record button, the next spray window, today's last price.
- One signature surface: the adire band, an indigo panel with a resist-dye pattern and the day's number in gold. It opens Today and the landing page, and holds the price on Last price.
- One decision from the content: the season ruler, the crop's stages as one bar with today standing above it, on every field.
- One serif family, Merriweather, cut down to two small files made for this app: sturdy at 13 px on a cheap screen, fine at 72 px. One icon set (Phosphor, regular), fully round buttons, no ambient motion.

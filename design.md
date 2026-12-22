# Nexus Agri design system

Every screen reads its values from here, through the tokens in `src/index.css`. No hex value appears in a component. The live version of this page is in the app at `#design-system` (Menu, then How it looks).

## Direction

The farm's almanac, dyed in indigo.

- **Indigo** is Nigeria's oldest dye: the Kofar Mata pits in Kano have dyed cloth for five hundred years, and adire from Abeokuta and Ibadan is resist-dyed in the same blue. In the app it is the colour of every action and of the app's own advice.
- **Gold** is dry maize and the sun on a harvest morning. It marks *now* and nothing else: today's date, the Record button, the next spray window, and the price that holds today on Last price.
- **A serif almanac.** Farm almanacs and extension leaflets are printed books people trust. The app speaks in one serif family, set large where it matters: the day, the job, the amount.
- **The signature surface is the adire band**: an indigo panel with a resist-dye pattern, holding the day's number in gold. It opens Today and the landing page, and on Last price it holds the price. Nowhere else.
- **The decision that comes from the content is the season ruler**: every field shows its crop's stages as one bar, with a marker on today, because "what stage is my crop at" is the question behind every job.

Three things come from the farms and their content rather than from a template: indigo cloth, gold kept for *now*, and the season ruler. None of them has been tried with farmers yet.

## Colour

Two brand tokens (`indigo`, `gold`), status tokens, two data colours, neutrals. Contrast measured with the WCAG formula (body text needs 4.5:1; large text, control edges and marks 3:1).

| Token | Hex | Use | Contrast |
|---|---|---|---|
| `paper` | `#FFFFFF` | Cards, sheets, inputs being typed in | |
| `panel` | `#F2F3F6` | The page ground; the sunken parts inside a card (inputs at rest, segmented tracks, "how" boxes) | |
| `ink` | `#12152B` | Text | 18.0:1 on paper, 16.2:1 on panel |
| `ink-2` | `#454A62` | Secondary text | 8.7:1 on paper, 7.9:1 on panel |
| `ink-3` | `#5D637A` | Captions, units | 6.0:1 on paper, 5.4:1 on panel |
| `line` | `#D8DBE4` | Card edges, dividers (never the only edge of a control) | |
| `line-2` | `#E8EAF0` | Row dividers | |
| `control` | `#737891` | Input and tick-circle edges | 4.4:1 on paper, 3.9:1 on panel |
| `indigo` | `#2B3990` | Brand 1: actions, links, selection, the app's advice | 10.0:1 on paper; white on it 10.0:1 |
| `indigo-deep` | `#161E4D` | The adire band, the sidebar, pressed indigo | white on it 15.8:1 |
| `indigo-tint` | `#E8EAF6` | Selected backgrounds, the current section's pill | indigo on it 8.4:1 |
| `on-indigo-2` | `#B9BFE3` | Second-line text on `indigo-deep` | 8.8:1 on indigo-deep |
| `adire` | `#212A62` | The pattern lines in the band (decorative) | |
| `gold` | `#F0B429` | Brand 2: *now* (today's date, the Record button, the next spray window, today's last price) | on indigo-deep 8.5:1; ink on it 9.7:1; never text on paper (1.9:1) |
| `leaf` | `#1E7A46` | Done, good, success; crops in charts and the ruler | 5.4:1 on paper |
| `leaf-tint` | `#E2F1E7` | Done and success fills | leaf on it 4.6:1 |
| `warning` | `#8F5400` | Due soon, running low | 6.1:1 on paper |
| `warning-tint` | `#FBEFD6` | Warning fills | warning on it 5.4:1 |
| `danger` | `#B42318` | Overdue, losses, money behind | 6.6:1 on paper |
| `danger-tint` | `#FDE8E5` | Danger fills | danger on it 5.6:1 |
| `water` | `#0D6A84` | Rain and water in charts | 6.2:1 on paper |
| `water-tint` | `#E1F0F4` | Water fills | |
| `soil` | `#835428` | Costs in a field's charts | 6.4:1 on paper |
| `chart-in` | `#1E7A46` | Money in, on the money charts | 5.4:1 on paper |
| `chart-out` | `#C8A55B` | Money out, on the money charts | 2.3:1 on paper: never carries text, so every chart that uses it has a legend, a tooltip and a table |

Info has no colour of its own: it uses `ink-2` with an info icon.

The two chart colours pass the dataviz palette validator: colour-blind separation ΔE 17.9 (protanopia), normal vision ΔE 25.7, both past the floors of 8 and 15.

Gold never sits on paper as text or as the only sign of something: on light surfaces it is a fill with dark content on it (the Record button), and the today marker on the season ruler is `ink`.

Plant drawings have their own eight tokens (`plant-leaf`, `plant-leaf-light`, `plant-stem`, `plant-dry`, `plant-tassel`, `plant-flower`, `plant-fruit`, `plant-root`). They appear only in crop drawings.

Gradients: none. Transparency: only `.scrim`, ink at 40%, the dim behind the phone menu.

## Type

One family, **Merriweather** by Sorkin Type, shipped as two subsets built by `scripts/fonts.py`:

- **Nexus Serif** (`public/fonts/nexus-serif-v1.woff2`, 57 KB): weights 400 to 500 and optical sizes 18 to 144 in one variable file, with every Hausa (ɓ ɗ ƙ ƴ ʼ), Yorùbá (ẹ ọ ṣ ń ǹ and tone marks) and Igbo (ị ụ ṅ) letter and the naira sign. No kerning: at reading sizes the spacing holds, and kerning was three quarters of the file.
- **Nexus Display** (`public/fonts/nexus-display-v1.woff2`, 48 KB): weight 400 at optical size 72, kerned, English letters. Titles only. A title with a Hausa, Yorùbá or Igbo letter takes that letter from Nexus Serif.

Merriweather was chosen because, of about 200 families tested, it is one of 17 that draw every letter above and ₦ at both weights, and one of two of those with an optical-size axis: the same design is sturdy at 13px on a cheap screen and fine at 72px. The other, Playfair, sets figures in old style, which makes money tables hard to read. Merriweather's licence reserves its name, so the trimmed copies carry new names; the licence is in `public/fonts/OFL.txt`. Together the two files are 105 KB, against 138 KB for the Fira Sans files they replace, and they come from the app's own server, so the offline copy holds them too.

Weights 400 and 500 only. Titles and headings are 400; 500 is for labels, buttons and figures that need weight. Fixed rem scale. Line height is unitless.

| Token | Size | Line height | Face | Use |
|---|---|---|---|---|
| `text-numeral` | 4.5rem (72px) | 0.86 | Display | The day's number in the adire band |
| `text-display` | 3rem (48px) | 1.04 | Display | Closing call to action from 640px; the landing headline is `text-display-lg`, 4.25rem, from 640px |
| `text-title` | 2.125rem (34px) | 1.1 | Display | Screen title; the landing headline and closing call to action below 640px, where 48px broke the headline into four lines at 360px |
| `text-title-sm` | 1.75rem (28px) | 1.15 | Display | Landing section titles below 640px |
| `text-heading` | 1.375rem (22px) | 1.25 | Serif | Section heading |
| `text-lead` | 1.125rem (18px) | 1.55 | Serif | Subtitles, important lines |
| `text-body` | 1rem (16px) | 1.6 | Serif | Body |
| `text-label` | 0.875rem (14px) | 1.35 | Serif, 500 | Labels, buttons, chips |
| `text-caption` | 0.8125rem (13px) | 1.4 | Serif | Captions, units, meta |
| `text-figure` | 1.875rem (30px) | 1.05 | Serif, 500 | Key figures, tabular numerals |

Display sizes take -0.01em to -0.02em tracking. Figures use `tabular-nums lining-nums`. Headings use `text-wrap: balance`; paragraphs use `text-wrap: pretty`. Body measure stays under 70 characters. Optical size follows the font size (`font-optical-sizing: auto`), so captions get the sturdy cut and big figures the finer one.

## Radius

| Token | Value | Use |
|---|---|---|
| `radius-control` | 999px | Buttons, chips, segmented controls, the navigation pills |
| `radius-field` | 12px | Text inputs, selects |
| `radius-card` | 18px | Cards, the record book |
| `radius-sheet` | 24px | The adire band, the sidebar, the drawer, dialogs |

Buttons are fully round, so icons use Phosphor's regular weight, whose strokes end round.

Tailwind's own `rounded-lg`, `rounded-xl`, `rounded-2xl` and `rounded-3xl` point at `radius-field`, `radius-card` and `radius-sheet`, so no stray corner size can appear.

## Spacing

4px base. Steps: 4, 8, 12, 16, 20, 24, 32, 40, 56, 80. Tight inside a group (8–12), wider between groups (24–32), widest between sections (40–56). More space above a heading than below it. Cards sit 12px from the phone's edge; text inside them 16px.

## Elevation

White cards on the `panel` ground, each with a 1px `line` edge, separate the surfaces. One shadow exists, `shadow-float`, for things that float above the page (the drawer, the undo bar, the Record button): `0 8px 24px -12px` in ink at 35%. Tailwind's `shadow-md` to `shadow-2xl` point at the same value.

## Motion

Only on things people touch, 150–300 ms, ease-out `cubic-bezier(0.2, 0, 0, 1)`.

| What | Duration |
|---|---|
| Button press (scale 0.96) | 150ms |
| Icon nudge inside a button on hover (2px) | 150ms |
| The current tab's underline sliding to the tab you picked | 250ms |
| The segmented control's thumb sliding | 200ms |
| A job's tick: the circle fills and the tick draws | 200ms |
| The current section's pill in the phone bar | 200ms |
| Expand and collapse | 250ms |
| Drawer, undo bar | 300ms |

Nothing animates on page load. No counting numbers, no growing bars, no swaying plants. Reduced motion turns it all off.

## Icons

Phosphor, regular weight, one set across the app. The current section in the navigation uses the fill weight of the same icon. 20px in buttons, 24px in the navigation, 16px inline with text. Every icon that carries meaning has a text label next to it or an accessible name.

The icons live in `src/components/icons.tsx`, written by `node scripts/icons.mjs` from the Phosphor package with only those two weights. The package itself carries six weights of every icon and the bundler cannot drop the unused four: importing it directly added 186 KB to the download. Run the script after adding an icon; it picks up every name imported from `components/icons`.

## Components

**Buttons.** Fully round. Primary: `indigo` fill, white label. On the adire band: `gold` fill, `indigo-deep` label. Secondary: `paper` fill, `control` edge, ink label. Quiet: no fill or edge, `indigo` label. Danger: `danger` label, no fill. 44px tall by default, 36px small. A primary button that leads somewhere carries an arrow icon that moves 2px on hover. Disabled buttons drop to `line` fill and `ink-3` label and never move.

**Inputs.** 44px tall, `panel` fill, `control` edge, `radius-field`, 16px text so phones do not zoom. Focus: `paper` fill and a 2px `indigo` ring with 2px offset. Error: `danger` edge and a message under the field that names the problem and the fix.

**Controls.** Segmented control for 2–4 views of one thing: a `panel` track with a `paper` thumb that slides; chips that wrap for longer option sets; native select for long lists; checkboxes are round tick buttons with a name.

**Tabs.** Text tabs with a 2px `indigo` underline that slides to the active tab, for the places inside a section: a field's Plan, Weather, Soil and water, Money; Money's Overview, Savings, Owed, Statement, Store. A count in `danger` on `danger-tint` shows how many need attention.

**Status.** Chips and banners in four kinds: success (`leaf` on `leaf-tint`), warning, danger, info (`ink-2` on `panel`). A banner is a full-bordered box with a leading icon; never a stripe down one side.

**Holds.** An animal medicine's withdrawal period and a spray's harvest interval are danger banners that name the first safe day as "Tue 24 Dec", so nobody has to count. The same day appears on the job it holds up, in the alert, and as a warning in any form where a sale or harvest from it is recorded. A warning there never blocks the save: the farmer may be recording a part that was not treated.

**Cards.** `paper`, 1px `line` edge, `radius-card`, on the `panel` ground. No nested cards. No icon tile above a heading.

**The adire band (signature).** `indigo-deep`, `radius-sheet`, 12px from the phone's edge. The pattern is drawn in `adire`: rings for the tied circles of oniko cloth, combs and dots for the starch-painted eleko, in a 64px tile, kept to the band. The day's number in `text-numeral`, `gold`; the weekday and month beside it in `on-indigo-2`; the greeting in `text-title`, white; the next spray window behind a gold dot. Used on Today, on the landing page's hero and closing call to action, and on Last price, where the price takes the number's place (`text-display` at seven characters and `text-title` beyond, so it fits a small phone).

**The season ruler (from the content).** One bar per field, 8px tall, split into the crop's stages by their length: stages already passed in `leaf`, the stage now in `leaf` up to today and `line-2` after it, stages to come in `line-2`, 2px gaps between them. Today is a 3px `ink` marker that stands above the bar. The planting date sits under its left end and the start of the harvest window under its right. Used on Today's farm list and at the top of each field's plan.

**The record book.** Rows 40px apart on `line-2` rules, a 64px date column in `ink-3` with a `line` rule beside it, entries in ink. Money in is `leaf` with a plus; money out is ink with a minus. Used for the field record book, the animals' record, the latest money entries, a field's earlier pest counts and the steps of a sale-day plan (a step already due shows "Now" in `danger`).

**The tally.** One row per stop: the stop's name, then a full-round outline in `control` holding a 44px − button, the count in `text-lead` ("4 of 10") and a 44px + button. From 640px a ten-dot bar between them fills in `danger` as damaged plants are counted. The running share sits under the rows, and the verdict under that: `danger-tint` with a `danger` border and warning icon to act, `leaf-tint` with a `leaf` border below the mark, `panel` with a `line` border when there is no mark. Used for the pest count on a field's scouting jobs.

**Charts.** One chart per screen at most. Money: paired bars for the last 12 months, in (`chart-in`) and out (`chart-out`), 12px wide (16px from 640px) with a 4px rounded top and a 2px gap between the pair; one axis with round-number ticks, hairline `line-2` grid; a legend; a tooltip on hover, focus or tap; and a "Show as a table" switch. Water: `water` area and bars. Axis text in `text-caption`, `ink-3`. A field's costs: ranked single-colour `soil` bars, top five.

**Day strip.** Today's daylight hours as a row of cells coloured by spray conditions (good `leaf`, fair `leaf-tint` with a `leaf` edge, no `line-2`, past `panel`), a legend, a now-marker in ink, and one sentence that says the verdict in words.

**Printed pages.** The farm statement and the field record print from `src/lib/printPage.ts`, which builds its stylesheet from `src/lib/tokens.ts`: same family, same inks, red for money behind.

## Layout

- Five sections: Today, Fields, Animals, Money, Ask. Record is a page of its own, reached from every screen.
- Phone: a header on the `panel` ground with menu, title, Ask and alerts; a `paper` bottom bar with Today, Fields, Record, Animals, Money. The current section's icon is filled and sits in an `indigo-tint` pill. Record is a 52px `gold` circle with an `indigo-deep` plus, raised above the bar.
- Computer: a floating sidebar (inset 12px, `indigo-deep`, `radius-sheet`) with the Record button in gold at the top, the sections with the current one in an `indigo` pill with a filled icon, and the farm card and settings at the bottom.
- Content width: 720px for task screens, 960px for Today and Money.

## Banned here

Gradients, glass and blur, side stripes on boxes, kicker labels above headings, progress rings and sparklines as content, emoji or glyphs as icons, counting animations, page-load animation, hover shadows on buttons, raw hex values in components, gold as text on a light surface.

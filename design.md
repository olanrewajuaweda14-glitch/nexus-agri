# Nexus Agri design system

Every screen reads its values from here, through the tokens in `src/index.css`. No hex value appears in a component. The live version of this page is in the app at `#design-system` (Menu, then How it looks).

## Direction

The farm's exercise book. What the app works out is printed in ink. What the farmer wrote is in biro blue. The record book is the one signature surface: ruled lines, a red margin, dates in the margin. The rest stays quiet so the jobs and numbers carry the screen.

The decision that comes from the users: most smallholder farms already keep their records in a school exercise book, so the app keeps that picture and that habit.

## Colour

Two brand tokens (`field`, `biro`), status tokens, two data colours, neutrals. Contrast measured with the WCAG formula (body text needs 4.5:1, large text and control edges 3:1).

| Token | Hex | Use | Contrast |
|---|---|---|---|
| `paper` | `#FFFFFF` | Page ground | |
| `panel` | `#F3F5F2` | Sidebar, toolbars, sheets, inputs at rest | |
| `ink` | `#15191C` | Text | 17.7:1 on paper |
| `ink-2` | `#444C53` | Secondary text | 8.7:1 on paper, 8.0:1 on panel |
| `ink-3` | `#5F6870` | Captions, units | 5.7:1 on paper, 5.2:1 on panel |
| `line` | `#D8DDE1` | Card edges, dividers (never the only edge of a control) | |
| `line-2` | `#EBEEF0` | Row dividers | |
| `control` | `#737C84` | Input and checkbox edges | 4.3:1 on paper, 3.9:1 on panel |
| `field` | `#1C6B43` | Brand 1: primary actions, selection, the app's advice, success | 6.5:1 on paper; white on it 6.5:1 |
| `field-deep` | `#15553A` | Pressed and hover for `field` | white on it 8.8:1 |
| `field-tint` | `#E2F0E7` | Selected backgrounds, success fills | field on it 5.5:1 |
| `biro` | `#2445A6` | Brand 2: everything the farmer entered | 8.5:1 on paper, 7.7:1 on panel |
| `biro-tint` | `#E7ECFA` | Background behind the farmer's entries when grouped | biro on it 7.2:1 |
| `warning` | `#8F5400` | Due soon, running low | 6.1:1 on paper |
| `warning-tint` | `#FBEFD6` | Warning fills | warning on it 5.4:1 |
| `danger` | `#B42318` | Overdue, losses, money behind | 6.6:1 on paper |
| `danger-tint` | `#FDE8E5` | Danger fills | danger on it 5.6:1 |
| `water` | `#0D6A84` | Rain and water in charts | 6.2:1 on paper |
| `soil` | `#835428` | Costs in a field's charts | 6.4:1 on paper |
| `chart-in` | `#17703F` | Money in, on the money charts | 6.1:1 on paper |
| `chart-out` | `#C8A55B` | Money out, on the money charts | 2.3:1 on paper: never carries text, so every chart that uses it has a legend, a tooltip and a table |
| `ruled` | `#C9D6EE` | Ruled lines of the record book (decorative) | |
| `margin` | `#E3807A` | The record book's margin line (decorative) | |

Info has no colour of its own: it uses `ink-2` with an info icon.

The two chart colours were checked with the dataviz palette validator: colour-blind separation (protanopia) ΔE 21.2, normal vision ΔE 28.3, both well past the floor of 8 and 15. Field green and soil brown failed that check (ΔE 4.3 for protanopia), which is why the money charts have their own pair.

Plant drawings have their own eight tokens (`plant-leaf`, `plant-leaf-light`, `plant-stem`, `plant-dry`, `plant-tassel`, `plant-flower`, `plant-fruit`, `plant-root`), recoloured from the brand greens and the soil brown. They appear only in crop drawings.

Gradients: none. Transparency: only `.scrim`, ink at 40%, the dim behind the phone menu.

## Type

One family: **Fira Sans**, weights 400 and 500 only. Titles are set at 400; 500 is for labels, buttons and figures that need weight. Chosen because, of 12 families tested, it is one of three that draw every Hausa (ɓ ɗ ƙ ƴ), Yorùbá (ẹ ọ ṣ and tone marks) and Igbo (ị ọ ụ ṅ) letter and the naira sign, and it was drawn for the small screens of low-cost Firefox OS phones.

Fixed rem scale, ratio about 1.2. Line height is unitless.

| Token | Size | Line height | Weight | Use |
|---|---|---|---|---|
| `text-display` | 2.75rem (44px) | 1.1 | 400 | Landing headline (3.5rem from 640px) |
| `text-title` | 2rem (32px) | 1.15 | 400 | Screen title |
| `text-title-sm` | 1.625rem (26px) | 1.2 | 400 | Landing section titles below 640px, so two-line headlines stay two lines |
| `text-heading` | 1.375rem (22px) | 1.25 | 400 | Section heading |
| `text-lead` | 1.125rem (18px) | 1.5 | 400 | Subtitles, important lines |
| `text-body` | 1rem (16px) | 1.55 | 400 | Body |
| `text-label` | 0.875rem (14px) | 1.4 | 500 | Labels, buttons, chips |
| `text-caption` | 0.8125rem (13px) | 1.4 | 400 | Captions, units, meta |
| `text-figure` | 1.75rem (28px) | 1.1 | 500 | Key figures, tabular numerals |

Headings 22px and up take -0.01em tracking. Figures use `tabular-nums`. Headings use `text-wrap: balance`; paragraphs use `text-wrap: pretty`. Body measure stays under 70 characters.

## Radius

| Token | Value | Use |
|---|---|---|
| `radius-control` | 999px | Buttons, chips, segmented controls, inputs on the landing page |
| `radius-field` | 10px | Text inputs, selects |
| `radius-card` | 14px | Cards, panels, the record book |
| `radius-sheet` | 20px | Sidebar, drawer, dialogs |

Buttons are fully round, so icons use Phosphor's regular weight, whose strokes end round.

Tailwind's own `rounded-lg`, `rounded-xl`, `rounded-2xl` and `rounded-3xl` point at `radius-field`, `radius-card` and `radius-sheet`, so no stray corner size can appear.

## Spacing

4px base. Steps: 4, 8, 12, 16, 20, 24, 32, 40, 56, 80. Tight inside a group (8–12), wider between groups (24–32), widest between sections (40–56). More space above a heading than below it.

## Elevation

Borders, not shadows, separate surfaces. One shadow exists, `shadow-float`, for things that float above the page (the drawer, the undo bar): `0 8px 24px -12px` in ink at 35%. Tailwind's `shadow-md` to `shadow-2xl` point at the same value.

## Motion

Only on things people touch, 150–300 ms, ease-out `cubic-bezier(0.2, 0, 0, 1)`.

| What | Duration |
|---|---|
| Button press (scale 0.96) | 150ms |
| Icon nudge inside a button on hover (2px) | 150ms |
| Expand and collapse | 250ms |
| Drawer, undo bar | 300ms |

Nothing animates on page load. No counting numbers, no growing bars, no swaying plants. Reduced motion turns it all off.

## Icons

Phosphor, regular weight, one set across the app. The one exception is the current section in the navigation, which uses the fill weight of the same icon as its marker. 20px in buttons, 24px in the navigation, 16px inline with text. Every icon that carries meaning has a text label next to it or an accessible name.

The icons live in `src/components/icons.tsx`, written by `node scripts/icons.mjs` from the Phosphor package with only those two weights. The package itself carries six weights of every icon and the bundler cannot drop the unused four: importing it directly added 186 KB to the download. Run the script after adding an icon; it picks up every name imported from `components/icons`.

## Components

**Buttons.** Fully round. Primary: `field` fill, white label. Secondary: `paper` fill, `control` edge, ink label. Quiet: no fill or edge, `field` label. Danger: `danger` label, no fill. 44px tall by default, 36px small. A primary button that leads somewhere carries an arrow icon that moves 2px on hover. Disabled buttons drop to `line` fill and `ink-3` label and never move.

**Inputs.** 44px tall, `panel` fill, `control` edge, `radius-field`, 16px text so phones do not zoom. Focus: 2px `field` ring with 2px offset. Error: `danger` edge and a message under the field that names the problem and the fix.

**Controls.** Segmented control for 2–4 views of one thing; chips that wrap for longer option sets; native select for long lists; checkboxes are round tick buttons with a name.

**Tabs.** Text tabs with a 2px `field` underline on the active tab, for the places inside a section: a field's Plan, Weather, Soil and water, Money; Money's Overview, Savings, Owed, Statement, Store. A count in `danger` on `danger-tint` shows how many need attention.

**Status.** Chips and banners in four kinds: success (`field` on `field-tint`), warning, danger, info (`ink-2` on `panel`). A banner is a full-bordered box with a leading icon; never a stripe down one side.

**Holds.** An animal medicine's withdrawal period and a spray's harvest interval are danger banners that name the first safe day as "Tue 24 Dec", so nobody has to count. The same day appears on the job it holds up, in the alert, and as a warning in any form where a sale or harvest from it is recorded. A warning there never blocks the save: the farmer may be recording a part that was not treated.

**Cards.** `paper`, 1px `line` edge, `radius-card`. No nested cards. No icon tile above a heading.

**The record book (signature).** Ruled `ruled` lines every 36px, a `margin` line 64px from the left, dates in the margin in `ink-3`, entries in `biro`. Used for the field record book, the animals' record and the latest money entries.

**Charts.** One chart per screen at most. Money: paired bars for the last 12 months, in (`chart-in`) and out (`chart-out`), 12px wide (16px from 640px) with a 4px rounded top and a 2px gap between the pair; one axis with round-number ticks, hairline `line-2` grid; a legend; a tooltip on hover, focus or tap; and a "Show as a table" switch. Water: `water` area and bars. Axis text in `text-caption`, `ink-3`. A field's costs: ranked single-colour `soil` bars, top five.

**Day strip.** Today's daylight hours as a row of cells coloured by spray conditions (good `field`, fair `field-tint` with a `field` edge, no `line-2`, past `panel`), a legend, a now-marker in ink, and one sentence that says the verdict in words.

**Printed pages.** The farm statement and the field record print from `src/lib/printPage.ts`, which builds its stylesheet from `src/lib/tokens.ts`: same family, same inks, biro for the farmer's entries, red for money behind.

## Layout

- Five sections: Today, Fields, Animals, Money, Ask. Record is a page of its own, reached from every screen.
- Phone: header with menu, title, Ask and alerts; bottom bar with Today, Fields, Record, Animals, Money.
- Computer: a floating sidebar (inset 12px, `panel`, `radius-sheet`) with Record at the top, the sections with a clear marker on the current one (`paper` fill, `line` edge, filled icon), and the farm card and settings at the bottom.
- Content width: 720px for task screens, 960px for Today and Money.

## Banned here

Gradients, glass and blur, side stripes on boxes, kicker labels above headings, progress rings and sparklines as content, emoji or glyphs as icons, counting animations, page-load animation, hover shadows on buttons, raw hex values in components.

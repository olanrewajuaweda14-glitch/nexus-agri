# Research: what should this project be?

December 2026. The question: Nexus Agri had grown to about 22,000 lines, five sections and seven crops plus seven kinds of animal. Which one problem in it is worth a small project, and is there evidence for it?

**How far to trust this.** The findings come from web search extracts. The studies and news pages were blocked from the machine this was written on, so nobody has read them in full for this file. Open a source before quoting its number anywhere public. No farmer has been interviewed.

## What went wrong with the big version

The closest precedent is Farmspeak, a Nigerian poultry company that built a feature-rich farm manager app. GSMA's accelerator studied why farmers weren't using it: too much to enter every day and week (feed, water, eggs, weights), weak internet and data costs, and worry about who sees their figures. Farmers also got free answers on WhatsApp. [GSMA 1], [GSMA 2]

Nexus Agri asked for more than that app did: eggs, losses, money, rain, watering, sprays, store, jobs.

## The gap

**Farmers write the numbers down. They don't do the last sum.** In a 2026 study of 200 broiler farmers in Kogi State, 82.0% kept sales records, 76.5% feed purchases and 69.0% deaths. Only 29.0% kept profit and loss. Poor knowledge was ranked the most severe constraint, then low education. [Kogi]

**The farmer names the price, then bargains.** In a CGIAR study of Nigeria's chicken trade, 95% of the producers asked said producers set the price of live chickens, and most said the final price comes from bargaining. The one count found is 67 respondents, so treat it as a small sample. [CGIAR]

**Waiting costs feed.** After Christmas 2024, broilers that had sold for ₦20,000 in northern markets went for ₦13,000 to ₦16,000, and sellers were returning birds to farmers because they couldn't keep feeding them. [Daily Trust 1] Another report says some farms burned birds after a January and February crash. [Daily Trust 2]

**Costs are up this season.** Reports from November and December 2026 put a day-old broiler chick at ₦2,000 to ₦2,270 and a bag of feed at ₦24,000 to ₦25,800. One Abuja farmer put the cost of a six-week bird at ₦6,800 to ₦7,000. Farmers in Kebbi and Zamfara say they are selling below what pays. [Freedom], [Vanguard], [PM News], [Zootecnica]

So the moment to serve is a buyer at the gate asking "last price?" [BusinessDay] while the feed bag is running down.

## What already exists

| Tool | What it does | What it leaves out |
|---|---|---|
| [Poultry-Profit-Calculator] (code read) | Plans a batch before it starts, with break-even per kg | A guessed death rate, nothing on the cost of waiting, saves nothing |
| AgriProfit, AfroTools (listing only) | ROI, break-even and profit calculators | Not checked |
| My Poultry Manager, SmartBird, Poultry Farm Management App (listing only) | Full record keeping, profit and loss | Needs regular entry, which is what Farmspeak's users dropped |
| PoultryOS, India (listing only) | Shows the market rate beside a batch's break-even | Built for contract farms, part of a larger system |
| Poultry Predictor (listing only) | A hold or sell guide, marked "coming soon" | Not available yet |
| [Halaal Farms Ghana] | Works the cost of one more week by hand in a blog post | It's an article |

Break-even calculators are common. We found no simple standalone tool for "take this offer, or feed them another week?" The idea is easy to copy, so the advantage is being quick and plain, and nothing stronger.

## What was considered and dropped

| Part of Nexus Agri | Why it isn't the small project |
|---|---|
| Safe days after a spray | A real problem: about 40% of 1,556 tomato farmers harvested 1 to 5 days after spraying against a 7-day rule. [Frontiers] But the feature needs the farmer to copy the days from the label, and a government draft report found 67% of tomato farmers couldn't read label directions. [EAD] |
| Sale-day planner | Used once or twice a year. Hard to test, easy to forget |
| Weekly crop plan | Seven crops, weather, soil and water models. The largest part to keep right, with no farmer feedback on any of it |
| Farm book, savings, debts | Needs daily entry, and competes with the notebook that already works |
| AI advisor | Costs money per question and needs a connection |
| Loan statement | Only useful after a year of records |

## Weak points of the chosen idea

1. **Reach.** GSMA's figures have 51% of rural Nigerian adults owning an internet-enabled phone, and 33% using mobile internet. [IT Edge] This serves the better-connected half.
2. **It is used a few times per batch.** That suits a free tool. It doesn't suit a subscription.
3. **Farmers may already do the sum in their heads.** No study found says how many know their break-even. This is the first thing to ask them.
4. **This month is a poor test.** Broilers are short this Christmas and prices are reported 50 to 100% up in Lagos, so most offers will clear the cost. [Business AM] January and February are when the answer would matter.

## Test before building anything else

Ask ten broiler farmers with birds older than five weeks to work out their lowest price on paper, then with the app. Carry on if at least six get a figure that differs from their guess by ₦300 a bird or more, and at least three open it again without being asked. Stop if most already know their figure.

These marks are our own judgement. No source sets them.

## Sources

[GSMA 1]: https://www.gsma.com/solutions-and-impact/connectivity-for-good/mobile-for-development/blog/unlocking-the-productivity-of-smallholder-poultry-farming-in-nigeria-the-role-of-farm-level-data-in-farmspeaks-tailored-advisory-services/
[GSMA 2]: https://www.gsma.com/solutions-and-impact/connectivity-for-good/mobile-for-development/programme/agritech/five-key-lessons-from-scaling-digital-agriculture-services/
[Kogi]: https://www.ajol.info/index.php/jae/article/view/332636
[CGIAR]: https://cgspace.cgiar.org/server/api/core/bitstreams/787b1a7d-1d3c-490b-8445-e2380fe16ef6/content
[Daily Trust 1]: https://dailytrust.com/chicken-sellers-crash-prices-count-losses-over-low-christmas-patronage/
[Daily Trust 2]: https://dailytrust.com/day-old-chick-shortage-drives-up-prices-for-smallholder-farmers/
[Freedom]: https://freedomonline.com.ng/christmas-chicken-prices-rise-in-abuja-as-farmers-battle-high-feed-costs/
[Vanguard]: https://www.vanguardngr.com/2026/11/rising-feed-costs-threaten-poultry-livestock-farming-in-3-states/
[PM News]: https://pmnewsnigeria.com/2026/11/14/high-cost-of-feed-forces-poultry-farmers-out-of-business-in-kebbi-sokoto-zamfara/
[Zootecnica]: https://zootecnicainternational.com/featured/nigeria-poultry-feed-prices-smallholders/
[BusinessDay]: https://businessday.ng/?p=939070
[Poultry-Profit-Calculator]: https://github.com/drmahmud2-cmd/Poutry-Profit-Calculator-
[Halaal Farms Ghana]: https://halaalfarmsghana.com/blog/when-to-sell-broilers/
[Frontiers]: https://www.frontiersin.org/journals/sustainable-food-systems/articles/10.3389/fsufs.2025.1520943
[EAD]: https://ead.gov.ng/wp-content/uploads/2021/07/IFMP.pdf
[IT Edge]: https://www.itedgenews.africa/nigerias-mobile-internet-usage-gap-hits-140-million-despite-widespread-broadband-coverage/
[Business AM]: https://businessamlive.com/chicken-prices-double-as-day-old-chick-shortages-squeeze-festive-supply/

- Farmspeak: [GSMA 1], [GSMA 2]
- Record keeping: [Kogi]
- Who sets the price: [CGIAR]
- Prices and gluts: [Daily Trust 1], [Daily Trust 2], [Freedom], [Vanguard], [PM News], [Zootecnica], [Business AM]
- "Last price": [BusinessDay]
- Other tools: [Poultry-Profit-Calculator], [Halaal Farms Ghana]
- Dropped ideas: [Frontiers], [EAD]
- Phones: [IT Edge]

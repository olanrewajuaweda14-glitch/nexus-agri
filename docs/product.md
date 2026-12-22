# Last Price: what it is and the rules it follows

A buyer is standing at the pen asking "last price?" The farmer knows what they paid for chicks and feed, because it's in the notebook. What they don't have is the one figure that matters now: the least they can take for a bird, and what they'd need next week to make waiting worth the feed.

**Last Price** does that sum. One screen, one batch of broilers, totals copied from the notebook.

**Who has the problem, and what do they do about it today?**
Small broiler farmers in Nigeria with birds ready to sell. They keep sales and feed in a notebook and settle the price by bargaining, usually without a profit and loss sum.

**What does version one do that their workaround does not?**
It turns the notebook's totals into the lowest price that covers the batch, and says what price next week would have to reach to pay for another week of feed.

**What evidence would make us drop the idea?**
If most of ten farmers already know their lowest price to within ₦300 a bird, or fewer than three of them open the app a second time without being asked.

## Where it came from

This replaces Nexus Agri, a five-section farm app. The reasons, sources and weak points are in [research.md](research.md). The old app is in the git history up to commit `5fd3fc8`.

## Requirements

User: a small broiler farmer in Nigeria with birds at or near selling weight. Device: a low-cost Android phone, outdoors, often with no signal.

## Must-haves

1. **Last price.** The lowest price per bird that gets back everything spent on the batch, over the birds still alive and unsold.
2. **The offer.** Type what the buyer is offering. See whether it covers the cost and what selling every bird at that price leaves or loses.
3. **One more week.** What another week of feed costs, and the price next week has to reach for waiting to pay.
4. **From the notebook.** Totals only. No daily entry, no dates, no account.
5. **All sold.** When no birds are left, show what the batch made or lost.
6. **Works offline** after the first visit. The numbers stay on the phone.

## Nice-to-haves (not built)

- Pidgin, Hausa, Yorùbá and Igbo, once a speaker of each has written or checked the words.
- Sending the result on WhatsApp.
- Price per kilogram, for farmers who sell by weight.
- Layers, turkeys, catfish.

## Functional requirements

- Birds left = bought − died − sold. If that is below zero, say so and show no price.
- Spent = chicks + feed + everything else. Still to get back = spent − money received, never below zero.
- Last price = still to get back ÷ birds left, rounded **up** to the next ₦50, so the price shown always covers the cost.
- The last price needs three numbers: chicks bought, their cost, and feed so far. If birds have been sold, it also needs the money received. Until then the screen names what is missing. It never treats a blank one of these as zero.
- A week's feed = bags they finish in a week × price of a bag. Both come from the farmer. The app has no feed table, because intake differs from farm to farm.
- Next week's price = (offer × birds left + a week's feed) ÷ birds left, rounded up to the next ₦50. It compares waiting with taking today's offer, so money already spent plays no part.
- When the offer is below cost, say plainly that the money already spent is gone either way. A price below cost can still be the better choice.
- "If one bird dies that week" shows how much higher the price would have to go, because the same money then comes from fewer birds.
- Totals shown for the whole batch use the unrounded cost.
- The example is labelled as an example for as long as it is on screen and is never saved over the farmer's numbers.
- "Start a new batch" clears the numbers and can be undone.

## Known limits

- It leaves out labour, rent and light unless the farmer adds them under "everything else". A week of waiting counts feed only.
- Feed already in the store counts as a cost of waiting, as if it could be sold or kept for the next batch.
- It treats every bird as the same size.
- It can't tell what next week's price will be. It says what the price would have to be.

## Non-functional requirements

- **Readable in sunlight:** body text at least 4.5:1, large text 3:1, tap targets at least 44 px.
- **Small:** under 100 KB for the first visit, font included. Data cost is one of the reasons farmers gave for dropping a similar app.
- **Private:** no server, account or analytics.
- **Accessible:** keyboard reachable, visible focus, every input labelled, results announced, reduced motion respected.

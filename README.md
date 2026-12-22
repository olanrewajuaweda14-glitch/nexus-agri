# Last Price

**What's the least you can take for a bird?** Last Price is a one-screen web app for small broiler farmers in Nigeria. Copy a few totals from your notebook and it shows:

- the lowest price per bird that gets back everything you've spent on the batch;
- whether the buyer's offer covers that, and what the batch makes or loses at it;
- what price you'd need next week for another week of feed to be worth it.

No account, no daily entry. It works offline after the first visit, and the numbers stay on the device.

## Example

100 chicks bought, 4 died, ₦677,800 spent. Shared over 96 birds and rounded up to the next ₦50, the last price is **₦7,100**. A buyer offers ₦6,800, which loses ₦25,000 on the batch. But if the birds eat ₦103,200 of feed in a week, waiting only pays at **₦7,900 or more**. If next week looks no better, ₦6,800 today is the smaller loss.

## Run it

```bash
npm install
npm run dev
```

```bash
npm test
```

```bash
npm run e2e
```

`npm run build` writes a static site to `dist/`. Any static host will do; Vercel's Vite preset needs no settings and no environment variables.

## Where things are

| File | What's in it |
|---|---|
| `src/lib/batch.ts` | All the sums |
| `src/App.tsx`, `src/components/` | The screen |
| `src/index.css` | Colours, type and spacing as named tokens |
| `docs/product.md` | The rules the app follows and what it leaves out |
| `docs/field-test.md` | The sheet to take to ten farmers |
| `docs/research.md` | Why this and not the bigger app, with sources and weak points |

## History

This repository was Nexus Agri, a farm app with five sections. Its last version is commit `5fd3fc8`.

Not yet tried with farmers. The test to run first is in `docs/field-test.md`.

Type: Merriweather, trimmed (`public/fonts/OFL.txt`). Icons: Phosphor (MIT).

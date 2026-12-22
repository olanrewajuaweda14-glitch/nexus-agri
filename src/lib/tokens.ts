/**
 * The design tokens from design.md, for code that needs plain values: canvas
 * drawing, SVG colour mixing, Leaflet layers, the printable pages. CSS reads
 * the same tokens from src/index.css; tests/tokens.test.ts fails if the two
 * ever disagree.
 */
export const COLOR = {
  paper: '#ffffff',
  panel: '#f2f3f6',
  ink: '#12152b',
  ink2: '#454a62',
  ink3: '#5d637a',
  line: '#d8dbe4',
  line2: '#e8eaf0',
  control: '#737891',
  indigo: '#2b3990',
  indigoDeep: '#161e4d',
  indigoTint: '#e8eaf6',
  onIndigo2: '#b9bfe3',
  adire: '#212a62',
  gold: '#f0b429',
  leaf: '#1e7a46',
  leafTint: '#e2f1e7',
  warning: '#8f5400',
  warningTint: '#fbefd6',
  danger: '#b42318',
  dangerTint: '#fde8e5',
  water: '#0d6a84',
  waterTint: '#e1f0f4',
  soil: '#835428',
} as const;

/** Plant drawings, recoloured from the brand greens and the soil token. */
export const PLANT = {
  leaf: '#3a8a55',
  leafLight: '#7fb46d',
  stem: '#2f7448',
  dry: '#c8a55b',
  tassel: '#c9a23f',
  flower: '#b79ad0',
  fruit: '#c4452f',
  root: '#9a6a3c',
} as const;

/** Money in and out on charts (design.md, Charts). */
export const CHART = {
  in: '#1e7a46',
  out: '#c8a55b',
} as const;

export type ColorToken = keyof typeof COLOR;

/** WCAG contrast ratio between two `#rrggbb` colours (sRGB relative luminance). */
export function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

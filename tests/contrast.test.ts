import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
const color = (name: string) => {
  const hex = css.match(new RegExp(`--color-${name}:\\s*(#[0-9a-f]{6});`))?.[1];
  if (!hex) throw new Error(`no token ${name}`);
  return hex;
};
/** WCAG contrast ratio. */
function contrast(a: string, b: string) {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(color(a)), lum(color(b))].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

it.each([
  ['ink', 'paper'], ['ink', 'panel'], ['ink', 'indigo-tint'], ['ink', 'leaf-tint'], ['ink', 'danger-tint'],
  ['ink-2', 'panel'], ['ink-3', 'paper'], ['ink-3', 'panel'], ['indigo', 'panel'], ['indigo', 'paper'],
  ['paper', 'indigo-deep'], ['on-indigo-2', 'indigo-deep'], ['gold', 'indigo-deep'],
  ['leaf', 'leaf-tint'], ['danger', 'danger-tint'], ['danger', 'paper'],
])('%s text on %s is readable in sunlight (4.5:1)', (fg, bg) => {
  expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
});

it('input edges stand out from the card and the page (3:1)', () => {
  expect(contrast('control', 'paper')).toBeGreaterThanOrEqual(3);
  expect(contrast('control', 'panel')).toBeGreaterThanOrEqual(3);
});

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CHART, COLOR, PLANT, contrast } from '../src/lib/tokens';

const css = readFileSync(join(__dirname, '../src/index.css'), 'utf8');
const theme = css.slice(css.indexOf('@theme'), css.indexOf('@layer base'));
const kebab = (k: string) => k.replace(/([a-z])([A-Z0-9])/g, '$1-$2').toLowerCase();
const cssValue = (name: string) => theme.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1].trim().toLowerCase();

describe('design tokens', () => {
  it('index.css and tokens.ts hold the same colours', () => {
    for (const [k, v] of Object.entries(COLOR)) expect(cssValue(`color-${kebab(k)}`), k).toBe(v);
    for (const [k, v] of Object.entries(PLANT)) expect(cssValue(`color-plant-${kebab(k)}`), k).toBe(v);
    for (const [k, v] of Object.entries(CHART)) expect(cssValue(`color-chart-${kebab(k)}`), k).toBe(v);
  });

  it('every colour in the theme is a named token in tokens.ts', () => {
    const names = [...theme.matchAll(/--color-([a-z0-9-]+):/g)].map((m) => m[1]);
    const known = new Set([...Object.keys(COLOR).map(kebab), ...Object.keys(PLANT).map((k) => `plant-${kebab(k)}`), ...Object.keys(CHART).map((k) => `chart-${kebab(k)}`)]);
    expect(names.filter((n) => !known.has(n))).toEqual([]);
  });

  it('text pairs pass WCAG AA (design.md, Colour)', () => {
    const body: [string, string][] = [
      [COLOR.ink, COLOR.paper], [COLOR.ink2, COLOR.paper], [COLOR.ink3, COLOR.paper],
      [COLOR.ink, COLOR.panel], [COLOR.ink2, COLOR.panel], [COLOR.ink3, COLOR.panel],
      [COLOR.paper, COLOR.field], [COLOR.field, COLOR.paper], [COLOR.field, COLOR.fieldTint],
      [COLOR.biro, COLOR.paper], [COLOR.biro, COLOR.biroTint],
      [COLOR.warning, COLOR.warningTint], [COLOR.danger, COLOR.dangerTint], [COLOR.danger, COLOR.paper],
      [COLOR.water, COLOR.waterTint], [COLOR.water, COLOR.paper], [COLOR.soil, COLOR.paper],
    ];
    for (const [fg, bg] of body) expect(contrast(fg, bg), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    // Control borders only need 3:1 against what they sit on.
    expect(contrast(COLOR.control, COLOR.paper)).toBeGreaterThanOrEqual(3);
    expect(contrast(COLOR.control, COLOR.panel)).toBeGreaterThanOrEqual(3);
  });

  it('components use tokens, never raw hex colours', () => {
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const f of readdirSync(dir)) {
        const p = join(dir, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(tsx|ts|css)$/.test(f) && !p.endsWith('tokens.ts') && !p.endsWith('index.css')) {
          const src = readFileSync(p, 'utf8').replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, '');
          if (/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![\w-])/.test(src.replace(/['"`]#(?![0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?['"`])[a-z][\w-]*['"`]/g, ''))) offenders.push(p);
        }
      }
    };
    walk(join(__dirname, '../src'));
    expect(offenders).toEqual([]);
  });
});

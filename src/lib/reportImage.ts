/**
 * The week's report as a picture (1080 × 1350, the shape WhatsApp shows
 * best), drawn on the phone: no server, no data used.
 */
import type { WeekReport } from './report';
import { eggTrend, pct, weekLabel } from './report';
import { naira } from './format';
import { COLOR } from './tokens';
import { LOGO_PATHS } from '../components/Logo';

// Colours come from the design tokens: the adire band at the top, then the
// farm's figures on the record book's rules.
const C = {
  paper: COLOR.paper, ink: COLOR.ink, ink2: COLOR.ink2, ink3: COLOR.ink3, line: COLOR.line, line2: COLOR.line2,
  indigo: COLOR.indigo, deep: COLOR.indigoDeep, onDeep2: COLOR.onIndigo2, adire: COLOR.adire, gold: COLOR.gold,
  leaf: COLOR.leaf, danger: COLOR.danger,
};
const W = 1080;
const H = 1350;

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** The logo mark: the sun over three furrows, the same drawing as the app's logo. */
function mark(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 32, s / 32);
  ctx.fillStyle = C.indigo;
  ctx.beginPath();
  ctx.arc(16, 16, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C.gold;
  ctx.fill(new Path2D(LOGO_PATHS.sun));
  ctx.strokeStyle = C.onDeep2;
  ctx.lineWidth = 1.75;
  ctx.lineCap = 'round';
  ctx.stroke(new Path2D(LOGO_PATHS.furrows));
  ctx.restore();
}

/** The adire pattern, as in the app's band: tied rings, starch-painted combs and dots. */
function adire(ctx: CanvasRenderingContext2D, w: number, h: number, tile: number) {
  ctx.save();
  ctx.strokeStyle = C.adire;
  ctx.fillStyle = C.adire;
  ctx.lineWidth = 2.5;
  const k = tile / 64;
  for (let ty = 0; ty < h; ty += tile) {
    for (let tx = 0; tx < w; tx += tile) {
      ctx.save();
      ctx.translate(tx, ty);
      ctx.scale(k, k);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(16, 16, 9, 0, Math.PI * 2);
      ctx.moveTo(19.5, 16);
      ctx.arc(16, 16, 3.5, 0, Math.PI * 2);
      for (const cx of [40, 44, 48, 52, 56]) { ctx.moveTo(cx, 9); ctx.lineTo(cx, 23); }
      for (const cy of [41, 45, 49, 53]) { ctx.moveTo(9, cy); ctx.lineTo(23, cy); }
      ctx.stroke();
      for (const [cx, cy] of [[48, 48], [42, 42], [54, 42], [42, 54], [54, 54]]) {
        ctx.beginPath();
        ctx.arc(cx, cy, 1.75, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
  ctx.restore();
}

export async function reportImage(r: WeekReport): Promise<Blob> {
  // Use the app's two faces when they load; a system serif otherwise.
  const has = (spec: string) => document.fonts?.load(spec).then((f) => f.length > 0).catch(() => false) ?? Promise.resolve(false);
  const [serif, display] = await Promise.all([has('500 64px "Nexus Serif"'), has('400 68px "Nexus Display"')]);
  const font = (weight: 400 | 500, size: number) => `${weight} ${size}px ${serif ? '"Nexus Serif", ' : ''}Georgia, serif`;
  const title = (size: number) => `400 ${size}px ${display ? '"Nexus Display", ' : ''}${serif ? '"Nexus Serif", ' : ''}Georgia, serif`;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const pad = 72;

  // The band: indigo cloth with the adire pattern, holding who and when.
  const band = 312;
  ctx.fillStyle = C.paper;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = C.deep;
  ctx.fillRect(0, 0, W, band);
  adire(ctx, W, band, 96);
  mark(ctx, pad, 60, 52);
  ctx.fillStyle = C.onDeep2;
  ctx.font = font(500, 30);
  ctx.fillText('Nexus Agri', pad + 68, 96);
  ctx.fillStyle = C.paper;
  ctx.font = title(68);
  const name = wrap(ctx, r.farmName ?? 'My farm', W - pad * 2)[0];
  ctx.fillText(name, pad, 206);
  ctx.fillStyle = C.gold;
  ctx.beginPath();
  ctx.arc(pad + 7, 253, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C.onDeep2;
  ctx.font = font(400, 34);
  ctx.fillText(`The week of ${weekLabel(r)}`, pad + 28, 265);

  // The record book's rules under the band.
  const rule = 72;
  const margin = pad;
  ctx.strokeStyle = C.line2;
  ctx.lineWidth = 2;
  for (let yy = band + 48 + rule; yy < H - 100; yy += rule) {
    ctx.beginPath();
    ctx.moveTo(pad, yy);
    ctx.lineTo(W - pad, yy);
    ctx.stroke();
  }

  // The figures, written on the lines.
  const lines: { label: string; value: string; note: string; tone?: string }[] = [];
  if (r.eggs) lines.push({ label: 'Eggs', value: r.eggs.total.toLocaleString('en-NG'), note: [r.eggs.rate != null ? `${pct(r.eggs.rate)} laying` : '', eggTrend(r) ?? ''].filter(Boolean).join(', ') });
  if (r.money.in || r.money.out) lines.push({ label: r.money.net >= 0 ? 'Money ahead' : 'Money behind', value: naira(Math.abs(r.money.net), true), note: `In ${naira(r.money.in, true)}, out ${naira(r.money.out, true)}`, tone: r.money.net >= 0 ? C.leaf : C.danger });
  if (r.rainMm != null) lines.push({ label: 'Rain', value: `${Math.round(r.rainMm)} mm`, note: 'Over the 7 days' });
  // Birds, goats and fish don't add up to one number, so the line is about losses and the counts go underneath.
  if (r.animals.length) lines.push({ label: 'Animals lost', value: r.losses ? r.losses.toLocaleString('en-NG') : 'None', note: r.animals.map((a) => a.head).join(', '), tone: r.losses ? C.danger : undefined });

  let y = band + 48;
  for (const t of lines.slice(0, 4)) {
    ctx.fillStyle = C.ink2;
    ctx.font = font(400, 30);
    ctx.fillText(t.label, margin, y + rule - 20);
    ctx.fillStyle = t.tone ?? C.ink;
    ctx.font = font(500, 64);
    ctx.textAlign = 'right';
    ctx.fillText(wrap(ctx, t.value, 420)[0], W - pad, y + rule * 2 - 18);
    ctx.textAlign = 'left';
    ctx.fillStyle = C.ink3;
    ctx.font = font(400, 28);
    ctx.fillText(wrap(ctx, t.note, W - margin - pad - 440)[0] ?? '', margin, y + rule * 2 - 22);
    y += rule * 2;
  }

  // Fields and animals, one line each.
  const rows = [...r.fields.map((f) => ({ a: f.name, b: f.line })), ...r.animals.map((a) => ({ a: a.name, b: a.head }))];
  for (const row of rows.slice(0, 5)) {
    if (y + rule > H - 140) break;
    ctx.fillStyle = C.ink;
    ctx.font = font(500, 32);
    const a = wrap(ctx, row.a, 360)[0];
    ctx.fillText(a, margin, y + rule - 20);
    ctx.fillStyle = C.ink2;
    ctx.font = font(400, 30);
    ctx.fillText(wrap(ctx, row.b, W - margin - pad - 380)[0], margin + 380, y + rule - 20);
    y += rule;
  }

  ctx.fillStyle = C.ink3;
  ctx.font = font(400, 26);
  ctx.fillText('Recorded with Nexus Agri. Only what was written down is counted.', margin, H - 56);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not draw the report'))), 'image/png'));
}

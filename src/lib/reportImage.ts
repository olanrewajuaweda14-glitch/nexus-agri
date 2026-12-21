/**
 * The week's report as a picture (1080 × 1350, the shape WhatsApp shows
 * best), drawn on the phone: no server, no data used.
 */
import type { WeekReport } from './report';
import { eggTrend, pct, weekLabel } from './report';
import { naira } from './format';
import { COLOR } from './tokens';

// Colours come from the design tokens. The page is the record book: white
// paper, blue ruling, a red margin, and the farm's own figures in biro blue.
const C = { paper: COLOR.paper, ink: COLOR.ink, ink2: COLOR.ink2, ink3: COLOR.ink3, line: COLOR.line, field: COLOR.field, fieldTint: COLOR.fieldTint, danger: COLOR.danger, biro: COLOR.biro, ruled: COLOR.ruled, margin: COLOR.margin };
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

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** The logo mark: a sprout over three furrows, the same drawing as the app's logo. */
function mark(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 32, s / 32);
  ctx.fillStyle = C.field;
  roundRect(ctx, 0, 0, 32, 32, 8);
  ctx.fill();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = C.fieldTint;
  ctx.lineWidth = 1.4;
  for (const yy of [22, 17.5, 13]) {
    ctx.beginPath();
    ctx.moveTo(6, yy);
    ctx.lineTo(26, yy);
    ctx.stroke();
  }
  ctx.strokeStyle = C.paper;
  ctx.lineWidth = 2;
  ctx.stroke(new Path2D('M16 25V11m0 0c0-3 2.5-5 6-5 0 3.5-2.5 5.5-6 5Zm0 3c0-2.6-2.2-4.4-5.2-4.4 0 3 2.2 4.8 5.2 4.4Z'));
  ctx.restore();
}

export async function reportImage(r: WeekReport): Promise<Blob> {
  // Use the app's typeface when it is available; the system sans otherwise.
  const family = await document.fonts
    ?.load('500 64px "Fira Sans"')
    .then((f) => (f.length ? '"Fira Sans"' : 'sans-serif'))
    .catch(() => 'sans-serif') ?? 'sans-serif';
  const font = (weight: 400 | 500, size: number) => `${weight} ${size}px ${family}, sans-serif`;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const pad = 72;
  const margin = 132;
  const rule = 72;

  // The page: ruled lines below the heading, the margin down the left.
  ctx.fillStyle = C.paper;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = C.ruled;
  ctx.lineWidth = 2;
  for (let yy = 360; yy < H - 100; yy += rule) {
    ctx.beginPath();
    ctx.moveTo(0, yy);
    ctx.lineTo(W, yy);
    ctx.stroke();
  }
  ctx.strokeStyle = C.margin;
  ctx.beginPath();
  ctx.moveTo(margin - 28, 0);
  ctx.lineTo(margin - 28, H);
  ctx.stroke();

  // Who and when.
  mark(ctx, margin, 64, 52);
  ctx.fillStyle = C.ink;
  ctx.font = font(500, 30);
  ctx.fillText('Nexus Agri', margin + 68, 100);
  ctx.font = font(400, 68);
  const name = wrap(ctx, r.farmName ?? 'My farm', W - margin - pad)[0];
  ctx.fillText(name, margin, 214);
  ctx.fillStyle = C.ink2;
  ctx.font = font(400, 36);
  ctx.fillText(`The week of ${weekLabel(r)}`, margin, 272);

  // The figures, written on the lines. What the farm recorded is in biro blue.
  const lines: { label: string; value: string; note: string; tone?: string }[] = [];
  if (r.eggs) lines.push({ label: 'Eggs', value: r.eggs.total.toLocaleString('en-NG'), note: [r.eggs.rate != null ? `${pct(r.eggs.rate)} laying` : '', eggTrend(r) ?? ''].filter(Boolean).join(', ') });
  if (r.money.in || r.money.out) lines.push({ label: r.money.net >= 0 ? 'Money ahead' : 'Money behind', value: naira(Math.abs(r.money.net), true), note: `In ${naira(r.money.in, true)}, out ${naira(r.money.out, true)}`, tone: r.money.net >= 0 ? undefined : C.danger });
  if (r.rainMm != null) lines.push({ label: 'Rain', value: `${Math.round(r.rainMm)} mm`, note: 'Over the 7 days' });
  // Birds, goats and fish don't add up to one number, so the line is about losses and the counts go underneath.
  if (r.animals.length) lines.push({ label: 'Animals lost', value: r.losses ? r.losses.toLocaleString('en-NG') : 'None', note: r.animals.map((a) => a.head).join(', '), tone: r.losses ? C.danger : undefined });

  let y = 360;
  for (const t of lines.slice(0, 4)) {
    ctx.fillStyle = C.ink2;
    ctx.font = font(400, 30);
    ctx.fillText(t.label, margin, y + rule - 20);
    ctx.fillStyle = t.tone ?? C.biro;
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

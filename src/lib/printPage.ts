import { COLOR } from './tokens';

/**
 * Printable pages (a field's record book, the farm statement) open in a new
 * window and print from there. Their colours and type come from the same
 * tokens as the app, so a printed page looks like the screen it came from.
 */

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const FONT = "'Nexus Serif', Georgia, serif";
const DISPLAY = "'Nexus Display', 'Nexus Serif', Georgia, serif";

/** The app's own font files, by full address: the print window starts as about:blank. */
const fontFaces = (origin: string) =>
  `@font-face{font-family:'Nexus Serif';src:url('${origin}/fonts/nexus-serif-v1.woff2') format('woff2');font-weight:400 500}` +
  `@font-face{font-family:'Nexus Display';src:url('${origin}/fonts/nexus-display-v1.woff2') format('woff2');font-weight:400;unicode-range:U+0020-007E,U+00A0-00FF,U+2010-2026,U+20A6,U+2212}`;

export const PRINT_CSS = [
  `body{font:14px/1.5 ${FONT};color:${COLOR.ink};margin:32px;max-width:760px}`,
  `h1{font:400 28px/1.15 ${DISPLAY};letter-spacing:-0.01em;margin:0}`,
  `h2{font:500 15px/1.3 ${FONT};margin:28px 0 4px}`,
  `p{margin:4px 0;color:${COLOR.ink2}}`,
  `table{width:100%;border-collapse:collapse;margin-top:8px}`,
  `th,td{text-align:left;padding:6px 8px;border-bottom:1px solid ${COLOR.line}}`,
  `th{font-size:12px;font-weight:500;color:${COLOR.ink2}}`,
  `tfoot td{font-weight:500;border-bottom:0;border-top:1px solid ${COLOR.ink}}`,
  `.n{text-align:right;font-variant-numeric:tabular-nums}`,
  `.neg{color:${COLOR.danger}}`,
  `.sum{display:flex;flex-wrap:wrap;gap:12px 32px;margin-top:16px;color:${COLOR.ink2}}`,
  `.sum b{display:block;font-size:20px;font-weight:500;color:${COLOR.ink};font-variant-numeric:tabular-nums}`,
  `.note{font-size:12px;color:${COLOR.ink3}}`,
  `footer{margin-top:28px;font-size:12px;color:${COLOR.ink3}}`,
  `@page{margin:16mm}`,
].join('');

/** Opens the page and the print dialog. False when the browser blocked the new window. */
export function openPrint(title: string, body: string): boolean {
  const w = window.open('', '_blank');
  if (!w) return false;
  w.document.write(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(title)}</title>` +
      `<style>${fontFaces(location.origin)}${PRINT_CSS}</style></head><body>${body}<script>window.onload=()=>document.fonts.ready.then(()=>window.print())</script></body></html>`,
  );
  w.document.close();
  return true;
}

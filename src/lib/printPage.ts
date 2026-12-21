import { COLOR } from './tokens';

/**
 * Printable pages (a field's record book, the farm statement) open in a new
 * window and print from there. Their colours and type come from the same
 * tokens as the app, so a printed page looks like the screen it came from.
 */

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const FONT = "'Fira Sans', system-ui, sans-serif";

export const PRINT_CSS = [
  `body{font:14px/1.5 ${FONT};color:${COLOR.ink};margin:32px;max-width:760px}`,
  `h1{font:400 26px/1.2 ${FONT};margin:0}`,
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
      `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fira+Sans:wght@400;500&display=swap">` +
      `<style>${PRINT_CSS}</style></head><body>${body}<script>window.onload=()=>window.print()</script></body></html>`,
  );
  w.document.close();
  return true;
}

/** Starts a download of `text` as a file. Works offline: nothing leaves the phone. */
export function saveFile(text: string, name: string, type: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/** A file name made from something the farmer typed: "Back plot" → "back-plot". */
export const fileSlug = (s: string) => s.replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'farm';

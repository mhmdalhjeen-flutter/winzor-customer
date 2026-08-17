/** Trigger a browser download for a data URL (e.g. PNG from canvas/QR). */
export function downloadDataUrl(filename, dataUrl) {
  if (!dataUrl) return;
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

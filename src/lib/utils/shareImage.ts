// Turns a DOM node into a PNG and shares or downloads it.
// html-to-image is loaded on demand so it never weighs on the initial page load.

export async function renderPng(node: HTMLElement, width: number, height: number): Promise<Blob> {
  const { toBlob } = await import('html-to-image');
  const options = { width, height, pixelRatio: 1, cacheBust: true };
  // Safari sometimes leaves images out of the first render; a warm-up pass fixes it.
  await toBlob(node, options).catch(() => null);
  const blob = await toBlob(node, options);
  if (!blob) throw new Error('Could not render the image');
  return blob;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Opens the native share sheet with the image where supported (mostly phones); otherwise downloads it. */
export async function shareOrDownload(blob: Blob, filename: string, text: string, url: string): Promise<'shared' | 'downloaded'> {
  const file = new File([blob], filename, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text, url });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return 'shared';
    }
  }
  downloadBlob(blob, filename);
  return 'downloaded';
}

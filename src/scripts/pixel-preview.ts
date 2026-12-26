import '../styles/pixel-preview.css';

type Frame = { name: string; load: () => Promise<Blob | null> };

// Inspect the exact encoded file. Keep only the selected monitor decoded.
export function openPixelPreview(frames: Frame[]) {
  if (!frames.length) return;
  document.querySelectorAll<HTMLDialogElement>('dialog.pixel-preview').forEach((existing) => {
    if (existing.open) existing.close();
    else existing.remove();
  });
  const dialog = document.createElement('dialog');
  dialog.className = 'pixel-preview';
  dialog.setAttribute('aria-label', 'Full resolution detail');
  dialog.innerHTML = `
    <header>
      <strong>Actual pixels</strong>
      <select aria-label="Screen to inspect"></select>
      <button type="button" autofocus>Close</button>
    </header>
    <div class="pixel-window" tabindex="0" role="region" aria-label="Image detail. Scroll to move."></div>
    <p role="status"></p>`;
  const select = dialog.querySelector('select')!;
  const viewport = dialog.querySelector<HTMLElement>('.pixel-window')!;
  const status = dialog.querySelector('p')!;
  const close = dialog.querySelector('button')!;
  select.hidden = frames.length === 1;
  frames.forEach(({name}, index) => select.add(new Option(name, String(index))));
  let generation = 0;
  const activeUrls = new Set<string>();
  let image: HTMLImageElement | undefined;
  const revokeAllUrls = () => {
    for (const url of activeUrls) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        /* ignore already-revoked URLs */
      }
    }
    activeUrls.clear();
  };
  function clearImage() {
    if (image) {
      image.src = '';
      image.removeAttribute('src');
    }
    viewport.replaceChildren();
    image = undefined;
    revokeAllUrls();
  }
  function resize() {
    if (!image) return;
    const density = window.devicePixelRatio || 1;
    image.style.width = image.naturalWidth / density + 'px';
    image.style.height = image.naturalHeight / density + 'px';
    viewport.scrollLeft = (viewport.scrollWidth - viewport.clientWidth) / 2;
    viewport.scrollTop = (viewport.scrollHeight - viewport.clientHeight) / 2;
  }
  async function show() {
    const request = ++generation;
    clearImage();
    status.textContent = 'Loading full resolution…';
    const frame = frames[select.selectedIndex];
    let blobUrl = '';
    try {
      const blob = await frame.load();
      if (!dialog.open || request !== generation) return;
      if (!blob) throw new Error();
      const next = new Image();
      next.alt = frame.name;
      next.draggable = false;
      blobUrl = URL.createObjectURL(blob);
      activeUrls.add(blobUrl);
      next.src = blobUrl;
      await next.decode();
      if (!dialog.open || request !== generation) {
        next.src = '';
        if (activeUrls.delete(blobUrl)) URL.revokeObjectURL(blobUrl);
        return;
      }
      image = next;
      viewport.append(next);
      resize();
      status.textContent = next.naturalWidth + ' × ' + next.naturalHeight + ' · 100% · Drag or scroll to inspect';
    } catch {
      if (blobUrl && activeUrls.delete(blobUrl)) {
        try {
          URL.revokeObjectURL(blobUrl);
        } catch {
          /* noop */
        }
      }
      if (request !== generation || !dialog.open) return;
      clearImage();
      status.textContent = 'Full resolution unavailable. Close and try again.';
    }
  }
  // Touch and keyboard use native scrolling.
  let drag: {x:number; y:number} | undefined;
  viewport.onpointerdown = e => {
    if (e.pointerType === 'touch' || e.button !== 0 || !image) return;
    drag = {x:e.clientX + viewport.scrollLeft, y:e.clientY + viewport.scrollTop};
    viewport.setPointerCapture(e.pointerId);
  };
  viewport.onpointermove = e => {
    if (!drag) return;
    viewport.scrollLeft = drag.x - e.clientX;
    viewport.scrollTop = drag.y - e.clientY;
  };
  viewport.onlostpointercapture = () => { drag = undefined; };
  const cleanup = () => {
    generation++;
    window.removeEventListener('resize', resize);
    window.removeEventListener('pagehide', cleanup);
    clearImage();
    dialog.remove();
  };
  close.onclick = () => dialog.close();
  dialog.onclose = cleanup;
  select.onchange = show;
  document.body.append(dialog);
  dialog.showModal();
  window.addEventListener('resize', resize);
  window.addEventListener('pagehide', cleanup);
  void show();
}

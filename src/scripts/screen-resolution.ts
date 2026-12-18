import { analyzeScreenMetrics } from '../lib/tools-math';

interface WindowWithToast extends Window {
  whToast?: (msg: string) => void;
}

const win = window as WindowWithToast;
const root = document.getElementById('screen-res-app');

if (root) {
  const idealEl = document.getElementById('sr-ideal');
  const physEl = document.getElementById('sr-physical');
  const dprEl = document.getElementById('sr-dpr');
  const viewEl = document.getElementById('sr-viewport');
  const aspectEl = document.getElementById('sr-aspect');
  const adviceEl = document.getElementById('sr-advice');
  const ctaEl = document.getElementById('sr-cta') as HTMLAnchorElement | null;
  const copyBtn = document.getElementById('sr-copy-btn') as HTMLButtonElement | null;
  const desktopSection = document.getElementById('sr-picks-desktop');
  const phoneSection = document.getElementById('sr-picks-phone');
  const picksContainer = document.getElementById('sr-picks-container');

  let lastSummary = '';

  const update = () => {
    const info = analyzeScreenMetrics({
      screenWidth: window.screen.width,
      screenHeight: window.screen.height,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
      dpr: window.devicePixelRatio || 1,
    });

    if (idealEl) idealEl.textContent = `${info.idealW} × ${info.idealH} px`;
    if (physEl) physEl.textContent = `${info.physicalW} × ${info.physicalH} px`;
    if (dprEl) dprEl.textContent = info.dprLabel;
    if (viewEl) viewEl.textContent = `${info.viewportW} × ${info.viewportH} px`;
    if (aspectEl) aspectEl.textContent = info.aspectRatio;
    if (adviceEl) adviceEl.textContent = info.advice;
    if (ctaEl) {
      ctaEl.setAttribute('href', info.ctaHref);
      ctaEl.textContent = `${info.ctaLabel} →`;
    }

    lastSummary = [
      `Ideal Wallpaper Size: ${info.idealW}×${info.idealH} px`,
      `Physical Resolution: ${info.physicalW}×${info.physicalH} px`,
      `Display Scaling (DPR): ${info.dprLabel}`,
      `CSS Viewport: ${info.viewportW}×${info.viewportH} px`,
      `Aspect Ratio: ${info.aspectRatio}`,
    ].join('\n');

    // Place the matching device gallery first without hiding the alternate set.
    if (picksContainer && desktopSection && phoneSection) {
      if (info.orientation === 'portrait') {
        picksContainer.prepend(phoneSection);
      } else {
        picksContainer.prepend(desktopSection);
      }
    }
  };

  copyBtn?.addEventListener('click', async () => {
    if (!lastSummary) update();
    try {
      await navigator.clipboard.writeText(lastSummary);
      const orig = copyBtn.textContent || 'Copy screen specs';
      copyBtn.textContent = 'Copied!';
      win.whToast?.('Screen specs copied');
      setTimeout(() => {
        copyBtn.textContent = orig;
      }, 1600);
    } catch {
      win.whToast?.('Could not copy to clipboard');
    }
  });

  update();
  window.addEventListener('resize', update, { passive: true });
}

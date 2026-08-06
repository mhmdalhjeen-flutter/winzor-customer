import { useEffect } from 'react';

const HEADER_SELECTOR = '.app-header';
const BANNER_SELECTOR = '.network-status-banner';

function readOffset() {
  const header = document.querySelector(HEADER_SELECTOR);
  const banner = document.querySelector(BANNER_SELECTOR);
  const headerH = header ? Math.round(header.getBoundingClientRect().height) : 0;
  const bannerH = banner ? Math.round(banner.getBoundingClientRect().height) : 0;

  document.documentElement.style.setProperty('--app-header-height', `${headerH}px`);
  document.documentElement.style.setProperty('--app-sticky-top', `${headerH + bannerH}px`);
}

/**
 * Keeps CSS sticky offsets in sync with the real header (and offline banner) height.
 */
export default function StickyOffsetSync() {
  useEffect(() => {
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(readOffset);
    };

    const ro = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(schedule)
      : null;

    const observeTargets = () => {
      if (!ro) {
        schedule();
        return;
      }
      ro.disconnect();
      const header = document.querySelector(HEADER_SELECTOR);
      const banner = document.querySelector(BANNER_SELECTOR);
      if (header) ro.observe(header);
      if (banner) ro.observe(banner);
      schedule();
    };

    observeTargets();

    const mo = typeof MutationObserver !== 'undefined'
      ? new MutationObserver(observeTargets)
      : null;

    // Only watch the chrome area for banner mount/unmount — not the whole app tree.
    const chromeRoot = document.querySelector('.app-header')?.parentElement || document.body;
    mo?.observe(chromeRoot, { childList: true, subtree: true });

    window.addEventListener('resize', schedule);
    window.addEventListener('orientationchange', schedule);

    return () => {
      cancelAnimationFrame(frame);
      ro?.disconnect();
      mo?.disconnect();
      window.removeEventListener('resize', schedule);
      window.removeEventListener('orientationchange', schedule);
    };
  }, []);

  return null;
}

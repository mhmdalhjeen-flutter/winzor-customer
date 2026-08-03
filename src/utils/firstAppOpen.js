const FIRST_OPEN_KEY = 'appFirstOpenAt';
const BANNER_VISIBLE_DAYS = 10;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Record the timestamp of the user's first app open (once, never overwritten). */
export function initFirstAppOpen() {
  try {
    if (localStorage.getItem(FIRST_OPEN_KEY)) return;

    const isReturningUser = localStorage.getItem('firstVisit') === 'false'
      || localStorage.getItem('token')
      || localStorage.getItem('user');

    if (isReturningUser) {
      localStorage.setItem(
        FIRST_OPEN_KEY,
        String(Date.now() - (BANNER_VISIBLE_DAYS + 1) * MS_PER_DAY),
      );
    } else {
      localStorage.setItem(FIRST_OPEN_KEY, String(Date.now()));
    }
  } catch {
    /* storage unavailable */
  }
}

/** Whether the home points banner should still be shown (< 10 days since first open). */
export function shouldShowPointsBanner() {
  try {
    const raw = localStorage.getItem(FIRST_OPEN_KEY);
    if (!raw) return true;
    const firstOpen = Number(raw);
    if (!Number.isFinite(firstOpen)) return true;
    return Date.now() - firstOpen < BANNER_VISIBLE_DAYS * MS_PER_DAY;
  } catch {
    return true;
  }
}

/** First-time offline informational dialog preferences. */

const SHOWN_KEY = 'winzor_offline_info_shown';
const NEVER_KEY = 'winzor_offline_info_never';

export function hasSeenOfflineInfo() {
  try {
    return localStorage.getItem(SHOWN_KEY) === '1'
      || localStorage.getItem(NEVER_KEY) === '1';
  } catch {
    return false;
  }
}

export function shouldShowOfflineInfo() {
  return !hasSeenOfflineInfo();
}

export function markOfflineInfoUnderstood() {
  try {
    localStorage.setItem(SHOWN_KEY, '1');
  } catch {
    /* ignore */
  }
}

export function markOfflineInfoNeverAgain() {
  try {
    localStorage.setItem(NEVER_KEY, '1');
    localStorage.setItem(SHOWN_KEY, '1');
  } catch {
    /* ignore */
  }
}

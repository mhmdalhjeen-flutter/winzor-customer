/** Persistence for the WinGold welcome dialog (first login). */

const SHOWN_KEY = 'wingold_welcome_shown_users';
const DISMISS_KEY = 'wingold_welcome_never_again';

function readShownSet() {
  try {
    const raw = localStorage.getItem(SHOWN_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(list) ? list.map(String) : []);
  } catch {
    return new Set();
  }
}

function writeShownSet(set) {
  try {
    localStorage.setItem(SHOWN_KEY, JSON.stringify([...set]));
  } catch {
    /* ignore quota / private mode */
  }
}

export function isWelcomeNeverAgain() {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

export function shouldAutoShowWelcome(userId) {
  if (!userId || isWelcomeNeverAgain()) return false;
  return !readShownSet().has(String(userId));
}

export function markWelcomeShown(userId) {
  if (!userId) return;
  const set = readShownSet();
  set.add(String(userId));
  writeShownSet(set);
}

export function markWelcomeNeverAgain(userId) {
  try {
    localStorage.setItem(DISMISS_KEY, '1');
  } catch {
    /* ignore */
  }
  markWelcomeShown(userId);
}

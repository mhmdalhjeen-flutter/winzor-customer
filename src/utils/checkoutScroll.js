/** Smooth scroll with offset for the fixed app header. */

export function getCheckoutScrollOffset(extra = 16) {
  const header = document.querySelector('.app-header');
  const measured = header?.getBoundingClientRect().height;
  if (measured && measured > 0) return measured + extra;

  const cssVar = getComputedStyle(document.documentElement)
    .getPropertyValue('--app-header-height')
    .trim();
  const parsed = parseFloat(cssVar);
  const base = Number.isFinite(parsed) && parsed > 0 ? parsed : 60;
  return base + extra;
}

export function scrollToCheckoutTarget(targetId, { highlight = true } = {}) {
  const el = document.getElementById(targetId);
  if (!el) return;

  const offset = getCheckoutScrollOffset();
  const top = el.getBoundingClientRect().top + window.scrollY - offset;
  window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });

  if (!highlight) return;

  const section = el.closest('.cr-section') || el.parentElement;
  if (!section) return;

  section.classList.add('cr-section--focus');
  window.setTimeout(() => {
    section.classList.remove('cr-section--focus');
  }, 700);
}

export const CHECKOUT_SCROLL_TARGETS = {
  payment: 'cr-payment-title',
  delivery: 'cr-delivery-title',
  submit: 'cr-submit-section',
};

export const DELIVERY_SCROLL_TARGETS = {
  invoice: 'dc-invoice-title',
  payment: 'dc-payment-title',
  address: 'dc-address-title',
  phone: 'dc-phone-title',
  submit: 'dc-submit-section',
};

import { DEFAULT_OG_IMAGE, HOME_JSON_LD } from '../config/seo';

const JSON_LD_ID = 'seo-json-ld';

function setMeta(attr, key, content) {
  if (content == null || content === '') return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setLink(rel, href) {
  if (!href) return;
  let el = document.head.querySelector(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function setJsonLd(jsonLd) {
  let el = document.getElementById(JSON_LD_ID);
  if (!jsonLd) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('script');
    el.type = 'application/ld+json';
    el.id = JSON_LD_ID;
    document.head.appendChild(el);
  }
  el.textContent = JSON.stringify(jsonLd);
}

export function applyPageSeo({
  title,
  description,
  canonical,
  robots = 'index, follow',
  image = DEFAULT_OG_IMAGE,
  imageAlt,
  ogType = 'website',
  jsonLd,
}) {
  if (title) document.title = title;

  if (description) setMeta('name', 'description', description);
  if (robots) setMeta('name', 'robots', robots);
  if (canonical) setLink('canonical', canonical);

  setMeta('property', 'og:type', ogType);
  if (canonical) setMeta('property', 'og:url', canonical);
  if (title) setMeta('property', 'og:title', title);
  if (description) setMeta('property', 'og:description', description);
  if (image) setMeta('property', 'og:image', image);
  if (imageAlt) setMeta('property', 'og:image:alt', imageAlt);

  if (title) setMeta('name', 'twitter:title', title);
  if (description) setMeta('name', 'twitter:description', description);
  if (image) setMeta('name', 'twitter:image', image);

  if (jsonLd !== undefined) {
    setJsonLd(jsonLd);
  }
}

export function applyHomeJsonLd() {
  setJsonLd(HOME_JSON_LD);
}

export function toAbsoluteSeoImage(src) {
  if (!src || typeof src !== 'string') return DEFAULT_OG_IMAGE;
  const trimmed = src.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/')) return `https://wingolgmoll.com${trimmed}`;
  return DEFAULT_OG_IMAGE;
}

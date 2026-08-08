/**
 * Payment receipts picked while offline.
 *
 * An image cannot reach Cloudinary without a connection, so the file itself is
 * kept in IndexedDB and the draft carries a local reference instead of a URL.
 * The reference is swapped for the real HTTPS URL at sync time, which keeps the
 * receipt attached to the operation the customer submitted it with.
 */

import { get, set, del, keys } from 'idb-keyval';
import { uploadImage } from '../utils/imageUpload';

const REF_PREFIX = 'offline-upload:';
const STORE_PREFIX = 'winzor_offline_upload_';

const previewUrls = new Map();

export function isOfflineUploadRef(value) {
  return typeof value === 'string' && value.startsWith(REF_PREFIX);
}

function storeKey(ref) {
  return `${STORE_PREFIX}${ref.slice(REF_PREFIX.length)}`;
}

/**
 * Keep a picked receipt on the device.
 * @returns {Promise<{ ref: string, previewUrl: string }>}
 */
export async function saveOfflineUpload(file) {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const ref = `${REF_PREFIX}${id}`;

  await set(storeKey(ref), {
    blob: file,
    name: file.name || 'receipt',
    type: file.type || 'image/jpeg',
    savedAt: Date.now(),
  });

  const previewUrl = URL.createObjectURL(file);
  previewUrls.set(ref, previewUrl);
  return { ref, previewUrl };
}

/** A displayable URL for a stored receipt, or '' when it is gone. */
export async function getOfflineUploadPreview(ref) {
  if (!isOfflineUploadRef(ref)) return '';
  if (previewUrls.has(ref)) return previewUrls.get(ref);

  const record = await get(storeKey(ref)).catch(() => null);
  if (!record?.blob) return '';

  const url = URL.createObjectURL(record.blob);
  previewUrls.set(ref, url);
  return url;
}

export async function discardOfflineUpload(ref) {
  if (!isOfflineUploadRef(ref)) return;
  const url = previewUrls.get(ref);
  if (url) {
    URL.revokeObjectURL(url);
    previewUrls.delete(ref);
  }
  await del(storeKey(ref)).catch(() => {});
}

/**
 * Upload a stored receipt and return its HTTPS URL.
 * Throws when the file is missing or the upload fails, so the caller can leave
 * the operation queued instead of submitting it without its proof.
 */
async function uploadStoredFile(ref) {
  const record = await get(storeKey(ref));
  if (!record?.blob) throw new Error('offline_upload_missing');

  const file = record.blob instanceof File
    ? record.blob
    : new File([record.blob], record.name || 'receipt', { type: record.type });

  return uploadImage(file);
}

/**
 * Replace every local receipt reference in a payload with its uploaded URL.
 * Uploads each distinct reference once, however many fields point at it.
 */
export async function materializeUploadRefs(payload) {
  const resolved = new Map();

  const walk = async (value) => {
    if (isOfflineUploadRef(value)) {
      if (!resolved.has(value)) resolved.set(value, await uploadStoredFile(value));
      return resolved.get(value);
    }
    if (Array.isArray(value)) {
      return Promise.all(value.map(walk));
    }
    if (value && typeof value === 'object') {
      const out = {};
      for (const [key, inner] of Object.entries(value)) {
        out[key] = await walk(inner);
      }
      return out;
    }
    return value;
  };

  const next = await walk(payload);
  return { payload: next, uploadedRefs: [...resolved.keys()] };
}

/** Drop receipts that no queued operation refers to any more. */
export async function pruneOfflineUploads(keepRefs = []) {
  const keep = new Set(keepRefs);
  const stored = await keys().catch(() => []);

  await Promise.all(
    stored
      .filter((key) => typeof key === 'string' && key.startsWith(STORE_PREFIX))
      .map((key) => `${REF_PREFIX}${key.slice(STORE_PREFIX.length)}`)
      .filter((ref) => !keep.has(ref))
      .map((ref) => discardOfflineUpload(ref)),
  );
}

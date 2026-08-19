import test from 'node:test';
import assert from 'node:assert/strict';
import { isStoreClosed, storeOpenStatusLabel } from '../src/utils/storeOpenStatus.js';

test('isStoreClosed treats missing isOpen as open', () => {
  assert.equal(isStoreClosed(null), false);
  assert.equal(isStoreClosed({}), false);
  assert.equal(isStoreClosed({ isOpen: true }), false);
  assert.equal(isStoreClosed({ store: { isOpen: true } }), false);
});

test('isStoreClosed is true only when isOpen is false', () => {
  assert.equal(isStoreClosed({ isOpen: false }), true);
  assert.equal(isStoreClosed({ store: { isOpen: false } }), true);
  assert.equal(isStoreClosed({ store: {} }, { isOpen: false }), true);
  assert.equal(isStoreClosed({ store: { isOpen: false } }, {}), true);
});

test('storeOpenStatusLabel uses Arabic open/closed copy', () => {
  assert.equal(storeOpenStatusLabel({ isOpen: true }), 'نشط');
  assert.equal(storeOpenStatusLabel({ isOpen: false }), 'مغلق حاليًا');
});

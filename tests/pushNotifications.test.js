/**
 * Push subscription sync control-flow tests.
 * Covers: existing browser PushSubscription must POST to backend regardless of localStorage.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

function installLocalStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  globalThis.localStorage = {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
  return store;
}

// Minimal browser globals required by pushNotifications.js
installLocalStorage();
globalThis.Notification = { permission: 'granted' };
globalThis.PushManager = function PushManager() {};
globalThis.navigator = {
  serviceWorker: { ready: Promise.resolve({ pushManager: {} }) },
};
globalThis.window = globalThis;

import {
  ensurePushSubscriptionSynced,
  SUBSCRIPTION_STATUS_KEY,
  getSubscriptionStatusFlag,
} from '../src/pwa/pushNotifications.js';

const MOCK_SUBSCRIPTION = {
  endpoint: 'https://push.example.test/subscriber/abc',
  toJSON() {
    return {
      endpoint: this.endpoint,
      expirationTime: null,
      keys: { p256dh: 'test-p256dh', auth: 'test-auth' },
    };
  },
};

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
}

function createDeps(overrides = {}) {
  const storage = overrides.storage ?? createMemoryStorage();
  storage.setItem('token', 'test-jwt-token');

  const postCalls = [];
  const syncWithBackend = overrides.syncWithBackend
    ?? (async (sub) => {
      postCalls.push({
        app: 'customer',
        platform: 'web',
        subscription: sub.toJSON(),
      });
      localStorage.setItem(SUBSCRIPTION_STATUS_KEY, '1');
    });

  const registration = { pushManager: {} };
  let subscription = 'initialSubscription' in overrides
    ? overrides.initialSubscription
    : MOCK_SUBSCRIPTION;

  const deps = {
    storage,
    postCalls,
    getToken: overrides.getToken ?? (() => storage.getItem('token')),
    getRegistration: async () => registration,
    getSubscription: async () => subscription,
    createSubscription: overrides.createSubscription ?? (async () => {
      throw new Error('createSubscription should not be called when subscription exists');
    }),
    syncWithBackend,
    fetchPublicKey: overrides.fetchPublicKey ?? (async () => {
      throw new Error('fetchPublicKey should not be called when subscription exists');
    }),
    getPermission: () => overrides.permission ?? 'granted',
    requestPermission: async () => overrides.permission ?? 'granted',
  };

  return { deps, registration, setSubscription: (value) => { subscription = value; } };
}

test('existing browser PushSubscription + null localStorage → POST subscribe', async () => {
  installLocalStorage({ token: 'test-jwt-token' });
  const { deps } = createDeps({ initialSubscription: MOCK_SUBSCRIPTION });
  assert.equal(localStorage.getItem(SUBSCRIPTION_STATUS_KEY), null);

  const result = await ensurePushSubscriptionSynced(deps);

  assert.equal(result.ok, true);
  assert.equal(result.reason, 'synced_existing');
  assert.equal(deps.postCalls.length, 1);
  assert.equal(deps.postCalls[0].app, 'customer');
  assert.equal(deps.postCalls[0].platform, 'web');
  assert.equal(deps.postCalls[0].subscription.endpoint, MOCK_SUBSCRIPTION.endpoint);
  assert.equal(localStorage.getItem(SUBSCRIPTION_STATUS_KEY), '1');
});

test('existing browser PushSubscription + localStorage subscribed flag → still POST subscribe', async () => {
  installLocalStorage({ token: 'test-jwt-token', [SUBSCRIPTION_STATUS_KEY]: '1' });
  const { deps } = createDeps({ initialSubscription: MOCK_SUBSCRIPTION });
  assert.equal(getSubscriptionStatusFlag(), true);

  const result = await ensurePushSubscriptionSynced(deps);

  assert.equal(result.ok, true);
  assert.equal(result.reason, 'synced_existing');
  assert.equal(deps.postCalls.length, 1);
  assert.equal(deps.postCalls[0].app, 'customer');
});

test('existing browser PushSubscription + failed backend sync → localStorage flag cleared', async () => {
  installLocalStorage({ token: 'test-jwt-token', [SUBSCRIPTION_STATUS_KEY]: '1' });
  const { deps } = createDeps({
    initialSubscription: MOCK_SUBSCRIPTION,
    syncWithBackend: async () => {
      const err = new Error('backend rejected');
      err.response = { status: 401, data: { message: 'Unauthorized' } };
      throw err;
    },
  });

  const result = await ensurePushSubscriptionSynced(deps);

  assert.equal(result.ok, false);
  assert.equal(result.reason, 'backend_subscribe_failed');
  assert.equal(localStorage.getItem(SUBSCRIPTION_STATUS_KEY), null);
});

test('no browser subscription + granted permission → fetch VAPID, subscribe, POST', async () => {
  installLocalStorage({ token: 'test-jwt-token' });
  const { deps } = createDeps({ initialSubscription: null });

  deps.createSubscription = async () => MOCK_SUBSCRIPTION;
  deps.fetchPublicKey = async () => 'BDmock-vapid-public-key';

  const result = await ensurePushSubscriptionSynced(deps);

  assert.equal(result.ok, true);
  assert.equal(result.reason, 'subscribed_and_synced');
  assert.equal(deps.postCalls.length, 1);
  assert.equal(localStorage.getItem(SUBSCRIPTION_STATUS_KEY), '1');
});

test('not authenticated → no POST attempted', async () => {
  installLocalStorage();
  const { deps } = createDeps({
    initialSubscription: MOCK_SUBSCRIPTION,
    getToken: () => null,
  });

  const result = await ensurePushSubscriptionSynced(deps);

  assert.equal(result.ok, false);
  assert.equal(result.reason, 'not_authenticated');
  assert.equal(deps.postCalls.length, 0);
});

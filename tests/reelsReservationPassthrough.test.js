import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCategoryReels } from '../src/utils/categoryDisplay.js';
import { isReservationEnabled } from '../src/utils/reservationSettings.js';

const STORE = {
  _id: 'store-1',
  name: 'متجر الحجز',
  category: 'مطاعم',
  categoryId: 'cat-restaurants',
};

const CATEGORIES = [
  { _id: 'cat-restaurants', name: 'مطاعم', icon: '🍽️', parent: null, order: 1 },
];

test('normalizeCategoryReels keeps reservation-enabled offers and products', () => {
  const reels = [{
    categoryId: 'cat-restaurants',
    categoryName: 'مطاعم',
    offers: [
      {
        _id: 'o1',
        title: 'عرض حجز',
        offerType: 'fixed_price',
        finalPrice: 20,
        store: STORE,
        reservationSettings: { enabled: true, fields: [{ id: 'name', label: 'الاسم', type: 'text' }] },
      },
      {
        _id: 'o2',
        title: 'عرض عادي',
        offerType: 'fixed_price',
        finalPrice: 10,
        store: STORE,
        reservationSettings: { enabled: false, fields: [] },
      },
    ],
    products: [
      {
        _id: 'p1',
        name: 'منتج حجز',
        price: 15,
        store: STORE,
        reservationSettings: { enabled: true, fields: [] },
      },
      {
        _id: 'p2',
        name: 'منتج عادي',
        price: 8,
        store: STORE,
      },
    ],
  }];

  const normalized = normalizeCategoryReels(reels, CATEGORIES);
  const section = normalized.find((reel) => String(reel.categoryId) === 'cat-restaurants');
  assert.ok(section);
  assert.deepEqual(section.offers.map((item) => item._id), ['o1', 'o2']);
  assert.deepEqual(section.products.map((item) => item._id), ['p1', 'p2']);
  assert.equal(isReservationEnabled(section.offers[0]), true);
  assert.equal(isReservationEnabled(section.offers[1]), false);
  assert.equal(isReservationEnabled(section.products[0]), true);
  assert.equal(isReservationEnabled(section.products[1]), false);
});

test('normalizeCategoryReels recovers reservation products from the misc reel', () => {
  const reels = [
    {
      categoryId: 'cat-restaurants',
      categoryName: 'مطاعم',
      offers: [],
      products: [],
    },
    {
      categoryId: null,
      categoryName: 'عروض متنوعة',
      offers: [],
      products: [{
        _id: 'p-res',
        name: 'حجز',
        price: 12,
        store: STORE,
        reservationSettings: { enabled: true, fields: [] },
      }],
    },
  ];

  const normalized = normalizeCategoryReels(reels, CATEGORIES);
  const section = normalized.find((reel) => String(reel.categoryId) === 'cat-restaurants');
  assert.ok(section);
  assert.equal(section.products.length, 1);
  assert.equal(section.products[0]._id, 'p-res');
  assert.equal(isReservationEnabled(section.products[0]), true);
});

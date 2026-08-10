/**
 * Replacement amounts computed on the device.
 *
 * These are the numbers the customer sees while picking replacements with no
 * connection, so they have to match what the server will compute on upload:
 * available credit, what the replacements cost, what is left, and what is owed.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeReplacementTotals,
  getAvailableReplacementAmount,
  replacementLineTotal,
  normalizeOrderPaymentMethod,
} from '../src/utils/replacementMath.js';

function order(overrides = {}) {
  return {
    paymentMethod: 'cash_on_delivery',
    items: [
      { name: 'متوفر', price: 30, quantity: 1, subtotal: 30 },
      { name: 'غير متوفر', price: 50, quantity: 2, subtotal: 100 },
    ],
    modificationRequest: {
      reason: 'items_unavailable',
      unavailableItemIndexes: [1],
    },
    ...overrides,
  };
}

function qtyRow(price, quantity) {
  return { itemId: 'p1', itemType: 'Product', purchaseMethod: 'quantity', price, quantity };
}

test('the available credit is the value of the removed items', () => {
  assert.equal(getAvailableReplacementAmount(order()), 100);
});

test('a stored available amount from the store wins over the local sum', () => {
  const stored = order({
    modificationRequest: {
      reason: 'items_unavailable',
      unavailableItemIndexes: [1],
      availableReplacementAmount: 90,
    },
  });

  assert.equal(getAvailableReplacementAmount(stored), 90);
});

test('a value purchase is priced by the requested amount, not by quantity', () => {
  assert.equal(
    replacementLineTotal({ purchaseMethod: 'price', requestedAmount: 25, price: 4 }),
    25,
  );
  assert.equal(replacementLineTotal({ purchaseMethod: 'quantity', price: 4, quantity: 3 }), 12);
});

test('spending less than the credit leaves a remainder and owes nothing', () => {
  const totals = computeReplacementTotals(order(), [qtyRow(20, 3)]);

  assert.equal(totals.replacementTotal, 60);
  assert.equal(totals.remainingAmount, 40);
  assert.equal(totals.additionalNeeded, 0);
  assert.equal(totals.requiresDifferencePayment, false);
});

test('spending more than the credit owes the difference only', () => {
  const totals = computeReplacementTotals(order(), [qtyRow(70, 2)]);

  assert.equal(totals.replacementTotal, 140);
  assert.equal(totals.remainingAmount, 0);
  assert.equal(totals.additionalNeeded, 40);
});

test('the new order total keeps the items that were never removed', () => {
  const totals = computeReplacementTotals(order(), [qtyRow(20, 3)]);

  assert.equal(totals.keptTotal, 30);
  assert.equal(totals.newOrderTotal, 90);
});

test('cash on delivery never asks for a new payment, only a bigger invoice', () => {
  const totals = computeReplacementTotals(order(), [qtyRow(70, 2)]);

  assert.equal(totals.additionalNeeded, 40);
  assert.equal(totals.requiresDifferencePayment, false);
});

test('an agreement with the seller is treated the same way', () => {
  const totals = computeReplacementTotals(
    order({ paymentMethod: 'seller_agreement' }),
    [qtyRow(70, 2)],
  );

  assert.equal(totals.requiresDifferencePayment, false);
});

test('an electronic payment asks for the difference through the same method', () => {
  for (const method of ['bank', 'palpay', 'jawwal_pay']) {
    const totals = computeReplacementTotals(order({ paymentMethod: method }), [qtyRow(70, 2)]);
    assert.equal(totals.requiresDifferencePayment, true, method);
    assert.equal(totals.additionalNeeded, 40, method);
  }
});

test('an electronic payment matching the credit needs no extra payment', () => {
  const totals = computeReplacementTotals(order({ paymentMethod: 'bank' }), [qtyRow(50, 2)]);

  assert.equal(totals.replacementTotal, 100);
  assert.equal(totals.additionalNeeded, 0);
  assert.equal(totals.requiresDifferencePayment, false);
  assert.equal(totals.electronicUnderBudget, false);
});

test('an electronic payment below the credit is blocked', () => {
  const totals = computeReplacementTotals(order({ paymentMethod: 'bank' }), [qtyRow(20, 2)]);

  assert.equal(totals.replacementTotal, 40);
  assert.equal(totals.remainingAmount, 60);
  assert.equal(totals.additionalNeeded, 0);
  assert.equal(totals.electronicUnderBudget, true);
});

test('normalizeOrderPaymentMethod maps bank to bank_palestine', () => {
  assert.equal(normalizeOrderPaymentMethod('bank'), 'bank_palestine');
  assert.equal(normalizeOrderPaymentMethod('palpay'), 'palpay');
});

test('each line carries its own price for the summary list', () => {
  const totals = computeReplacementTotals(order(), [
    qtyRow(20, 2),
    { itemId: 'p2', itemType: 'Offer', purchaseMethod: 'price', requestedAmount: 15 },
  ]);

  assert.deepEqual(totals.lines.map((row) => row.lineTotal), [40, 15]);
  assert.equal(totals.replacementTotal, 55);
});

test('selecting nothing leaves the whole credit untouched', () => {
  const totals = computeReplacementTotals(order(), []);

  assert.equal(totals.replacementTotal, 0);
  assert.equal(totals.remainingAmount, 100);
  assert.equal(totals.additionalNeeded, 0);
});

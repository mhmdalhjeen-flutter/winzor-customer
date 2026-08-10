import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDifferencePaymentPayload,
  hasDifferencePaymentProof,
} from '../src/utils/modificationPayment.js';

test('buildDifferencePaymentPayload mirrors flat and nested payment fields', () => {
  const payload = buildDifferencePaymentPayload(
    {
      transferProofUrl: 'https://cdn.example/proof.jpg',
      transferReferenceNumber: 'REF-9',
      transferSenderName: 'أحمد',
      transferContactNumber: '0599123456',
      transferNote: 'فرق',
    },
    'bank',
  );

  assert.equal(payload.paymentMethod, 'bank');
  assert.equal(payload.paymentProof, 'https://cdn.example/proof.jpg');
  assert.equal(payload.transferNumber, 'REF-9');
  assert.equal(payload.additionalPayment.proof, 'https://cdn.example/proof.jpg');
  assert.equal(payload.additionalPayment.transferInformation.referenceNumber, 'REF-9');
});

test('hasDifferencePaymentProof accepts proof, reference, or manual details', () => {
  assert.equal(hasDifferencePaymentProof({ transferProofUrl: 'https://x' }), true);
  assert.equal(hasDifferencePaymentProof({ transferReferenceNumber: 'R1' }), true);
  assert.equal(
    hasDifferencePaymentProof({
      transferSenderName: 'أحمد',
      transferContactNumber: '0599123456',
    }),
    true,
  );
  assert.equal(hasDifferencePaymentProof({}), false);
});

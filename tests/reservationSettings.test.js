import test from 'node:test';
import assert from 'node:assert/strict';
import {
  answersFromValues,
  getReservationFields,
  isReservationEnabled,
  validateReservationAnswers,
} from '../src/utils/reservationSettings.js';

test('isReservationEnabled is false unless explicitly enabled', () => {
  assert.equal(isReservationEnabled(null), false);
  assert.equal(isReservationEnabled({}), false);
  assert.equal(isReservationEnabled({ reservationSettings: { enabled: false } }), false);
  assert.equal(isReservationEnabled({ reservationSettings: { enabled: true } }), true);
});

test('validateReservationAnswers blocks empty required fields only', () => {
  const fields = [
    { id: 'name', label: 'الاسم', required: true },
    { id: 'notes', label: 'ملاحظات', required: false },
  ];
  const blocked = validateReservationAnswers(fields, { notes: 'ok' });
  assert.equal(blocked.name, 'الاسم مطلوب');
  const ok = validateReservationAnswers(fields, { name: 'أحمد' });
  assert.deepEqual(ok, {});
});

test('getReservationFields sorts and ignores empty labels', () => {
  const fields = getReservationFields({
    reservationSettings: {
      enabled: true,
      fields: [
        { id: 'b', label: 'هاتف', order: 1, required: true, type: 'phone' },
        { id: 'a', label: 'الاسم', order: 0, required: true, type: 'text' },
        { id: 'c', label: '', order: 2 },
      ],
    },
  });
  assert.equal(fields.length, 2);
  assert.equal(fields[0].id, 'a');
  assert.equal(fields[1].type, 'phone');
});

test('answersFromValues maps configured fields only', () => {
  const answers = answersFromValues(
    [{ id: 'name', label: 'الاسم' }],
    { name: 'أحمد', extra: 'nope' },
  );
  assert.deepEqual(answers, [{ fieldId: 'name', value: 'أحمد' }]);
});

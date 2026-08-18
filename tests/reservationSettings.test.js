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

test('getReservationFields keeps notes in configured order without requiring them', () => {
  const fields = getReservationFields({
    reservationSettings: {
      enabled: true,
      fields: [
        { id: 'n0', type: 'note', content: 'قبل', order: 0 },
        { id: 'name', label: 'الاسم', type: 'text', required: true, order: 1 },
        { id: 'n1', type: 'note', content: 'بين', order: 2 },
        { id: 'phone', label: 'هاتف', type: 'phone', required: true, order: 3 },
        { id: 'n2', type: 'note', content: 'بعد', order: 4 },
      ],
    },
  });
  assert.deepEqual(fields.map((field) => field.id), ['n0', 'name', 'n1', 'phone', 'n2']);
  assert.equal(fields[0].content, 'قبل');
  assert.equal(fields[0].required, false);
});

test('validateReservationAnswers ignores notes and still requires input fields', () => {
  const fields = getReservationFields({
    reservationSettings: {
      fields: [
        { id: 'n1', type: 'note', content: 'ملاحظة', order: 0 },
        { id: 'name', label: 'الاسم', type: 'text', required: true, order: 1 },
      ],
    },
  });
  const blocked = validateReservationAnswers(fields, {});
  assert.equal(blocked.name, 'الاسم مطلوب');
  assert.equal(blocked.n1, undefined);
  assert.deepEqual(validateReservationAnswers(fields, { name: 'أحمد' }), {});
});

test('answersFromValues omits notes', () => {
  const fields = [
    { id: 'n1', type: 'note', content: 'ملاحظة' },
    { id: 'name', label: 'الاسم' },
    { id: 'n2', type: 'note', content: 'أخرى' },
  ];
  assert.deepEqual(
    answersFromValues(fields, { name: 'أحمد', n1: 'nope' }),
    [{ fieldId: 'name', value: 'أحمد' }],
  );
});

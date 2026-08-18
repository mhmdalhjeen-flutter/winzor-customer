import api from './axios';

export function createReservation({ itemId, itemType, answers, selectedVariant }) {
  return api.post('/reservations', {
    itemId,
    itemType,
    answers,
    selectedVariant,
  });
}

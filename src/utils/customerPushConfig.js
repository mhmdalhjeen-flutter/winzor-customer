/** Customer Web Push / in-app notification allowlist — mirrors backend pushTarget.util.js */

export const CUSTOMER_NOTIFICATION_TYPES = new Set([
  'store_new_product',
  'store_new_offer',
  'order_confirmed',
  'order_modification_requested',
  'payment_method_change_requested',
  'payment_data_review_requested',
  'delivery_on_the_way',
  'delivery_completed',
  'order_delivered',
  'chat_message',
  'reservation_accepted',
  'reservation_rejected',
]);

export function isCustomerNotificationType(type) {
  return CUSTOMER_NOTIFICATION_TYPES.has(type);
}

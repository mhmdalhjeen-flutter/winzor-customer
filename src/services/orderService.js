import api from '../api/axios';
import {
  readOrderSnapshot,
  saveOrderSnapshot,
  saveOrderSnapshots,
} from '../offline/offlineOrders';

export async function fetchMyActiveOrders() {
  const { data } = await api.get('/orders/my');
  const orders = data.orders || [];
  // Active orders are the ones a store can still ask to modify, so they are
  // the ones worth having on the device.
  saveOrderSnapshots(orders);
  return orders;
}

export async function fetchMyOrderHistory() {
  const { data } = await api.get('/orders/my/history');
  return data.orders || [];
}

export async function fetchOrderById(orderId) {
  try {
    const { data } = await api.get(`/orders/${orderId}`);
    return saveOrderSnapshot(data.order);
  } catch (err) {
    // Falling back to the mirror keeps the modify and replacement screens
    // usable offline; anything the server rejected still surfaces.
    if (err?.response) throw err;

    const snapshot = await readOrderSnapshot(orderId);
    if (snapshot) return snapshot;
    throw err;
  }
}

export async function cancelOrder(orderId) {
  const { data } = await api.patch(`/orders/${orderId}/cancel`);
  return data;
}

export async function resolveOrderModification(orderId, payload) {
  const { data } = await api.post(`/orders/${orderId}/resolve-modification`, payload);
  return data;
}

export async function previewOrderReplacement(orderId, payload) {
  const { data } = await api.post(`/orders/${orderId}/preview-replacement`, payload);
  return data;
}

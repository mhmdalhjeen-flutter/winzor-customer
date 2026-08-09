import api from '../api/axios';

export async function fetchActiveDeliverySession() {
  const { data } = await api.get('/delivery/sessions/active');
  return data.session || null;
}

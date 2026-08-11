import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { cancelOrder } from '../../services/orderService';
import { queryKeys } from '../../lib/queryClient';
import { canCustomerCancelOrder } from '../../utils/orderCancel';
import { useToast } from '../../shared/Toast';

export default function OrderCancelButton({ order, orderId, onCancelled }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  if (!canCustomerCancelOrder(order)) return null;

  const id = orderId || order?._id || order?.id;

  const handleCancel = async () => {
    if (!id || loading) return;
    if (!window.confirm('هل تريد إلغاء هذا الطلب؟')) return;

    setLoading(true);
    try {
      const data = await cancelOrder(id);
      await Promise.all([
        qc.invalidateQueries({ queryKey: queryKeys.myOrders }),
        qc.invalidateQueries({ queryKey: queryKeys.myOrderHistory }),
        qc.invalidateQueries({ queryKey: queryKeys.orderDetail(id) }),
      ]);
      toast(data?.message || 'تم إلغاء الطلب', 'success');
      onCancelled?.(data?.order);
    } catch (err) {
      toast(err.response?.data?.message || 'تعذّر إلغاء الطلب', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      className="order-cancel-btn"
      disabled={loading}
      onClick={handleCancel}
    >
      {loading ? <Loader2 className="animate-spin" size={16} /> : null}
      إلغاء الطلب
    </button>
  );
}

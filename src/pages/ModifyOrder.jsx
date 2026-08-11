import { useMemo, useState } from 'react';

import { useNavigate, useParams } from 'react-router-dom';

import { useQuery, useQueryClient } from '@tanstack/react-query';

import { ArrowRight, Loader2, MapPin, Package } from 'lucide-react';

import { queryKeys } from '../lib/queryClient';

import { fetchOrderById } from '../services/orderService';

import {
  submitOrderModification,
  markOrderModificationPendingLocally,
} from '../utils/orderModificationActions';

import { needsModification } from '../utils/orderStatus';

import { isSimplePaymentMethod, isDigitalPaymentMethod } from '../utils/storePaymentHelpers';

import { DELIVERY_METHODS, getDeliveryMethodLabel } from '../utils/checkoutConstants';

import DeliveryMethodPicker from '../components/checkout/DeliveryMethodPicker';

import { clearReplacementDraft } from '../utils/replacementDraft';

import { formatPrice } from '../utils/currency';

import { getOrderTotal, getOrderItemSubtotal } from '../utils/orderHelpers';

import { useToast } from '../shared/Toast';

import ModifyOrderPaymentPanel from '../components/orders/ModifyOrderPaymentPanel';

import '../styles/orders.css';

import '../styles/checkout.css';

import '../styles/ordersAndDelivery.css';



function toUiPaymentMethod(method) {

  if (method === 'bank') return 'bank_palestine';

  return method;

}



function getStoreId(order) {

  return order?.storeId || order?.store?._id || order?.store;

}



export default function ModifyOrder() {

  const { orderId } = useParams();

  const navigate = useNavigate();

  const qc = useQueryClient();

  const { toast } = useToast();



  const [deliveryMethod, setDeliveryMethod] = useState('');

  const [locationDetails, setLocationDetails] = useState('');

  const [submitting, setSubmitting] = useState(false);



  const { data: order, isLoading, isError, refetch } = useQuery({

    queryKey: queryKeys.orderDetail(orderId),

    queryFn: () => fetchOrderById(orderId),

    enabled: Boolean(orderId),

  });



  const mod = order?.modificationRequest;

  const reason = mod?.reason;

  const storeId = getStoreId(order);

  const paymentMethod = toUiPaymentMethod(order?.paymentMethod);

  const flexible = isSimplePaymentMethod(paymentMethod);

  const digital = isDigitalPaymentMethod(paymentMethod);



  const unavailableItems = useMemo(() => {

    if (mod?.unavailableItems?.length) return mod.unavailableItems;

    const indexes = new Set((mod?.unavailableItemIndexes || []).map(Number));

    return (order?.items || [])

      .map((item, idx) => (indexes.has(idx) ? { ...item, index: idx } : null))

      .filter(Boolean);

  }, [mod, order]);



  const availableReplacementAmount = useMemo(() => {

    if (mod?.availableReplacementAmount != null) return mod.availableReplacementAmount;

    return unavailableItems.reduce((sum, item) => sum + getOrderItemSubtotal(item), 0);

  }, [mod, unavailableItems]);



  const currentOrderTotal = getOrderTotal(order);



  const deliveryOptionsStore = order?.store && typeof order.store === 'object'

    ? order.store

    : null;



  const filteredDeliverySelect = (methodId) => {

    if (methodId === DELIVERY_METHODS.NEARBY || methodId === 'nearby_store') {

      toast('يرجى اختيار طريقة توصيل أخرى — المنطقة بعيدة عن المتجر', 'error');

      return;

    }

    setDeliveryMethod(methodId);

  };



  const afterSuccess = async ({ message, order: updatedOrder, queuedOffline }) => {

    toast(message, queuedOffline ? 'info' : 'success');

    if (queuedOffline) {

      markOrderModificationPendingLocally(qc, orderId);

    } else {

      await Promise.all([

        qc.invalidateQueries({ queryKey: queryKeys.myOrders }),

        qc.invalidateQueries({ queryKey: queryKeys.orderDetail(orderId) }),

      ]);

    }

    const status = updatedOrder?.legacyStatus || updatedOrder?.status;
    if (status === 'cancelled') {
      navigate('/orders-delivery', { replace: true });
      return;
    }

    const method = updatedOrder?.deliveryMethod || deliveryMethod;

    if (method === DELIVERY_METHODS.DELIVERY || method === 'delivery') {

      navigate('/delivery/confirm', { replace: true });

    } else {

      navigate(`/orders/${orderId}`, { replace: true });

    }

  };



  const submitDeliveryChange = async () => {

    if (!deliveryMethod) {

      toast('اختر طريقة التوصيل', 'error');

      return;

    }

    setSubmitting(true);

    try {

      const res = await submitOrderModification({

        order,

        action: 'change_delivery',

        payload: {

          deliveryMethod,

          deliveryAddress: locationDetails,

          locationDetails,

        },

        summary: { deliveryMethod, locationDetails },

      });

      await afterSuccess({

        message: res.message,

        order: res.data?.order || { deliveryMethod },

        queuedOffline: res.queuedOffline,

      });

    } catch (err) {

      toast(

        err.alreadyQueued

          ? err.message

          : (err.response?.data?.message || 'تعذّر تحديث طريقة التوصيل'),

        'error',

      );

    } finally {

      setSubmitting(false);

    }

  };



  const submitRemoveItem = async (itemIndex) => {
    const target = unavailableItems.find((item) => Number(item.index) === Number(itemIndex));
    const label = target?.name || target?.productName || 'المنتج';
    if (!window.confirm(`إلغاء «${label}» من الطلب؟`)) return;

    setSubmitting(true);
    try {
      const res = await submitOrderModification({
        order,
        action: 'remove_unavailable',
        payload: { itemIndexes: [Number(itemIndex)] },
        summary: { removedIndex: itemIndex },
      });

      toast(res.message, res.queuedOffline ? 'info' : 'success');

      const isPartial = res.data?.partial === true;
      const wasCancelled = res.data?.cancelled === true
        || res.data?.order?.legacyStatus === 'cancelled'
        || res.data?.order?.status === 'cancelled';

      if (res.queuedOffline) {
        if (wasCancelled) {
          navigate('/orders-delivery', { replace: true });
        } else if (!isPartial) {
          markOrderModificationPendingLocally(qc, orderId);
          navigate(`/orders/${orderId}`, { replace: true });
        }
      } else {
        await Promise.all([
          qc.invalidateQueries({ queryKey: queryKeys.myOrders }),
          qc.invalidateQueries({ queryKey: queryKeys.myOrderHistory }),
          qc.invalidateQueries({ queryKey: queryKeys.orderDetail(orderId) }),
        ]);

        if (wasCancelled) {
          toast(res.message || 'تم إلغاء الطلب', 'success');
          navigate('/orders-delivery', { replace: true });
        } else if (isPartial) {
          await refetch();
        } else {
          await afterSuccess({
            message: res.message,
            order: res.data?.order,
            queuedOffline: false,
          });
        }
      }
    } catch (err) {
      toast(
        err.alreadyQueued
          ? err.message
          : (err.response?.data?.message || 'تعذّر تحديث الطلب'),
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  };



  const startReplacement = () => {

    clearReplacementDraft(orderId);

    navigate(`/store/${storeId}?replaceFor=${orderId}`);

  };



  if (isLoading) {

    return (

      <div className="orders-loading" dir="rtl">

        <Loader2 className="animate-spin text-primary" size={28} />

      </div>

    );

  }



  if (isError || !order) {

    return (

      <div className="orders-error" dir="rtl">

        <p>تعذّر تحميل الطلب</p>

        <button type="button" className="orders-page__retry-btn" onClick={() => refetch()}>

          إعادة المحاولة

        </button>

      </div>

    );

  }



  if (!needsModification(order)) {

    return (

      <div className="orders-empty" dir="rtl">

        <p>هذا الطلب لا يحتاج تعديلاً حالياً</p>

        <button type="button" className="orders-empty__cta" onClick={() => navigate(`/orders/${orderId}`)}>

          عرض الطلب

        </button>

      </div>

    );

  }



  return (

    <div className="orders-page modify-order-page text-right" dir="rtl">

      <header className="orders-page__header">

        <button type="button" className="orders-page__back" onClick={() => navigate(-1)}>

          <ArrowRight size={14} />

          رجوع

        </button>

        <h1 className="orders-page__title">تعديل الطلب</h1>

      </header>



      <div className="modify-order-banner">

        <strong>مطلوب منك تعديل الطلب</strong>

        <p>{mod?.message || 'يرجى تعديل الطلب للمتابعة'}</p>

      </div>



      {reason === 'area_too_far' && (

        <section className="modify-order-section">

          <h2 className="modify-order-section__title">

            <MapPin size={16} />

            تغيير طريقة التوصيل

          </h2>

          <DeliveryMethodPicker

            value={deliveryMethod}

            onSelect={filteredDeliverySelect}

            store={deliveryOptionsStore}

          />

          {(deliveryMethod === DELIVERY_METHODS.DELIVERY || deliveryMethod === DELIVERY_METHODS.NEARBY) && (

            <label className="checkout-notes-field" style={{ marginTop: 12 }}>

              <span>تفاصيل الموقع (اختياري)</span>

              <textarea

                value={locationDetails}

                onChange={(e) => setLocationDetails(e.target.value)}

                rows={2}

                placeholder="الحي، الشارع، نقطة دالة..."

              />

            </label>

          )}

          {deliveryMethod && (

            <p className="modify-order-hint">

              الطريقة المختارة: {getDeliveryMethodLabel(deliveryMethod)}

            </p>

          )}

          <button

            type="button"

            className="modify-order-primary"

            disabled={submitting || !deliveryMethod}

            onClick={submitDeliveryChange}

          >

            {submitting ? 'جارٍ الحفظ...' : 'تأكيد طريقة التوصيل'}

          </button>

        </section>

      )}



      {reason === 'items_unavailable' && (

        <section className="modify-order-section">

          <h2 className="modify-order-section__title">

            <Package size={16} />

            المنتجات غير المتوفرة

          </h2>



          <div className="replace-summary">

            <div className="replace-summary__row">

              <span>إجمالي الطلب الحالي</span>

              <strong>{formatPrice(currentOrderTotal)}</strong>

            </div>

            <div className="replace-summary__row">

              <span>المبلغ المتاح للاستبدال</span>

              <strong>{formatPrice(availableReplacementAmount)}</strong>

            </div>

          </div>



          <ul className="modify-order-items">

            {unavailableItems.map((item, idx) => {
              const image = item.image || item.productImage || '';
              const unitPrice = item.price ?? 0;
              const lineSubtotal = getOrderItemSubtotal(item);
              const itemIndex = item.index ?? idx;
              return (
              <li key={`${item.item || itemIndex}-${idx}`} className="modify-order-item-card">

                <div className="modify-order-items__row modify-order-items__row--detailed">

                {image ? (
                  <img src={image} alt="" className="modify-order-items__image" loading="lazy" />
                ) : (
                  <span className="modify-order-items__image modify-order-items__image--placeholder" aria-hidden />
                )}

                <div className="modify-order-items__body">
                  <span className="modify-order-items__name">{item.name || item.productName || 'منتج'}</span>
                  <span className="modify-order-items__meta">
                    {formatPrice(unitPrice)} × {item.quantity || 1}
                  </span>
                </div>

                <strong className="modify-order-items__subtotal">{formatPrice(lineSubtotal)}</strong>

                </div>

                {flexible && (
                  <div className="modify-order-item-actions">
                    <button
                      type="button"
                      className="modify-order-item-actions__btn modify-order-item-actions__btn--remove"
                      disabled={submitting}
                      onClick={() => submitRemoveItem(itemIndex)}
                    >
                      إلغاء العنصر
                    </button>
                  </div>
                )}

              </li>
              );
            })}

          </ul>

          <div className="modify-order-actions modify-order-actions--inline">
            <button
              type="button"
              className="modify-order-primary"
              disabled={submitting || !storeId}
              onClick={startReplacement}
            >
              استبدال المنتجات غير المتوفرة
            </button>
          </div>

          {digital && (
            <p className="modify-order-digital-note">
              الدفع الإلكتروني لا يسمح بإلغاء المنتجات — يرجى استبدال غير المتوفر فقط.
              {` إن زاد المبلغ سيُطلب منك دفع الفرق.`}
            </p>
          )}

        </section>

      )}

      {(reason === 'payment_method_change_suggested' || reason === 'payment_data_review') && (
        <ModifyOrderPaymentPanel
          order={order}
          orderId={orderId}
          mod={mod}
          storeId={storeId}
          submitting={submitting}
          setSubmitting={setSubmitting}
          qc={qc}
          toast={toast}
          afterSuccess={afterSuccess}
        />
      )}

    </div>

  );

}


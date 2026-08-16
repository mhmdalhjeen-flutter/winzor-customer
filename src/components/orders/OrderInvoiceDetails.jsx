import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { formatPrice } from '../../utils/currency';
import { isDigitalPaymentMethod } from '../../utils/storePaymentHelpers';
import {
  getOrderStoreName,
  getOrderTotal,
  getOrderPaymentMethodLabel,
  getOrderDeliveryMethodLabel,
  getOrderPaymentProof,
  getOrderTransferInfo,
  formatOrderDateTime,
  formatOrderDate,
  formatOrderInvoiceLine,
  getOrderDeliveryCompanyName,
  isDeliveryCompanyOrder,
} from '../../utils/orderHelpers';
import OrderCurrentStatusDisplay from './OrderCurrentStatusDisplay';
import OrderContactButton from './OrderContactButton';
import OrderCancelButton from './OrderCancelButton';
import CheckoutResponsiveDialog from '../checkout/CheckoutResponsiveDialog';

export default function OrderInvoiceDetails({
  order,
  showTimeline = false,
  orderId,
  onOrderUpdated,
}) {
  const [paymentReviewOpen, setPaymentReviewOpen] = useState(false);
  if (!order) return null;

  const storeName = getOrderStoreName(order);
  const transfer = getOrderTransferInfo(order);
  const paymentProof = getOrderPaymentProof(order);
  const isElectronic = isDigitalPaymentMethod(order.paymentMethod);
  const deliveryCompany = getOrderDeliveryCompanyName(order);
  const showDeliveryCompany = isDeliveryCompanyOrder(order) && deliveryCompany;

  return (
    <div className="order-invoice">
      <section className="order-details__info-card">
        <div className="order-details__info-head">
          <h2 className="order-details__info-title">معلومات الطلب</h2>
          <OrderContactButton order={order} className="order-details__info-contact" />
        </div>
        <dl className="order-details__info-list">
          <div className="order-details__info-row">
            <dt>اسم المتجر:</dt>
            <dd>{storeName}</dd>
          </div>
          {order.orderNumber && (
            <div className="order-details__info-row">
              <dt>رقم الطلب:</dt>
              <dd>#{order.orderNumber}</dd>
            </div>
          )}
          <div className="order-details__info-row">
            <dt>تاريخ الطلب:</dt>
            <dd>{formatOrderDate(order.createdAt) || formatOrderDateTime(order.createdAt)}</dd>
          </div>
        </dl>
      </section>

      {order.rejectionReason && (
        <div className="order-details__rejection">
          <p className="order-details__rejection-title">سبب الرفض</p>
          <p className="order-details__rejection-text">{order.rejectionReason}</p>
        </div>
      )}

      {order.verificationCode && (
        <section className="order-details__section">
          <h3 className="order-details__section-title">رمز التحقق</h3>
          <div className="order-details__verification-box" aria-label="رمز التحقق">
            {order.verificationCode}
          </div>
        </section>
      )}

      <section className="order-details__section">
        <h3 className="order-details__section-title">الفاتورة</h3>
        <div className="order-details__invoice-list">
          {(order.items || []).map((item, idx) => {
            const line = formatOrderInvoiceLine(item, order.currency);
            return (
              <div key={`${item.item || item.productId}-${idx}`} className="order-details__invoice-row">
                <span className="order-details__invoice-name">{line.name}</span>
                <span className="order-details__invoice-formula">{line.formula}</span>
              </div>
            );
          })}
        </div>
        <div className="order-details__invoice-total">
          <span className="order-details__invoice-total-label">المجموع النهائي</span>
          <span className="order-details__invoice-total-value">
            {formatPrice(getOrderTotal(order), order.currency)}
          </span>
        </div>
      </section>

      <section className="order-details__section">
        <h3 className="order-details__section-title">طريقة التوصيل</h3>
        <div className="order-details__row">
          <span className="order-details__row-value order-details__row-value--full">
            {getOrderDeliveryMethodLabel(order)}
          </span>
        </div>
        {showDeliveryCompany && (
          <div className="order-details__row order-details__row--stack">
            <span className="order-details__row-label">شركة التوصيل</span>
            <span className="order-details__row-value">{deliveryCompany}</span>
          </div>
        )}
      </section>

      <section className="order-details__section">
        <h3 className="order-details__section-title">طريقة الدفع</h3>
        <div className="order-details__payment-row">
          <span className="order-details__row-value">{getOrderPaymentMethodLabel(order)}</span>
          {isElectronic && (
            <button
              type="button"
              className="order-details__payment-review-btn"
              onClick={() => setPaymentReviewOpen(true)}
            >
              مراجعة بيانات الدفع
            </button>
          )}
        </div>
      </section>

      <OrderCurrentStatusDisplay order={order} variant="hero" />

      <div className="order-invoice__actions">
        <OrderCancelButton
          order={order}
          orderId={orderId}
          onCancelled={onOrderUpdated}
        />
      </div>

      <CheckoutResponsiveDialog
        open={paymentReviewOpen}
        title="مراجعة بيانات الدفع"
        onClose={() => setPaymentReviewOpen(false)}
      >
        <div className="order-details__payment-review">
          <div className="order-details__row">
            <span className="order-details__row-label">طريقة الدفع</span>
            <span className="order-details__row-value">{getOrderPaymentMethodLabel(order)}</span>
          </div>
          {transfer.name && (
            <div className="order-details__row">
              <span className="order-details__row-label">اسم المحوّل</span>
              <span className="order-details__row-value">{transfer.name}</span>
            </div>
          )}
          {transfer.phone && (
            <div className="order-details__row">
              <span className="order-details__row-label">رقم الهاتف</span>
              <span className="order-details__row-value">{transfer.phone}</span>
            </div>
          )}
          {transfer.reference && (
            <div className="order-details__row">
              <span className="order-details__row-label">رقم المرجع</span>
              <span className="order-details__row-value">{transfer.reference}</span>
            </div>
          )}
          {transfer.notes && (
            <p className="order-details__note">{transfer.notes}</p>
          )}
          {paymentProof && (
            <a
              href={paymentProof}
              target="_blank"
              rel="noreferrer"
              className="order-details__proof-link"
            >
              <ExternalLink size={14} />
              عرض إثبات الدفع
            </a>
          )}
        </div>
      </CheckoutResponsiveDialog>
    </div>
  );
}

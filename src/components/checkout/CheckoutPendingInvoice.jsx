import React from 'react';
import { Package, Store } from 'lucide-react';
import { formatPrice } from '../../utils/currency';

function InvoiceItemRow({ name, image }) {
  return (
    <div className="checkout-pending-invoice__item">
      <div className="checkout-pending-invoice__item-media">
        {image ? (
          <img src={image} alt="" />
        ) : (
          <span className="checkout-pending-invoice__item-placeholder">
            <Package size={14} />
          </span>
        )}
      </div>
      <p className="checkout-pending-invoice__item-name">{name}</p>
    </div>
  );
}

export default function CheckoutPendingInvoice({ invoices = [], grandTotal = 0 }) {
  if (!invoices.length) return null;

  return (
    <section className="checkout-pending-invoice" aria-label="فاتورة الطلب">
      {invoices.map((invoice) => (
        <article key={invoice.storeName} className="checkout-pending-invoice__store">
          <header className="checkout-pending-invoice__store-head">
            <Store size={16} strokeWidth={2.2} aria-hidden />
            <h3>{invoice.storeName}</h3>
          </header>
          <div className="checkout-pending-invoice__items">
            {(invoice.items || []).map((item, index) => (
              <InvoiceItemRow
                key={`${item.name}-${index}`}
                name={item.name}
                image={item.image}
              />
            ))}
          </div>
        </article>
      ))}

      <footer className="checkout-pending-invoice__total">
        <span>الإجمالي</span>
        <strong>{formatPrice(grandTotal, 'ILS')}</strong>
      </footer>
    </section>
  );
}

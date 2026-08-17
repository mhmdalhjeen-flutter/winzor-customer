import React from 'react';
import { X, Info, Coins } from 'lucide-react';
import CheckoutBottomSheet from '../checkout/CheckoutBottomSheet';
import StoreQrPanel from './StoreQrPanel';
import {
  collectStoreOwnerNotes,
  formatStoreCurrencyPreferences,
} from '../../utils/storeInfoHelpers';

export default function StoreInfoNotesSheet({ open, onClose, store }) {
  const notes = collectStoreOwnerNotes(store);
  const currency = formatStoreCurrencyPreferences(store?.currencyPreferences || {});

  return (
    <CheckoutBottomSheet
      open={open}
      onClose={onClose}
      title="معلومات المتجر"
      ariaLabel="معلومات المتجر"
    >
      <div className="store-info-sheet" dir="rtl">
        <StoreQrPanel store={store} />

        <p className="store-info-sheet__hint">
          معلومات اختيارية من المتجر — لا تلزمك بطريقة دفع أو استلام محددة.
        </p>

        {notes.length > 0 && (
          <section className="store-info-sheet__section">
            <h3 className="store-info-sheet__heading">
              <Info size={15} strokeWidth={2.2} aria-hidden />
              ملاحظات المتجر
            </h3>
            <ul className="store-info-sheet__notes">
              {notes.map((note) => (
                <li key={`${note.label}-${note.text.slice(0, 24)}`}>
                  <span className="store-info-sheet__note-label">{note.label}</span>
                  <p>{note.text}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="store-info-sheet__section">
          <h3 className="store-info-sheet__heading">
            <Coins size={15} strokeWidth={2.2} aria-hidden />
            العملات المقبولة
          </h3>
          {currency.acceptsAll ? (
            <p className="store-info-sheet__currency-all">جميع العملات المدعومة</p>
          ) : currency.labels.length ? (
            <div className="store-info-sheet__currency-tags">
              {currency.labels.map((label) => (
                <span key={label} className="store-info-sheet__currency-tag">{label}</span>
              ))}
            </div>
          ) : (
            <p className="store-info-sheet__empty">لم يحدد المتجر تفضيلات العملة بعد.</p>
          )}
        </section>

        <button type="button" className="store-info-sheet__close" onClick={onClose}>
          <X size={16} aria-hidden />
          إغلاق
        </button>
      </div>
    </CheckoutBottomSheet>
  );
}

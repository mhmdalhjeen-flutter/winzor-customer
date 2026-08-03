import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export default function CheckoutBottomSheet({ open, title, onClose, children }) {
  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  if (!open) return null;

  return (
    <div className="checkout-sheet" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="checkout-sheet__backdrop" onClick={onClose} aria-label="إغلاق" />
      <div className="checkout-sheet__panel">
        <div className="checkout-sheet__handle" aria-hidden />
        <div className="checkout-sheet__head">
          <h2 className="checkout-sheet__title">{title}</h2>
          <button type="button" className="checkout-sheet__close" onClick={onClose} aria-label="إغلاق">
            <X size={18} />
          </button>
        </div>
        <div className="checkout-sheet__body">
          {children}
        </div>
      </div>
    </div>
  );
}

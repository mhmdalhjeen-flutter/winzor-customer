import React, { useEffect } from 'react';
import { X } from 'lucide-react';

/**
 * Centered modal on desktop; bottom sheet on mobile (checkout-review breakpoints).
 */
export default function CheckoutResponsiveDialog({
  open,
  title,
  onClose,
  children,
  footer = null,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="cr-dialog"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        type="button"
        className="cr-dialog__backdrop"
        onClick={onClose}
        aria-label="إغلاق"
      />
      <div className="cr-dialog__panel">
        <div className="cr-dialog__handle" aria-hidden />
        <div className="cr-dialog__head">
          <h2 className="cr-dialog__title">{title}</h2>
          <button
            type="button"
            className="cr-dialog__close"
            onClick={onClose}
            aria-label="إغلاق"
          >
            <X size={18} />
          </button>
        </div>
        <div className="cr-dialog__body">
          {children}
        </div>
        {footer && (
          <div className="cr-dialog__footer">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

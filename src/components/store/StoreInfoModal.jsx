import React from 'react';
import CheckoutResponsiveDialog from '../checkout/CheckoutResponsiveDialog';
import StoreQrPanel from './StoreQrPanel';
import StoreInfoDetails from './StoreInfoDetails';

/** Unified store info + QR modal for listing cards and store detail hero. */
export default function StoreInfoModal({ open, onClose, store }) {
  return (
    <CheckoutResponsiveDialog
      open={open}
      onClose={onClose}
      title={store?.name || 'معلومات المتجر'}
    >
      <div className="store-info-modal" dir="rtl">
        <StoreQrPanel store={store} />
        <StoreInfoDetails store={store} />
      </div>
    </CheckoutResponsiveDialog>
  );
}

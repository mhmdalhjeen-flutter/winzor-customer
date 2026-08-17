import React from 'react';
import CheckoutResponsiveDialog from '../checkout/CheckoutResponsiveDialog';
import StoreQrPanel from './StoreQrPanel';

export default function StoreQrModal({ open, onClose, store }) {
  return (
    <CheckoutResponsiveDialog
      open={open}
      onClose={onClose}
      title={store?.name ? `رمز QR — ${store.name}` : 'رمز QR للمتجر'}
    >
      <StoreQrPanel store={store} />
    </CheckoutResponsiveDialog>
  );
}

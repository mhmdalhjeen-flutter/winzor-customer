import { useCallback, useRef, useState } from 'react';
import { useAuthGate } from '../context/AuthGateContext';
import { useToast } from '../shared/Toast';
import { AUTH_GATE_MESSAGES } from '../utils/authGateMessages';
import { createReservation } from '../api/reservations';

function toApiItemType(itemType) {
  return String(itemType || 'product').toLowerCase() === 'offer' ? 'Offer' : 'Product';
}

export default function useReservationFlow() {
  const { runWithAuth } = useAuthGate();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [item, setItem] = useState(null);
  const [itemType, setItemType] = useState('product');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const submittingRef = useRef(false);

  const close = useCallback(() => {
    if (submittingRef.current) return;
    setOpen(false);
    setError('');
  }, []);

  const requestReserve = useCallback((nextItem, nextType = 'product') => {
    if (!nextItem?._id) return;
    runWithAuth(() => {
      setItem(nextItem);
      setItemType(nextType);
      setError('');
      setOpen(true);
    }, AUTH_GATE_MESSAGES.reservation);
  }, [runWithAuth]);

  const submit = useCallback(async (answers) => {
    if (submittingRef.current || !item?._id) return;
    submittingRef.current = true;
    setSubmitting(true);
    setError('');
    try {
      await createReservation({
        itemId: item._id,
        itemType: toApiItemType(itemType),
        answers,
      });
      setOpen(false);
      toast('تم إرسال الحجز بنجاح', 'success');
    } catch (err) {
      setError(err.response?.data?.message || 'تعذّر إرسال الحجز');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [item, itemType, toast]);

  return {
    requestReserve,
    modalProps: {
      open,
      item,
      itemType,
      submitting,
      error,
      onClose: close,
      onSubmit: submit,
    },
  };
}

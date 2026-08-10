import { toApiPaymentMethod } from './storePaymentHelpers';
import { createDefaultCheckoutDraft } from './checkoutConstants';

export function buildPaymentDraftFromOrder(order) {
  const draft = createDefaultCheckoutDraft();
  const transfer = order?.transferInformation || {};
  return {
    ...draft,
    transferSenderName: transfer.senderName || order?.transferName || '',
    transferContactNumber: transfer.contactNumber || order?.transferPhone || '',
    transferReferenceNumber: transfer.referenceNumber || order?.transferNumber || '',
    transferNote: transfer.note || order?.paymentNotes || '',
  };
}

/**
 * Build the difference-payment payload expected by resolve-modification.
 * Fields are duplicated flat and under `additionalPayment` so the backend
 * parser always finds them.
 */
export function buildDifferencePaymentPayload(draft, orderPaymentMethod) {
  const apiMethod = toApiPaymentMethod(orderPaymentMethod);
  const proof = draft.transferProofUrl || '';
  const transferInformation = {
    senderName: draft.transferSenderName || '',
    contactNumber: draft.transferContactNumber || '',
    referenceNumber: draft.transferReferenceNumber || '',
    note: draft.transferNote || draft.paymentNotes || '',
  };

  return {
    paymentMethod: apiMethod,
    paymentProof: proof,
    paymentProofImage: proof,
    transferName: transferInformation.senderName,
    transferPhone: transferInformation.contactNumber,
    transferNumber: transferInformation.referenceNumber,
    paymentNotes: transferInformation.note,
    transferInformation,
    additionalPayment: {
      method: apiMethod,
      proof,
      transferInformation,
    },
  };
}

export function hasDifferencePaymentProof(draft) {
  return Boolean(
    draft?.transferProofUrl
    || draft?.transferReferenceNumber?.trim()
    || (
      draft?.transferSenderName?.trim()
      && draft?.transferContactNumber?.trim()
    ),
  );
}

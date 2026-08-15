import React, {
  useEffect, useMemo, useState, useCallback, useRef,
} from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, MessageSquare } from 'lucide-react';
import useCartSummary from '../../hooks/useCartSummary';
import { useCheckout } from '../../context/CheckoutContext';
import { useAuthGate } from '../../context/AuthGateContext';
import { useToast } from '../../shared/Toast';
import { AUTH_GATE_MESSAGES } from '../../utils/authGateMessages';
import { getStoreIdFromContainer, getCartRowName, getCartRowImage } from '../../utils/cartHelpers';
import {
  DELIVERY_METHODS,
  PAYMENT_METHODS,
  getPaymentMethodLabel,
  getReceivingMethodNote,
} from '../../utils/checkoutConstants';
import {
  submitStoreOrder,
  submitAllOrders,
  buildVerificationEntriesFromConfirm,
  buildVerificationEntriesFromCheckout,
} from '../../utils/checkoutActions';
import {
  enqueuePendingOrder,
  markCartLinesConsumed,
  createClientOperationId,
} from '../../offline/pendingOrdersQueue';
import { isBrowserOnline } from '../../offline/networkStatus';
import { dropStoresFromLocalCart, isNetworkError } from '../../utils/cartActions';
import {
  rememberDeliveryPhone,
  rememberDefaultDeliveryCompanyId,
  getDefaultDeliveryCompanyId,
} from '../../utils/deliveryDefaultsStorage';
import {
  isDigitalPaymentMethod,
  isSimplePaymentMethod,
  validatePaymentDraft,
} from '../../utils/storePaymentHelpers';
import { queryKeys } from '../../lib/queryClient';
import useStorePaymentConfig from '../../hooks/useStorePaymentConfig';
import CheckoutPageShell from '../../components/checkout/CheckoutPageShell';
import CheckoutFixedBar from '../../components/checkout/CheckoutFixedBar';
import CheckoutBottomSheet from '../../components/checkout/CheckoutBottomSheet';
import CheckoutResponsiveDialog from '../../components/checkout/CheckoutResponsiveDialog';
import DeliveryInfoDialog from '../../components/checkout/DeliveryInfoDialog';
import DeliveryCompanyPicker from '../../components/checkout/DeliveryCompanyPicker';
import StoreOrderConfirmDialog from '../../components/checkout/StoreOrderConfirmDialog';
import DigitalPaymentPanel from '../../components/checkout/DigitalPaymentPanel';
import { useDeliverySession } from '../../context/DeliverySessionContext';
import CheckoutReviewItems from '../../components/checkout/review/CheckoutReviewItems';
import CheckoutPaymentOptions, { getDisplayLabel } from '../../components/checkout/review/CheckoutPaymentOptions';
import CheckoutDeliveryOptions from '../../components/checkout/review/CheckoutDeliveryOptions';
import CheckoutReviewSummary, {
  isCheckoutDeliveryComplete,
} from '../../components/checkout/review/CheckoutReviewSummary';
import { CHECKOUT_REVIEW_STEPS } from '../../components/checkout/CheckoutStepIndicator';
import StoreDeliveryNote from '../../components/checkout/review/StoreDeliveryNote';
import {
  scrollToCheckoutTarget,
  CHECKOUT_SCROLL_TARGETS,
} from '../../utils/checkoutScroll';
import '../../styles/checkout.css';
import '../../styles/checkoutReview.css';

const FLEXIBLE_PAYMENT_IDS = [
  PAYMENT_METHODS.CASH_ON_DELIVERY,
  PAYMENT_METHODS.SELLER_AGREEMENT,
];

const ADDRESS_PLACEHOLDER = 'اكتب العنوان أو أي ملاحظة للمتجر ليسهل التوصيل';

export default function OrderReview() {
  const { storeId } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { toast } = useToast();
  const { runWithAuth } = useAuthGate();
  const { data: cartStats, isLoading, isError, refetch } = useCartSummary();
  const { getDraft, updateDraft, checkoutMode, activeStoreIds, setSubmitResult, clearCheckout } = useCheckout();
  const {
    session,
    hasActiveSession,
    deliveryOrderCount,
    shouldShowInfoDialog,
    dismissInfoDialog,
    startSession,
    changeCompany,
    attachConfirmedOrder,
  } = useDeliverySession();

  const [locationError, setLocationError] = useState(null);
  const [deliveryError, setDeliveryError] = useState(null);
  const [deliveryInfoOpen, setDeliveryInfoOpen] = useState(false);
  const [companySheetOpen, setCompanySheetOpen] = useState(false);
  const [companyPickerMode, setCompanyPickerMode] = useState('select');
  const [digitalPaymentOpen, setDigitalPaymentOpen] = useState(false);
  const [addressDialogOpen, setAddressDialogOpen] = useState(false);
  const [addressDraft, setAddressDraft] = useState('');
  const [paymentDetailsSaved, setPaymentDetailsSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [validationErrors, setValidationErrors] = useState({});
  const [orderConfirmOpen, setOrderConfirmOpen] = useState(false);
  const submitLockRef = useRef(false);
  const submittedRef = useRef(false);
  const initialScrollDoneRef = useRef(false);

  const isAllMode = storeId === 'all' || checkoutMode === 'all';

  const containers = useMemo(() => {
    const all = cartStats?.containers || [];
    if (isAllMode) {
      if (activeStoreIds.length) {
        return all.filter((c) => activeStoreIds.includes(String(getStoreIdFromContainer(c))));
      }
      return all;
    }
    return all.filter((c) => String(getStoreIdFromContainer(c)) === String(storeId));
  }, [cartStats, storeId, isAllMode, activeStoreIds]);

  const primaryStoreId = isAllMode
    ? String(getStoreIdFromContainer(containers[0]))
    : String(storeId);

  const draft = getDraft(primaryStoreId, containers[0]?.customerNotes || '');
  const grandTotal = containers.reduce((sum, c) => sum + (c.total || 0), 0);

  const cartStore = containers[0]?.store || null;
  const {
    config: paymentConfig,
    enabledMethods: storeEnabledMethods,
    isLoading: paymentMethodsLoading,
  } = useStorePaymentConfig(primaryStoreId, {
    store: cartStore,
    enabled: Boolean(primaryStoreId) && !isAllMode,
  });

  const store = useMemo(() => {
    if (!paymentConfig && !cartStore) return null;
    return {
      ...(cartStore || {}),
      paymentSettings: paymentConfig?.paymentSettings || cartStore?.paymentSettings || {},
      enabledPaymentMethods: paymentConfig?.enabledPaymentMethods
        || cartStore?.enabledPaymentMethods
        || [],
    };
  }, [cartStore, paymentConfig]);

  const enabledPaymentMethods = useMemo(() => {
    if (isAllMode) return FLEXIBLE_PAYMENT_IDS;
    return storeEnabledMethods;
  }, [isAllMode, storeEnabledMethods]);

  const paymentComplete = useMemo(() => {
    if (!draft.paymentMethod) return false;
    if (isSimplePaymentMethod(draft.paymentMethod)) return true;
    if (isDigitalPaymentMethod(draft.paymentMethod)) {
      return paymentDetailsSaved && validatePaymentDraft(draft).valid;
    }
    return false;
  }, [draft, paymentDetailsSaved]);

  const deliveryComplete = useMemo(
    () => isCheckoutDeliveryComplete(draft, hasActiveSession),
    [draft, hasActiveSession],
  );

  const checkoutReady = paymentComplete && deliveryComplete;

  const progressStep = useMemo(() => {
    if (deliveryComplete) return 4;
    if (paymentComplete) return 3;
    if (draft.paymentMethod) return 2;
    return 1;
  }, [deliveryComplete, paymentComplete, draft.paymentMethod]);

  // Clear any stale auto-default selections when entering checkout review.
  useEffect(() => {
    if (!primaryStoreId) return;
    updateDraft(primaryStoreId, { paymentMethod: null, deliveryMethod: null });
    setPaymentDetailsSaved(false);
  }, [primaryStoreId, updateDraft]);

  const scrollToPayment = useCallback(() => {
    scrollToCheckoutTarget(CHECKOUT_SCROLL_TARGETS.payment);
  }, []);

  const scrollToDelivery = useCallback(() => {
    scrollToCheckoutTarget(CHECKOUT_SCROLL_TARGETS.delivery);
  }, []);

  const scrollToSubmit = useCallback(() => {
    scrollToCheckoutTarget(CHECKOUT_SCROLL_TARGETS.submit);
  }, []);

  // Guide the customer to payment when the page first loads with cart data.
  useEffect(() => {
    if (isLoading || !containers.length || initialScrollDoneRef.current) return;
    initialScrollDoneRef.current = true;
    window.setTimeout(scrollToPayment, 280);
  }, [isLoading, containers.length, scrollToPayment]);

  const handleDraftChange = useCallback((patch) => {
    updateDraft(primaryStoreId, patch);
    setValidationErrors({});
    setSubmitError(null);
  }, [primaryStoreId, updateDraft]);

  useEffect(() => {
    if (submitLockRef.current || submittedRef.current) return;
    if (!isLoading && containers.length === 0) {
      navigate('/cart', { replace: true });
    }
  }, [isLoading, containers.length, navigate]);

  const applyDeliveryMethod = (method) => {
    updateDraft(primaryStoreId, { deliveryMethod: method });
    if (method !== DELIVERY_METHODS.NEARBY) {
      setLocationError(null);
    }
    if (method !== DELIVERY_METHODS.DELIVERY) {
      setDeliveryError(null);
    }
  };

  const openCompanyPicker = (mode = 'select') => {
    setCompanyPickerMode(mode);
    setCompanySheetOpen(true);
  };

  const handleCompanySelect = (company) => {
    if (companyPickerMode === 'change') {
      changeCompany(company);
    } else {
      startSession(company);
    }
    rememberDefaultDeliveryCompanyId(company.id);
    applyDeliveryMethod(DELIVERY_METHODS.DELIVERY);
    setCompanySheetOpen(false);
    setDeliveryError(null);
    if (companyPickerMode === 'select') {
      scrollToSubmit();
    }
  };

  const openDelfryFlow = () => {
    if (shouldShowInfoDialog()) {
      setDeliveryInfoOpen(true);
      return;
    }
    openCompanyPicker('select');
  };

  const handleDeliverySelect = (method) => {
    if (method === DELIVERY_METHODS.NEARBY) {
      if (draft.deliveryMethod !== DELIVERY_METHODS.NEARBY) {
        updateDraft(primaryStoreId, { deliveryMethod: null });
      }
      setAddressDraft(
        draft.deliveryMethod === DELIVERY_METHODS.NEARBY
          ? (draft.locationDetails || '')
          : '',
      );
      setLocationError(null);
      setAddressDialogOpen(true);
      return;
    }

    if (method === DELIVERY_METHODS.DELIVERY) {
      if (draft.deliveryMethod === DELIVERY_METHODS.DELIVERY && hasActiveSession) {
        openCompanyPicker('change');
        return;
      }
      updateDraft(primaryStoreId, { deliveryMethod: null });
      openDelfryFlow();
      return;
    }

    if (method === DELIVERY_METHODS.PICKUP) {
      applyDeliveryMethod(method);
      scrollToSubmit();
    }
  };

  const handleDeliveryInfoContinue = (dontShowAgain) => {
    dismissInfoDialog(dontShowAgain);
    setDeliveryInfoOpen(false);
    openCompanyPicker('select');
  };

  const handlePaymentSelect = (method) => {
    updateDraft(primaryStoreId, { paymentMethod: method });
    setValidationErrors({});
    setSubmitError(null);

    if (isSimplePaymentMethod(method)) {
      setPaymentDetailsSaved(true);
      scrollToDelivery();
    } else if (isDigitalPaymentMethod(method)) {
      setPaymentDetailsSaved(false);
      setDigitalPaymentOpen(true);
    } else {
      setPaymentDetailsSaved(false);
    }
  };

  const handleDigitalSave = () => {
    const validation = validatePaymentDraft(draft);
    if (!validation.valid) {
      setValidationErrors({ general: validation.message });
      toast(validation.message, 'error');
      return;
    }
    setValidationErrors({});
    setPaymentDetailsSaved(true);
    setDigitalPaymentOpen(false);
    scrollToDelivery();
  };

  const handleAddressSave = () => {
    const trimmed = addressDraft.trim();
    if (!trimmed) {
      const msg = 'يرجى إضافة تفاصيل موقعك لمساعدة المتجر في الوصول إليك';
      setLocationError(msg);
      toast(msg, 'error');
      return;
    }
    updateDraft(primaryStoreId, {
      deliveryMethod: DELIVERY_METHODS.NEARBY,
      locationDetails: trimmed,
    });
    setLocationError(null);
    setSubmitError(null);
    setAddressDialogOpen(false);
    scrollToSubmit();
  };

  const handleAddressDialogClose = () => {
    setAddressDialogOpen(false);
    setLocationError(null);
  };

  const nearbyStoreNote = store
    ? getReceivingMethodNote(store, 'freeNearbyDelivery')
    : '';

  const validateBeforeSubmit = () => {
    if (!draft.paymentMethod) {
      const msg = 'يرجى اختيار طريقة الدفع';
      setSubmitError(msg);
      toast(msg, 'error');
      scrollToCheckoutTarget(CHECKOUT_SCROLL_TARGETS.payment);
      return false;
    }

    if (!draft.deliveryMethod) {
      const msg = 'يرجى اختيار طريقة التوصيل';
      setSubmitError(msg);
      toast(msg, 'error');
      scrollToCheckoutTarget(CHECKOUT_SCROLL_TARGETS.delivery);
      return false;
    }

    if (
      draft.deliveryMethod === DELIVERY_METHODS.NEARBY
      && !draft.locationDetails?.trim()
    ) {
      const msg = 'يرجى إضافة تفاصيل موقعك لمساعدة المتجر في الوصول إليك';
      setLocationError(msg);
      toast(msg, 'error');
      setAddressDraft(draft.locationDetails || '');
      setAddressDialogOpen(true);
      return false;
    }
    setLocationError(null);

    if (
      draft.deliveryMethod === DELIVERY_METHODS.DELIVERY
      && !hasActiveSession
    ) {
      const msg = 'يرجى اختيار شركة التوصيل قبل تأكيد الطلب';
      setDeliveryError(msg);
      toast(msg, 'error');
      openCompanyPicker('select');
      return false;
    }
    setDeliveryError(null);

    if (!paymentComplete) {
      const msg = isDigitalPaymentMethod(draft.paymentMethod)
        ? 'يرجى إكمال بيانات الدفع قبل تأكيد الطلب'
        : 'يرجى اختيار طريقة الدفع';
      setSubmitError(msg);
      toast(msg, 'error');
      if (isDigitalPaymentMethod(draft.paymentMethod)) {
        setDigitalPaymentOpen(true);
      }
      return false;
    }

    const validation = validatePaymentDraft(draft);
    if (!validation.valid) {
      setValidationErrors({ general: validation.message });
      setSubmitError(validation.message);
      toast(validation.message, 'error');
      return false;
    }
    return true;
  };

  const doSubmit = async () => {
    if (submitLockRef.current || submitting) return;
    if (!validateBeforeSubmit()) return;

    submitLockRef.current = true;
    setSubmitting(true);
    setSubmitError(null);
    setValidationErrors({});
    setOrderConfirmOpen(false);

    const storeName = containers[0]?.storeName || containers[0]?.store?.name;
    const addedToDelivery = !isAllMode
      && draft.deliveryMethod === DELIVERY_METHODS.DELIVERY
      && hasActiveSession;

    const clientOperationId = createClientOperationId();

    const buildOfflineOrder = () => ({
      type: 'store_order',
      clientOperationId,
      mode: isAllMode ? 'all' : 'single',
      storeId: isAllMode ? null : String(storeId),
      storeName: storeName || null,
      draft: { ...draft },
      draftsByStore: isAllMode
        ? Object.fromEntries(
          containers.map((c) => {
            const sid = String(getStoreIdFromContainer(c));
            return [sid, getDraft(sid, c.customerNotes || '')];
          }),
        )
        : { [String(storeId)]: { ...draft } },
      containers: containers.map((c) => ({
        storeId: getStoreIdFromContainer(c),
        storeName: c.storeName || c.store?.name || null,
        total: c.total || 0,
        items: (c.items || []).map((item) => ({
          itemId: item.itemId || item._id || item.offer || item.product,
          itemType: item.itemType,
          name: item.name || item.title,
          qty: item.qty,
          price: item.price,
          selectedOptions: item.selectedOptions || item.options || null,
          notes: item.notes || null,
        })),
        customerNotes: c.customerNotes || '',
      })),
      deliverySession: hasActiveSession && session
        ? {
          companyId: session.company?._id || session.company?.id || null,
          companyName: session.company?.nameAr || session.company?.name || '',
        }
        : null,
      attachToDelivery: addedToDelivery,
      grandTotal,
    });

    const finishSuccess = ({
      message,
      verificationCodes = [],
      addedToDelivery = false,
      queuedOffline = false,
      orderId = null,
      pendingOpId = null,
    }) => {
      submittedRef.current = true;

      if (draft.transferContactNumber?.trim()) {
        rememberDeliveryPhone(draft.transferContactNumber);
      }

      const allCartContainers = cartStats?.containers || [];
      const confirmedStoreIds = isAllMode
        ? containers.map((c) => String(getStoreIdFromContainer(c)))
        : [String(storeId)];
      const remainingOrdersCount = allCartContainers.filter(
        (c) => !confirmedStoreIds.includes(String(getStoreIdFromContainer(c))),
      ).length;

      const confirmedInvoices = containers.map((c) => ({
        storeName: c.storeName || c.store?.name || 'متجر',
        items: (c.items || []).map((row) => ({
          name: getCartRowName(row),
          image: getCartRowImage(row),
        })),
        total: c.total || 0,
      }));

      const confirmedGrandTotal = containers.reduce((sum, c) => sum + (c.total || 0), 0);

      setSubmitResult({
        message,
        verificationCodes,
        storeCount: containers.length,
        grandTotal: confirmedGrandTotal,
        confirmedInvoices,
        remainingOrdersCount,
        addedToDeliverySession: addedToDelivery,
        deliveryCompanyName: addedToDelivery
          ? (session?.company?.nameAr || session?.company?.name || '')
          : null,
        queuedOffline,
      });

      if (addedToDelivery) {
        attachConfirmedOrder({
          orderId,
          pendingOpId,
          storeId,
          storeName: storeName || '',
        });
      }

      if (remainingOrdersCount > 0) {
        navigate('/checkout/pending', { replace: true });
        return;
      }

      clearCheckout();
      navigate('/', { replace: true });
    };

    const queueOffline = async (message) => {
      const queued = await enqueuePendingOrder(buildOfflineOrder());
      const consumedStoreIds = isAllMode ? null : [String(storeId)];
      await markCartLinesConsumed({ orderOpId: queued.id, storeIds: consumedStoreIds });
      dropStoresFromLocalCart(consumedStoreIds);
      finishSuccess({
        message,
        queuedOffline: true,
        addedToDelivery,
        pendingOpId: queued.id,
      });
    };

    try {
      if (!isBrowserOnline()) {
        await queueOffline(
          'تم حفظ طلبك محلياً. سيتم إرساله تلقائياً عند عودة الاتصال بالإنترنت.',
        );
        return;
      }

      let data;
      let verificationCodes = [];

      if (isAllMode) {
        data = await submitAllOrders({ clientOperationId });
        verificationCodes = buildVerificationEntriesFromCheckout(data, containers);
      } else {
        data = await submitStoreOrder(storeId, draft, { clientOperationId });
        verificationCodes = buildVerificationEntriesFromConfirm(data, storeName);
      }

      finishSuccess({
        message: 'سيتم مراجعة طلبك من المتجر وسيصلك إشعار عند تأكيده',
        verificationCodes,
        addedToDelivery,
        orderId: data?.order?.id || data?.order?._id || null,
      });

      try {
        await Promise.allSettled([
          qc.invalidateQueries({ queryKey: queryKeys.cart }),
          qc.invalidateQueries({ queryKey: queryKeys.myOrders }),
        ]);
      } catch {
        /* ignore */
      }
    } catch (err) {
      if (err?.response?.status === 429) {
        const msg = 'تم إرسال طلبات كثيرة. يرجى الانتظار قليلاً ثم المحاولة مرة أخرى.';
        setSubmitError(msg);
        toast(msg, 'error');
        return;
      }

      if (isNetworkError(err)) {
        try {
          await queueOffline(
            'تعذّر الاتصال. تم حفظ طلبك وسيُرسل تلقائياً عند عودة الإنترنت.',
          );
          return;
        } catch {
          /* fall through */
        }
      }

      const msg = err.response?.data?.message || 'تعذّر إرسال الطلب. حاول مجدداً.';
      setSubmitError(msg);
      toast(msg, 'error');
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  const handleSubmit = () => {
    if (submitLockRef.current || submitting) return;
    runWithAuth(() => {
      if (!validateBeforeSubmit()) return;
      setOrderConfirmOpen(true);
    }, AUTH_GATE_MESSAGES.orderConfirm);
  };

  const handleConfirmSend = () => {
    if (submitLockRef.current || submitting) return;
    doSubmit();
  };

  const emptyMessage = isError
    ? 'تعذّر تحميل السلة. تحقق من الاتصال وحاول مجدداً.'
    : null;

  const digitalPaymentTitle = draft.paymentMethod
    ? (getDisplayLabel(draft.paymentMethod) || getPaymentMethodLabel(draft.paymentMethod))
    : 'بيانات الدفع';

  return (
    <CheckoutPageShell
      title="إتمام الطلب"
      subtitle={null}
      currentStep={progressStep}
      steps={CHECKOUT_REVIEW_STEPS}
      stepVariant="review"
      pageClassName="checkout-page--review"
      titleClassName="checkout-page__titles--review"
      backTo="/cart"
      aboveBottomNav={false}
      loading={isLoading}
      error={emptyMessage}
      footer={!isLoading && containers.length > 0 && (
        <CheckoutFixedBar
          className="checkout-fixed-bar--review"
          label="إتمام الطلب"
          icon={CheckCircle2}
          onClick={handleSubmit}
          loading={submitting}
          disabled={!checkoutReady}
          hint={submitError}
        />
      )}
    >
      {containers.length > 0 && (
        <div className="checkout-review-layout">
          <div className="checkout-review-main">
            <CheckoutReviewItems
              containers={containers}
              grandTotal={grandTotal}
            />

            <CheckoutPaymentOptions
                value={draft.paymentMethod}
                enabledMethods={enabledPaymentMethods}
                disableDigital={isAllMode}
                loading={!isAllMode && paymentMethodsLoading && !enabledPaymentMethods.length}
                store={isAllMode ? null : store}
                draft={draft}
                paymentDetailsSaved={paymentDetailsSaved}
                onSelect={handlePaymentSelect}
                onEditDigital={() => setDigitalPaymentOpen(true)}
                errors={validationErrors}
              />

            <CheckoutDeliveryOptions
                value={draft.deliveryMethod}
                store={isAllMode ? null : store}
                draft={draft}
                hasActiveSession={hasActiveSession}
                session={session}
                locationError={locationError}
                deliveryError={deliveryError}
                onSelect={handleDeliverySelect}
                onEditAddress={() => {
                  setAddressDraft(draft.locationDetails || '');
                  setAddressDialogOpen(true);
                }}
                onChangeCompany={() => openCompanyPicker('change')}
              />

            <section className="cr-section cr-notes-section">
              <h2 className="cr-section__title">
                <MessageSquare size={16} aria-hidden />
                {' '}
                ملاحظات الطلب
              </h2>
              <label className="checkout-notes-field">
                <span>ملاحظة عامة (اختياري)</span>
                <textarea
                  value={draft.customerNotes}
                  onChange={(e) => handleDraftChange({ customerNotes: e.target.value })}
                  placeholder="أي ملاحظات إضافية للمتجر..."
                  rows={2}
                />
              </label>
            </section>

            <div id={CHECKOUT_SCROLL_TARGETS.submit} className="checkout-review-submit-mobile">
              <CheckoutReviewSummary
                containers={containers}
                grandTotal={grandTotal}
                draft={draft}
                paymentComplete={paymentComplete}
                deliveryComplete={deliveryComplete}
                onSubmit={handleSubmit}
                submitting={submitting}
                submitError={submitError}
                submitDisabled={!checkoutReady}
              />
            </div>

            {isError && (
              <button type="button" className="checkout-retry-btn" onClick={() => refetch()}>
                إعادة المحاولة
              </button>
            )}
          </div>

          <div className="checkout-review-sidebar">
            <CheckoutReviewSummary
              containers={containers}
              grandTotal={grandTotal}
              draft={draft}
              paymentComplete={paymentComplete}
              deliveryComplete={deliveryComplete}
              onSubmit={handleSubmit}
              submitting={submitting}
              submitError={submitError}
              submitDisabled={!checkoutReady}
            />
          </div>
        </div>
      )}

      {!isLoading && !isError && containers.length === 0 && (
        <div className="checkout-empty">
          <p>لا توجد منتجات للمراجعة</p>
          <button type="button" onClick={() => navigate('/cart')}>
            العودة للسلة
          </button>
        </div>
      )}

      <CheckoutResponsiveDialog
        open={digitalPaymentOpen}
        title={digitalPaymentTitle}
        onClose={() => setDigitalPaymentOpen(false)}
        footer={(
          <>
            <button
              type="button"
              className="cr-dialog__btn cr-dialog__btn--ghost"
              onClick={() => setDigitalPaymentOpen(false)}
            >
              إلغاء
            </button>
            <button
              type="button"
              className="cr-dialog__btn cr-dialog__btn--primary"
              onClick={handleDigitalSave}
            >
              حفظ
            </button>
          </>
        )}
      >
        <div className="cr-digital-dialog">
          <DigitalPaymentPanel
            store={store}
            activeMethod={draft.paymentMethod}
            draft={draft}
            onChange={handleDraftChange}
            errors={validationErrors}
            loading={paymentMethodsLoading}
          />
        </div>
      </CheckoutResponsiveDialog>

      <CheckoutResponsiveDialog
        open={addressDialogOpen}
        title="توصيل مجاني"
        onClose={handleAddressDialogClose}
        footer={(
          <>
            <button
              type="button"
              className="cr-dialog__btn cr-dialog__btn--ghost"
              onClick={handleAddressDialogClose}
            >
              إلغاء
            </button>
            <button
              type="button"
              className="cr-dialog__btn cr-dialog__btn--primary"
              onClick={handleAddressSave}
            >
              حفظ
            </button>
          </>
        )}
      >
        {nearbyStoreNote && (
          <StoreDeliveryNote note={nearbyStoreNote} className="cr-store-note--modal" />
        )}
        <label className="cr-address-field">
          <span className="cr-address-field__label">ملاحظة التوصيل</span>
          <textarea
            value={addressDraft}
            onChange={(e) => setAddressDraft(e.target.value)}
            placeholder={ADDRESS_PLACEHOLDER}
            rows={4}
            autoFocus
          />
        </label>
        {locationError && (
          <p className="cr-field-error" role="alert">{locationError}</p>
        )}
      </CheckoutResponsiveDialog>

      <DeliveryInfoDialog
        open={deliveryInfoOpen}
        onContinue={handleDeliveryInfoContinue}
        onCancel={() => setDeliveryInfoOpen(false)}
      />

      <StoreOrderConfirmDialog
        open={orderConfirmOpen}
        loading={submitting}
        onConfirm={handleConfirmSend}
        onReview={() => setOrderConfirmOpen(false)}
      />

      <CheckoutBottomSheet
        open={companySheetOpen}
        title={companyPickerMode === 'change' ? 'تغيير شركة التوصيل' : 'اختر شركة التوصيل'}
        onClose={() => setCompanySheetOpen(false)}
      >
        <DeliveryCompanyPicker
          value={session?.companyId}
          onSelect={handleCompanySelect}
        />
      </CheckoutBottomSheet>
    </CheckoutPageShell>
  );
}

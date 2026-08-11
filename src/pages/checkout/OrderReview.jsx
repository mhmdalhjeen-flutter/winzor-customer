import React, { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Truck, CreditCard, MessageSquare } from 'lucide-react';
import useCartSummary from '../../hooks/useCartSummary';
import { useCheckout } from '../../context/CheckoutContext';
import { useAuthGate } from '../../context/AuthGateContext';
import { useToast } from '../../shared/Toast';
import { AUTH_GATE_MESSAGES } from '../../utils/authGateMessages';
import { getStoreIdFromContainer, getCartRowName, getCartRowImage } from '../../utils/cartHelpers';
import {
  DELIVERY_METHODS,
  PAYMENT_METHODS,
  getDeliveryMethodLabel,
  getPaymentMethodLabel,
  getEnabledDeliveryMethodIds,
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
  getPaymentMethodStoreNote,
} from '../../utils/storePaymentHelpers';
import { queryKeys } from '../../lib/queryClient';
import { getDeliveryCompanyById } from '../../utils/deliveryCompanies';
import useStorePaymentConfig from '../../hooks/useStorePaymentConfig';
import CheckoutPageShell from '../../components/checkout/CheckoutPageShell';
import CheckoutFixedBar from '../../components/checkout/CheckoutFixedBar';
import CheckoutInvoiceCard from '../../components/checkout/CheckoutInvoiceCard';
import CheckoutSelectorCard from '../../components/checkout/CheckoutSelectorCard';
import CheckoutBottomSheet from '../../components/checkout/CheckoutBottomSheet';
import DeliveryMethodPicker from '../../components/checkout/DeliveryMethodPicker';
import PaymentMethodPicker from '../../components/checkout/PaymentMethodPicker';
import DeliveryInfoDialog from '../../components/checkout/DeliveryInfoDialog';
import DeliveryCompanyPicker from '../../components/checkout/DeliveryCompanyPicker';
import DeliverySessionPanel from '../../components/checkout/DeliverySessionPanel';
import StoreOrderConfirmDialog from '../../components/checkout/StoreOrderConfirmDialog';
import { useDeliverySession } from '../../context/DeliverySessionContext';
import DigitalPaymentPanel from '../../components/checkout/DigitalPaymentPanel';
import '../../styles/checkout.css';

const FLEXIBLE_PAYMENT_IDS = [
  PAYMENT_METHODS.CASH_ON_DELIVERY,
  PAYMENT_METHODS.SELLER_AGREEMENT,
];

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
  const [deliverySheetOpen, setDeliverySheetOpen] = useState(false);
  const [paymentSheetOpen, setPaymentSheetOpen] = useState(false);
  const [deliveryInfoOpen, setDeliveryInfoOpen] = useState(false);
  const [companySheetOpen, setCompanySheetOpen] = useState(false);
  const [companyPickerMode, setCompanyPickerMode] = useState('select');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [validationErrors, setValidationErrors] = useState({});
  const [orderConfirmOpen, setOrderConfirmOpen] = useState(false);
  const submitLockRef = useRef(false);
  const submittedRef = useRef(false);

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

  // Cart containers already carry store delivery settings. Payment accounts come
  // from the lightweight endpoint so checkout never waits on the full catalogue.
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

  useEffect(() => {
    if (!enabledPaymentMethods.length) return;
    if (!enabledPaymentMethods.includes(draft.paymentMethod)) {
      updateDraft(primaryStoreId, { paymentMethod: enabledPaymentMethods[0] });
    }
  }, [enabledPaymentMethods, draft.paymentMethod, primaryStoreId, updateDraft]);

  useEffect(() => {
    if (!store || isAllMode) return;
    const enabledIds = getEnabledDeliveryMethodIds(store);
    if (!enabledIds.length) return;
    if (!enabledIds.includes(draft.deliveryMethod)) {
      updateDraft(primaryStoreId, {
        deliveryMethod: enabledIds[0],
        ...(enabledIds[0] !== DELIVERY_METHODS.NEARBY ? { locationDetails: draft.locationDetails } : {}),
      });
    }
  }, [store, isAllMode, draft.deliveryMethod, draft.locationDetails, primaryStoreId, updateDraft]);

  const handleDraftChange = useCallback((patch) => {
    updateDraft(primaryStoreId, patch);
    setValidationErrors({});
    setSubmitError(null);
  }, [primaryStoreId, updateDraft]);

  useEffect(() => {
    // A confirmed order empties its baskets; that must not bounce the customer
    // back to the cart while we are navigating to the result page.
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
    setDeliverySheetOpen(false);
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
  };

  const beginDeliverySelection = () => {
    setDeliverySheetOpen(false);
    if (hasActiveSession) {
      applyDeliveryMethod(DELIVERY_METHODS.DELIVERY);
      return;
    }

    // Reuse the company the customer already chose once, so they are not asked
    // to pick the same firm on every order.
    const remembered = getDeliveryCompanyById(getDefaultDeliveryCompanyId());
    if (remembered) {
      startSession(remembered);
      applyDeliveryMethod(DELIVERY_METHODS.DELIVERY);
      return;
    }

    if (shouldShowInfoDialog()) {
      setDeliveryInfoOpen(true);
      return;
    }
    openCompanyPicker('select');
  };

  const handleDeliverySelect = (method) => {
    if (method === DELIVERY_METHODS.DELIVERY) {
      beginDeliverySelection();
      return;
    }
    applyDeliveryMethod(method);
  };

  const handleDeliveryInfoContinue = (dontShowAgain) => {
    dismissInfoDialog(dontShowAgain);
    setDeliveryInfoOpen(false);

    const remembered = getDeliveryCompanyById(getDefaultDeliveryCompanyId());
    if (remembered) {
      startSession(remembered);
      applyDeliveryMethod(DELIVERY_METHODS.DELIVERY);
      return;
    }

    openCompanyPicker('select');
  };

  const handleDeliveryInfoCancel = () => {
    setDeliveryInfoOpen(false);
  };

  const handlePaymentSelect = (method) => {
    updateDraft(primaryStoreId, { paymentMethod: method });
    setValidationErrors({});
    setSubmitError(null);
    setPaymentSheetOpen(false);
  };

  const validateBeforeSubmit = () => {
    if (
      draft.deliveryMethod === DELIVERY_METHODS.NEARBY
      && !draft.locationDetails?.trim()
    ) {
      const msg = 'يرجى إضافة تفاصيل موقعك لمساعدة المتجر في الوصول إليك';
      setLocationError(msg);
      toast(msg, 'error');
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
      return false;
    }
    setDeliveryError(null);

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
    const deliverySnapshot = hasActiveSession && session
      ? {
          companyId: session.company?._id || session.company?.id || null,
          companyName: session.company?.nameAr || session.company?.name || '',
        }
      : null;
    const addedToDelivery = !isAllMode
      && draft.deliveryMethod === DELIVERY_METHODS.DELIVERY
      && hasActiveSession;

    // Shared by the online call and by any offline replay of it, so the server
    // recognises a retry instead of creating a second order.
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
      deliverySession: deliverySnapshot,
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

    // Keep the order locally and empty the baskets it consumed, so the cart
    // already matches what was ordered before the sync happens.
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
      // Offline: save the complete order locally and sync later.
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

      // Best-effort cart refresh — must not undo a successful confirm.
      try {
        await Promise.allSettled([
          qc.invalidateQueries({ queryKey: queryKeys.cart }),
          qc.invalidateQueries({ queryKey: queryKeys.myOrders }),
        ]);
      } catch {
        /* ignore */
      }
    } catch (err) {
      // Never auto-queue or auto-retry rate-limited confirms.
      if (err?.response?.status === 429) {
        const msg = 'تم إرسال طلبات كثيرة. يرجى الانتظار قليلاً ثم المحاولة مرة أخرى.';
        setSubmitError(msg);
        toast(msg, 'error');
        return;
      }

      // Network error while "online" — still queue so nothing is lost. The
      // shared clientOperationId keeps the replay safe even if the confirm
      // actually reached the server before the connection dropped.
      if (isNetworkError(err)) {
        try {
          await queueOffline(
            'تعذّر الاتصال. تم حفظ طلبك وسيُرسل تلقائياً عند عودة الإنترنت.',
          );
          return;
        } catch {
          /* fall through to normal error */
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

  return (
    <CheckoutPageShell
      title="إتمام الطلب"
      subtitle="راجع طلبك واختر طريقة الاستلام والدفع"
      currentStep={1}
      backTo="/cart"
      aboveBottomNav={false}
      loading={isLoading}
      error={emptyMessage}
      footer={!isLoading && containers.length > 0 && (
        <CheckoutFixedBar
          label="إرسال الطلب"
          icon={CheckCircle2}
          onClick={handleSubmit}
          loading={submitting}
          hint={submitError}
        />
      )}
    >
      {containers.length > 0 && (
        <div className="checkout-content checkout-content--unified">
          {/* 1. Order summary */}
          <section className="checkout-section checkout-section--compact">
            <h3 className="checkout-section__title">ملخص الطلب</h3>
            {containers.map((container) => (
              <CheckoutInvoiceCard
                key={getStoreIdFromContainer(container)}
                container={container}
              />
            ))}
          </section>

          {/* 2. Delivery method */}
          <CheckoutSelectorCard
            title="طريقة الاستلام"
            value={getDeliveryMethodLabel(draft.deliveryMethod)}
            placeholder="اختر طريقة الاستلام"
            icon={Truck}
            onPress={() => setDeliverySheetOpen(true)}
            onEdit={() => setDeliverySheetOpen(true)}
          >
            {draft.deliveryMethod === DELIVERY_METHODS.NEARBY && (
              <div className="checkout-selector-card__expand">
                {getReceivingMethodNote(store, 'freeNearbyDelivery') && (
                  <p className="checkout-method-store-note">
                    {getReceivingMethodNote(store, 'freeNearbyDelivery')}
                  </p>
                )}
                <label htmlFor="checkout-location-details" className="checkout-notes-field">
                  <span>تفاصيل الموقع</span>
                  <textarea
                    id="checkout-location-details"
                    value={draft.locationDetails}
                    onChange={(e) => {
                      handleDraftChange({ locationDetails: e.target.value });
                      if (e.target.value.trim()) setLocationError(null);
                    }}
                    placeholder="شمال غزة - آخر الجلاء - مقابل ماركت البشير"
                    rows={2}
                  />
                </label>
                <p className="checkout-location__hint">أدخل عنوانك بدقة ليصل الطلب إليك بسرعة</p>
                {locationError && (
                  <p className="checkout-location__error">{locationError}</p>
                )}
              </div>
            )}

            {draft.deliveryMethod === DELIVERY_METHODS.PICKUP && getReceivingMethodNote(store, 'storePickup') && (
              <div className="checkout-selector-card__expand">
                <p className="checkout-method-store-note">
                  {getReceivingMethodNote(store, 'storePickup')}
                </p>
              </div>
            )}

            {draft.deliveryMethod === DELIVERY_METHODS.DELIVERY && (
              <div className="checkout-selector-card__expand">
                {hasActiveSession ? (
                  <DeliverySessionPanel
                    session={session}
                    deliveryOrderCount={deliveryOrderCount}
                    onChangeCompany={() => openCompanyPicker('change')}
                  />
                ) : (
                  <div className="delivery-session-panel delivery-session-panel--empty">
                    <p>لم يتم اختيار شركة توصيل بعد.</p>
                    <button
                      type="button"
                      className="delivery-session-panel__choose-btn"
                      onClick={beginDeliverySelection}
                    >
                      اختر شركة التوصيل
                    </button>
                  </div>
                )}
                {deliveryError && (
                  <p className="checkout-location__error">{deliveryError}</p>
                )}
              </div>
            )}
          </CheckoutSelectorCard>

          {/* 3. Payment method + dynamic details */}
          <CheckoutSelectorCard
            title="طريقة الدفع"
            value={getPaymentMethodLabel(draft.paymentMethod)}
            placeholder="اختر طريقة الدفع"
            icon={CreditCard}
            onPress={() => setPaymentSheetOpen(true)}
            onEdit={() => setPaymentSheetOpen(true)}
          >
            {isSimplePaymentMethod(draft.paymentMethod) && (
              <div className="checkout-selector-card__expand">
                {getPaymentMethodStoreNote(store, draft.paymentMethod) && (
                  <p className="checkout-method-store-note">
                    {getPaymentMethodStoreNote(store, draft.paymentMethod)}
                  </p>
                )}
                <label className="checkout-notes-field">
                  <span>ملاحظة (اختياري)</span>
                  <textarea
                    value={draft.paymentNotes}
                    onChange={(e) => handleDraftChange({ paymentNotes: e.target.value })}
                    placeholder="أي تعليمات خاصة للمتجر..."
                    rows={2}
                  />
                </label>
              </div>
            )}

            {isDigitalPaymentMethod(draft.paymentMethod) && (
              <div className="checkout-selector-card__expand checkout-selector-card__expand--payment checkout-selector-card__expand--instant">
                {getPaymentMethodStoreNote(store, draft.paymentMethod) && (
                  <p className="checkout-method-store-note">
                    {getPaymentMethodStoreNote(store, draft.paymentMethod)}
                  </p>
                )}
                <DigitalPaymentPanel
                  store={store}
                  activeMethod={draft.paymentMethod}
                  draft={draft}
                  onChange={handleDraftChange}
                  errors={validationErrors}
                />
              </div>
            )}
          </CheckoutSelectorCard>

          {/* 4. General notes */}
          <section className="checkout-section checkout-section--compact">
            <h3 className="checkout-section__title">
              <MessageSquare size={16} />
              ملاحظات الطلب
            </h3>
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

          {isError && (
            <button type="button" className="checkout-retry-btn" onClick={() => refetch()}>
              إعادة المحاولة
            </button>
          )}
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

      <CheckoutBottomSheet
        open={deliverySheetOpen}
        title="طريقة الاستلام"
        onClose={() => setDeliverySheetOpen(false)}
      >
        <DeliveryMethodPicker
          value={draft.deliveryMethod}
          onSelect={handleDeliverySelect}
          store={isAllMode ? null : store}
        />
      </CheckoutBottomSheet>

      <CheckoutBottomSheet
        open={paymentSheetOpen}
        title="طريقة الدفع"
        onClose={() => setPaymentSheetOpen(false)}
      >
        <PaymentMethodPicker
          value={draft.paymentMethod}
          onSelect={handlePaymentSelect}
          disableDigital={isAllMode}
          enabledMethods={enabledPaymentMethods}
          loading={!isAllMode && paymentMethodsLoading && !enabledPaymentMethods.length}
          store={isAllMode ? null : store}
        />
      </CheckoutBottomSheet>

      <DeliveryInfoDialog
        open={deliveryInfoOpen}
        onContinue={handleDeliveryInfoContinue}
        onCancel={handleDeliveryInfoCancel}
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

/**
 * Build customer-facing delivery journey from an active delivery session.
 * Uses backend storeStops collectionStatus — no inferred state.
 */

const TERMINAL_SESSION_STATUSES = new Set(['completed', 'rejected', 'cancelled', 'delivered']);

export function isActiveDeliverySession(session) {
  if (!session?.status) return false;
  return !TERMINAL_SESSION_STATUSES.has(String(session.status).toLowerCase());
}

export function buildDeliveryJourney(session) {
  if (!session || !isActiveDeliverySession(session)) return null;

  const stops = session.storeStops || [];
  if (!stops.length) return null;

  const hasDriver = Boolean(
    session.assignedDriver?.name
    || session.driverName
    || ['driver_assigned', 'out_for_delivery', 'accepted'].includes(session.status),
  );

  const allCollected = stops.every((s) => s.collectionStatus === 'collected');
  const firstPendingIdx = stops.findIndex((s) => s.collectionStatus !== 'collected');

  let headline = '';
  if (allCollected && (session.status === 'out_for_delivery' || allCollected)) {
    headline = '🚚 تم استلام جميع الطلبات — السائق في الطريق إليك';
  } else if (session.status === 'out_for_delivery' && !allCollected) {
    const next = stops[firstPendingIdx];
    headline = next?.storeName
      ? `🚚 السائق متجه إلى ${next.storeName}`
      : '🚚 السائق متجه إلى المتجر';
  } else if (hasDriver && firstPendingIdx >= 0) {
    const next = stops[firstPendingIdx];
    headline = next?.storeName
      ? `🚚 السائق متجه إلى ${next.storeName}`
      : '🚚 السائق متجه إلى المتجر';
  } else if (session.status === 'ready_for_pickup' || session.status === 'waiting_for_stores') {
    headline = '⏳ بانتظار استلام الطلبات من المتاجر';
  } else {
    headline = session.customerStatusLabel || session.statusLabel || 'متابعة التوصيل';
  }

  const storeSteps = stops.map((stop, idx) => {
    if (stop.collectionStatus === 'collected') {
      return {
        key: String(stop.order || idx),
        storeName: stop.storeName || 'متجر',
        orderNumber: stop.orderNumber || '',
        icon: '✅',
        label: `تم الاستلام${stop.storeName ? ` — ${stop.storeName}` : ''}`,
        tone: 'done',
      };
    }
    if (idx === firstPendingIdx && hasDriver) {
      return {
        key: String(stop.order || idx),
        storeName: stop.storeName || 'متجر',
        orderNumber: stop.orderNumber || '',
        icon: '🚚',
        label: `السائق متجه إلى ${stop.storeName || 'المتجر'}`,
        tone: 'active',
      };
    }
    return {
      key: String(stop.order || idx),
      storeName: stop.storeName || 'متجر',
      orderNumber: stop.orderNumber || '',
      icon: '⏳',
      label: 'بانتظار الاستلام',
      tone: 'waiting',
    };
  });

  return {
    headline,
    storeSteps,
    driverName: session.driverName || session.assignedDriver?.name || '',
    sessionStatus: session.status,
    allCollected,
  };
}

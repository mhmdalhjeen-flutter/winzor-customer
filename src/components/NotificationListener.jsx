import { useEffect, useRef, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../shared/Toast';
import api from '../api/axios';
import { queryKeys } from '../lib/queryClient';
import { IMPORTANT_NOTIFICATION_TYPES } from '../lib/cacheConfig';
import { navigateToOrder } from '../utils/orderHelpers';

const STORAGE_KEY = 'seenImportantNotifIds';
const ONLINE_POLL_MS = 20000;
const OFFLINE_POLL_MS = 60000;

const POINT_NOTIF_TYPES = new Set(['order_point_gift', 'referral_batch', 'reward', 'prize']);

const ORDER_NOTIF_TYPES = new Set([
  'order_confirmed',
  'order_rejected',
  'order_status',
  'order',
  'order_modification_requested',
  'order_modification_resolved',
  'payment_method_change_requested',
  'payment_data_review_requested',
]);

function loadSeenIds() {
  try {
    return new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'));
  } catch {
    return new Set();
  }
}

function saveSeenIds(set) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...set].slice(-60)));
  } catch {
    /* ignore */
  }
}

function isImportantNotification(notification) {
  if (!notification?.type) return false;
  if (IMPORTANT_NOTIFICATION_TYPES.has(notification.type)) return true;

  const haystack = `${notification.type} ${notification.title || ''} ${notification.body || ''}`.toLowerCase();
  if (/message|chat|order|competition|reward|prize|membership/.test(haystack)) return true;
  if (/offer/.test(haystack) && /(store|follow|member|متجر)/.test(haystack)) return true;
  return false;
}

function toNotificationRecord(raw) {
  if (!raw) return null;
  if (raw._id) return raw;
  return {
    _id: raw.id || `push-${Date.now()}`,
    type: raw.type || raw.data?.type || 'info',
    title: raw.title || '',
    body: raw.body || '',
    data: raw.data || {},
  };
}

export default function NotificationListener() {
  const { isAuth } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const seenRef = useRef(loadSeenIds());
  const pollingRef = useRef(null);

  const processNotifications = useCallback((list) => {
    let hasNewPoint = false;
    let hasImportant = false;
    let hasOrderUpdate = false;

    for (const n of list) {
      if (seenRef.current.has(n._id)) continue;
      seenRef.current.add(n._id);
      hasImportant = true;

      if (POINT_NOTIF_TYPES.has(n.type)) {
        toast(n.body || n.title, 'success');
        hasNewPoint = true;
      } else if (ORDER_NOTIF_TYPES.has(n.type)) {
        hasOrderUpdate = true;
        const tone = n.type === 'order_rejected'
          ? 'error'
          : (n.type === 'order_modification_requested'
            || n.type === 'payment_method_change_requested'
            || n.type === 'payment_data_review_requested')
            ? 'warning'
            : 'success';
        toast(n.title || n.body, tone);
        if (n.type === 'order_rejected' && n.data?.rejectionReason) {
          window.setTimeout(() => {
            toast(n.data.rejectionReason, 'info');
          }, 400);
        }
      } else {
        toast(n.title || n.body, 'info');
      }
    }

    if (hasImportant) {
      saveSeenIds(seenRef.current);
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications });
      queryClient.invalidateQueries({ queryKey: queryKeys.unreadNotifications });
    }

    if (hasOrderUpdate) {
      queryClient.invalidateQueries({ queryKey: queryKeys.myOrders });
      queryClient.invalidateQueries({ queryKey: queryKeys.myOrderHistory });
      queryClient.invalidateQueries({ queryKey: ['orders', 'detail'] });
    }

    if (hasNewPoint) {
      queryClient.invalidateQueries({ queryKey: queryKeys.me });
      queryClient.invalidateQueries({ queryKey: queryKeys.userCenter });
      queryClient.invalidateQueries({ queryKey: ['pointSources'] });
    }
  }, [queryClient, toast]);

  const poll = useCallback(async () => {
    if (!isAuth) return;
    try {
      const { data } = await api.get('/notifications', {
        params: { unread: 'true', limit: 15 },
      });
      const list = (data.notifications || []).filter(isImportantNotification);
      processNotifications(list);
    } catch {
      /* تجاهل أخطاء الشبكة */
    }
  }, [isAuth, processNotifications]);

  const handlePushPayload = useCallback((payload) => {
    const notification = toNotificationRecord(payload);
    if (!notification || !isImportantNotification(notification)) return;
    processNotifications([notification]);
  }, [processNotifications]);

  useEffect(() => {
    if (!isAuth) return undefined;

    const schedulePoll = () => {
      if (pollingRef.current) window.clearInterval(pollingRef.current);
      const interval = navigator.onLine ? ONLINE_POLL_MS : OFFLINE_POLL_MS;
      pollingRef.current = window.setInterval(poll, interval);
    };

    const onOnline = () => {
      poll();
      schedulePoll();
    };

    const onVisible = () => {
      if (document.visibilityState === 'visible') poll();
    };

    const onServiceWorkerMessage = (event) => {
      if (event.data?.type === 'PUSH_NOTIFICATION') {
        handlePushPayload(event.data.notification);
      }
    };

    poll();
    schedulePoll();

    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisible);
    navigator.serviceWorker?.addEventListener('message', onServiceWorkerMessage);

    return () => {
      if (pollingRef.current) window.clearInterval(pollingRef.current);
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisible);
      navigator.serviceWorker?.removeEventListener('message', onServiceWorkerMessage);
    };
  }, [isAuth, poll, handlePushPayload]);

  return null;
}

export function handleOrderNotificationClick(navigate, notification) {
  const orderId = notification?.data?.orderId;
  if (!orderId) return false;

  if (
    notification?.type === 'order_modification_requested'
    || notification?.type === 'payment_method_change_requested'
    || notification?.type === 'payment_data_review_requested'
  ) {
    navigate(`/orders/${orderId}/modify`);
    return true;
  }

  navigateToOrder(navigate, orderId);
  return true;
}

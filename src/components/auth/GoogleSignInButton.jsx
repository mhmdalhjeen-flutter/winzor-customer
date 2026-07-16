import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { googleAuth, isGoogleAuthAvailable } from '../../services/authService';
import { getAuthErrorMessage } from '../../utils/authValidation';

/**
 * Official Google Identity Services button flow.
 *
 * Google does NOT support custom buttons or programmatic initiation:
 * https://developers.google.com/identity/gsi/web/guides/integrate
 * ("Using your own button is not supported. There is no API to
 * programmatically initiate a button flow.")
 *
 * The previous hidden renderButton() + .click() pattern opened the account
 * chooser but broke the popup → opener postMessage channel, so the GIS
 * callback never ran and POST /auth/google never fired.
 */

const GOOGLE_SDK_TIMEOUT_MS = 8000;

const loadGoogleSdk = () =>
  new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) {
      resolve();
      return;
    }

    const existing = document.querySelector('script[src*="accounts.google.com/gsi/client"]');
    if (existing) {
      const wait = setInterval(() => {
        if (window.google?.accounts?.id) {
          clearInterval(wait);
          resolve();
        }
      }, 100);
      setTimeout(() => {
        clearInterval(wait);
        if (window.google?.accounts?.id) resolve();
        else reject(new Error('Google SDK timeout'));
      }, GOOGLE_SDK_TIMEOUT_MS);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => {
      const wait = setInterval(() => {
        if (window.google?.accounts?.id) {
          clearInterval(wait);
          resolve();
        }
      }, 50);
      setTimeout(() => {
        clearInterval(wait);
        if (window.google?.accounts?.id) resolve();
        else reject(new Error('Google SDK unavailable'));
      }, GOOGLE_SDK_TIMEOUT_MS);
    };
    script.onerror = () => reject(new Error('Google SDK failed to load'));
    document.body.appendChild(script);
  });

const GoogleSignInButton = ({
  label,
  onSuccess,
  onError,
  onStart,
  disabled = false,
  loading = false,
}) => {
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  const onStartRef = useRef(onStart);
  onSuccessRef.current = onSuccess;
  onErrorRef.current = onError;
  onStartRef.current = onStart;

  const [ready, setReady] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const hostRef = useRef(null);
  const initializedRef = useRef(false);
  const lastWidthRef = useRef(0);

  // Stable callback — GIS holds this reference for the life of the popup.
  const handleGoogleCredential = useCallback(async (response) => {
    if (!response?.credential) {
      onErrorRef.current?.('تعذّر الحصول على بيانات Google');
      return;
    }

    onStartRef.current?.();

    try {
      const data = await googleAuth(response.credential);
      onSuccessRef.current?.(data);
    } catch (err) {
      onErrorRef.current?.(getAuthErrorMessage(err, 'تعذّر تسجيل الدخول عبر Google'));
    }
  }, []);

  useEffect(() => {
    if (!isGoogleAuthAvailable()) {
      setReady(false);
      setLoadFailed(false);
      return undefined;
    }

    // Do not tear down GIS when parent sets disabled via loading — that would
    // drop the callback while the account chooser is still open.
    setLoadFailed(false);

    let cancelled = false;
    let idleId;
    let timeoutId;
    let resizeObserver;
    const clientId = String(import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();

    const renderOfficialButton = () => {
      const host = hostRef.current;
      if (cancelled || !host || !window.google?.accounts?.id || !clientId) return;

      const width = Math.max(240, Math.min(400, Math.floor(host.offsetWidth || host.parentElement?.offsetWidth || 320)));
      if (width === lastWidthRef.current && host.querySelector('div[role="button"], iframe')) {
        return;
      }
      lastWidthRef.current = width;

      host.innerHTML = '';
      window.google.accounts.id.renderButton(host, {
        theme: 'outline',
        size: 'large',
        type: 'standard',
        text: 'continue_with',
        shape: 'rectangular',
        logo_alignment: 'left',
        width,
        locale: 'ar',
      });
      setReady(true);
    };

    const startSdk = () => {
      if (cancelled) return;
      loadGoogleSdk()
        .then(() => {
          if (cancelled || !window.google?.accounts?.id || !clientId) return;

          if (!initializedRef.current) {
            window.google.accounts.id.initialize({
              client_id: clientId,
              callback: handleGoogleCredential,
              auto_select: false,
              cancel_on_tap_outside: true,
              ux_mode: 'popup',
              // Surface GIS popup/channel failures (e.g. COOP blocking postMessage)
              error_callback: (err) => {
                onErrorRef.current?.(
                  err?.type === 'popup_closed'
                    ? 'تم إغلاق نافذة Google قبل إكمال تسجيل الدخول'
                    : 'تعذّر إكمال تسجيل الدخول عبر Google'
                );
              },
            });
            initializedRef.current = true;
          }

          renderOfficialButton();

          const host = hostRef.current;
          if (host && typeof ResizeObserver !== 'undefined') {
            resizeObserver = new ResizeObserver(() => {
              if (!cancelled) renderOfficialButton();
            });
            resizeObserver.observe(host);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setReady(false);
            setLoadFailed(true);
          }
        });
    };

    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      idleId = window.requestIdleCallback(startSdk, { timeout: 2000 });
    } else {
      timeoutId = window.setTimeout(startSdk, 1);
    }

    return () => {
      cancelled = true;
      if (idleId != null && window.cancelIdleCallback) window.cancelIdleCallback(idleId);
      if (timeoutId) window.clearTimeout(timeoutId);
      resizeObserver?.disconnect();
      setReady(false);
    };
  }, [handleGoogleCredential]);

  // Capture real user clicks on the official GIS button (for loading UI only).
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    const onPointerDown = () => {
      if (disabled || loading) return;
      onStartRef.current?.();
    };

    host.addEventListener('pointerdown', onPointerDown, true);
    return () => host.removeEventListener('pointerdown', onPointerDown, true);
  }, [disabled, loading]);

  if (!isGoogleAuthAvailable() || loadFailed) return null;

  const busy = disabled || loading;

  return (
    <div className="relative space-y-2">
      <div
        className={`relative overflow-hidden rounded-[1.35rem] bg-white shadow-[0_8px_24px_rgba(0,0,0,0.18)] transition ${
          busy ? 'pointer-events-none opacity-60' : ''
        } ${!ready ? 'min-h-[52px] animate-pulse bg-white/80' : ''}`}
        aria-busy={busy || !ready}
        aria-label={label}
      >
        {/* Official GIS button mount — must receive the real user gesture */}
        <div
          ref={hostRef}
          dir="ltr"
          className="gsi-official-btn flex w-full justify-center [&_iframe]:!max-w-full"
        />

        {loading && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-white/70">
            <Loader2 className="animate-spin text-[#4285F4]" size={22} />
          </div>
        )}
      </div>

      <p className="text-center text-[10px] font-bold text-white/70">الأسرع والأكثر أمانًا</p>
    </div>
  );
};

export default GoogleSignInButton;

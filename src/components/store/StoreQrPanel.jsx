import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Copy, QrCode } from 'lucide-react';
import { useToast } from '../../shared/Toast';
import { buildStorePublicUrl } from '../../utils/storePublicUrl';
import { downloadDataUrl } from '../../utils/downloadDataUrl';

function sanitizeDownloadName(name) {
  const cleaned = String(name || 'store')
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '')
    .trim();
  return cleaned || 'store';
}

export default function StoreQrPanel({ store }) {
  const { toast } = useToast();
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [generating, setGenerating] = useState(false);

  const storeUrl = useMemo(() => buildStorePublicUrl(store), [store]);

  useEffect(() => {
    if (!storeUrl) {
      setQrDataUrl('');
      return undefined;
    }

    let cancelled = false;
    setGenerating(true);

    QRCode.toDataURL(storeUrl, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 280,
      color: { dark: '#1e1638', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      })
      .finally(() => {
        if (!cancelled) setGenerating(false);
      });

    return () => {
      cancelled = true;
    };
  }, [storeUrl]);

  const handleDownload = () => {
    if (!qrDataUrl) {
      toast('تعذّر تحميل رمز QR', 'error');
      return;
    }
    const filename = `${sanitizeDownloadName(store?.name)}-qr.png`;
    downloadDataUrl(filename, qrDataUrl);
  };

  const handleCopyLink = async () => {
    if (!storeUrl) {
      toast('رابط المتجر غير متاح', 'error');
      return;
    }
    try {
      await navigator.clipboard.writeText(storeUrl);
      toast('تم نسخ رابط المتجر', 'success');
    } catch {
      toast('تعذّر نسخ الرابط', 'error');
    }
  };

  if (!storeUrl) {
    return (
      <p className="store-qr-panel__empty">تعذّر إنشاء رمز QR لهذا المتجر.</p>
    );
  }

  return (
    <section className="store-qr-panel" dir="rtl">
      <div className="store-qr-panel__head">
        <QrCode size={16} strokeWidth={2.2} aria-hidden />
        <div>
          <h3 className="store-qr-panel__title">رمز QR للمتجر</h3>
          <p className="store-qr-panel__subtitle">امسح الرمز أو شارك الرابط للوصول إلى صفحة المتجر</p>
        </div>
      </div>

      <div className="store-qr-panel__qr-wrap">
        {generating && !qrDataUrl ? (
          <div className="store-qr-panel__qr-placeholder" aria-hidden />
        ) : qrDataUrl ? (
          <img
            src={qrDataUrl}
            alt={`رمز QR لمتجر ${store?.name || ''}`}
            className="store-qr-panel__qr"
            width={280}
            height={280}
          />
        ) : (
          <p className="store-qr-panel__empty">تعذّر إنشاء رمز QR.</p>
        )}
      </div>

      <p className="store-qr-panel__url" dir="ltr">{storeUrl}</p>

      <div className="store-qr-panel__actions">
        <button
          type="button"
          className="store-qr-panel__btn store-qr-panel__btn--primary"
          onClick={handleDownload}
          disabled={!qrDataUrl}
        >
          <Download size={15} aria-hidden />
          تحميل رمز QR
        </button>
        <button
          type="button"
          className="store-qr-panel__btn store-qr-panel__btn--secondary"
          onClick={handleCopyLink}
        >
          <Copy size={15} aria-hidden />
          نسخ الرابط
        </button>
      </div>
    </section>
  );
}

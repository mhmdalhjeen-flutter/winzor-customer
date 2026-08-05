import React, { useEffect, useState } from 'react';
import { MapPin, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import HierarchySelect from '../HierarchySelect';

export default function NearbyRegionModal({
  open,
  onClose,
  onConfirm,
  regionTree = [],
  initialPath = [],
  regionsLoading = false,
  regionsError = null,
  onRegionsRetry,
  title = 'اختر منطقتك',
  subtitle = 'نعرض لك العروض القريبة من المنطقة التي تختارها',
  confirmLabel = 'عرض العروض القريبة',
}) {
  const [pathIds, setPathIds] = useState(initialPath);

  useEffect(() => {
    if (open) setPathIds(initialPath || []);
  }, [open, initialPath]);

  const canConfirm = pathIds.length > 0;

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="absolute inset-0 bg-black/45 backdrop-blur-[3px]"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34, mass: 0.8 }}
            className="relative w-full max-w-md rounded-t-2xl sm:rounded-2xl bg-white shadow-2xl ring-1 ring-black/5 text-right overflow-hidden"
            dir="rtl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="nearby-region-title"
          >
            <div className="bg-gradient-to-l from-emerald-50 via-white to-sky-50 px-5 pt-4 pb-3 border-b border-gray-100/80">
              <button
                type="button"
                onClick={onClose}
                className="absolute top-3 left-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/80 text-gray-500 shadow-sm"
                aria-label="إغلاق"
              >
                <X size={16} />
              </button>
              <div className="flex items-center gap-2.5 pr-1">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                  <MapPin size={18} strokeWidth={2.4} />
                </span>
                <div className="min-w-0">
                  <h3 id="nearby-region-title" className="text-base font-black text-gray-900">
                    {title}
                  </h3>
                  <p className="text-[11px] font-bold text-gray-400 mt-0.5 leading-snug">
                    {subtitle}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-4 space-y-3">
              <HierarchySelect
                tree={regionTree}
                pathIds={pathIds}
                onPathChange={setPathIds}
                loading={regionsLoading}
                error={regionsError}
                onRetry={onRegionsRetry}
                variant="light"
                allowAllAtRoot
                firstPlaceholder="اختر المنطقة"
                optionalPlaceholder="اختياري — منطقة أدق"
                showPath
              />

              <button
                type="button"
                disabled={!canConfirm}
                onClick={() => onConfirm(pathIds)}
                className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-black disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.99] transition-transform"
              >
                {confirmLabel}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

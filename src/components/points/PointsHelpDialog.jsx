import React from 'react';
import { X, Coins, Ticket, Trophy, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const HELP_ITEMS = [
  {
    icon: Coins,
    tone: 'emerald',
    title: 'ما هي النقاط؟',
    body: 'النقاط هي مكافآت من المتاجر المعتمدة تحصل عليها من كل عملية شراء من المتجر أو من هنا.',
  },
  {
    icon: Ticket,
    tone: 'amber',
    title: 'إدخال الكود',
    body: 'يُدخل الكود عبر «إدخال الكود»، ويمكنك إدخاله دون اتصال بالإنترنت. عند عودة الاتصال تُزامَن العملية وتُضاف النقاط.',
  },
  {
    icon: Sparkles,
    tone: 'violet',
    title: 'النقاط من الشراء',
    body: 'المشتريات عبر التطبيق تمنحك نقاطاً مضاعفة، وتُضاف النقاط تلقائياً بعد تأكيد المتجر للطلب.',
  },
  {
    icon: Trophy,
    tone: 'rose',
    title: 'المسابقات',
    body: 'يمكنك استخدام النقاط المتراكمة للدخول في المسابقات، وزيادة عدد المشاركات يرفع احتمال الفوز.',
  },
];

const TONE_CLASSES = {
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  amber: 'bg-amber-50 text-amber-700 ring-amber-100',
  violet: 'bg-violet-50 text-violet-700 ring-violet-100',
  rose: 'bg-rose-50 text-rose-700 ring-rose-100',
};

export default function PointsHelpDialog({ open, onClose }) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="absolute inset-0 bg-black/45 backdrop-blur-[3px]"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 480, damping: 32, mass: 0.75 }}
            className="relative w-full max-w-sm rounded-2xl bg-white shadow-2xl ring-1 ring-black/5 text-right overflow-hidden"
            dir="rtl"
          >
            <div className="bg-gradient-to-l from-emerald-50 via-white to-amber-50 px-5 pt-4 pb-3 border-b border-gray-100/80">
              <button
                type="button"
                onClick={onClose}
                className="absolute top-3 left-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/80 text-gray-500 shadow-sm"
                aria-label="إغلاق"
              >
                <X size={16} />
              </button>
              <h3 className="text-base font-black text-gray-900 pr-1">دليل النقاط السريع</h3>
              <p className="text-[11px] font-bold text-gray-400 mt-0.5">كل ما تحتاج معرفته في دقيقة</p>
            </div>

            <div className="p-4 space-y-2.5 max-h-[60vh] overflow-y-auto">
              {HELP_ITEMS.map((item) => (
                <div
                  key={item.title}
                  className="flex items-start gap-3 rounded-xl bg-gray-50/80 border border-gray-100/80 p-3"
                >
                  <span className={`shrink-0 flex h-8 w-8 items-center justify-center rounded-full ring-1 ${TONE_CLASSES[item.tone]}`}>
                    <item.icon size={15} strokeWidth={2.5} />
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-[13px] font-black text-gray-900">{item.title}</p>
                    <p className="text-[12px] font-bold text-gray-500 leading-relaxed">{item.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

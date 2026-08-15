export default function LoginRateLimitBanner({
  isRateLimited,
  formattedRemaining,
  showRetryReady = false,
}) {
  if (isRateLimited) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-4 text-center"
      >
        <p className="text-sm font-black text-amber-950">محاولات تسجيل دخول كثيرة</p>
        <p className="mt-1 text-xs font-bold leading-relaxed text-amber-900">
          لأمان حسابك، يرجى الانتظار قبل إعادة المحاولة.
        </p>
        <p className="mt-3 text-xs font-bold text-amber-800">يمكنك المحاولة مرة أخرى بعد:</p>
        <p
          className="mt-1 font-mono text-3xl font-black tabular-nums tracking-wide text-amber-950"
          aria-label={`الوقت المتبقي ${formattedRemaining}`}
        >
          {formattedRemaining}
        </p>
      </div>
    );
  }

  if (showRetryReady) {
    return (
      <div
        role="status"
        className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-center text-xs font-bold text-emerald-800"
      >
        يمكنك المحاولة الآن
      </div>
    );
  }

  return null;
}

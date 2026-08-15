import React from 'react';
import { Check } from 'lucide-react';

const DEFAULT_STEPS = [
  { id: 1, label: 'الطلب' },
  { id: 2, label: 'التأكيد' },
];

export const CHECKOUT_REVIEW_STEPS = [
  { id: 1, label: 'مراجعة الطلب' },
  { id: 2, label: 'الدفع' },
  { id: 3, label: 'التوصيل' },
  { id: 4, label: 'التأكيد' },
];

export default function CheckoutStepIndicator({
  currentStep = 1,
  steps = DEFAULT_STEPS,
  variant = 'default',
}) {
  const isReview = variant === 'review';

  return (
    <nav
      className={[
        'checkout-steps',
        isReview && 'checkout-steps--review',
        steps.length > 2 && 'checkout-steps--expanded',
      ].filter(Boolean).join(' ')}
      aria-label="خطوات إتمام الطلب"
    >
      {steps.map((step, index) => {
        const done = step.id < currentStep;
        const active = step.id === currentStep;
        const isLast = index === steps.length - 1;

        return (
          <div key={step.id} className="checkout-steps__item">
            <div className="checkout-steps__node-wrap">
              <div
                className={[
                  'checkout-steps__node',
                  done && 'checkout-steps__node--done',
                  active && 'checkout-steps__node--active',
                  isReview && done && 'checkout-steps__node--done-gold',
                  isReview && active && 'checkout-steps__node--active-gold',
                ].filter(Boolean).join(' ')}
                aria-current={active ? 'step' : undefined}
              >
                {done ? <Check size={12} strokeWidth={3} /> : step.id}
              </div>
              {!isLast && (
                <div
                  className={[
                    'checkout-steps__line',
                    done && 'checkout-steps__line--done',
                    isReview && done && 'checkout-steps__line--done-gold',
                  ].filter(Boolean).join(' ')}
                />
              )}
            </div>
            <span
              className={[
                'checkout-steps__label',
                active && 'checkout-steps__label--active',
                isReview && active && 'checkout-steps__label--active-gold',
              ].filter(Boolean).join(' ')}
            >
              {step.label}
            </span>
          </div>
        );
      })}
    </nav>
  );
}

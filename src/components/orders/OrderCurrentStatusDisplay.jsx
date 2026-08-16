import { getOrderCustomerStatusDisplay } from '../../utils/orderStatus';

export default function OrderCurrentStatusDisplay({ order, variant = 'badge', className = '' }) {
  const display = getOrderCustomerStatusDisplay(order);
  if (!display) return null;

  const text = `${display.emoji} ${display.label}`;

  if (variant === 'hero') {
    return (
      <section
        className={`order-details__status-hero order-details__status-hero--${display.tone} ${className}`.trim()}
        aria-label={display.label}
      >
        <p className="order-details__status-hero-text">{text}</p>
      </section>
    );
  }

  return (
    <span
      className={`order-details__status-chip order-details__status-chip--${display.tone} ${className}`.trim()}
      aria-label={display.label}
    >
      {text}
    </span>
  );
}

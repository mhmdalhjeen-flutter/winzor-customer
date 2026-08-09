import { buildDeliveryJourney } from '../../utils/deliveryJourneyHelpers';
import '../../styles/ordersAndDelivery.css';

export default function DeliveryJourneyPanel({ session }) {
  const journey = buildDeliveryJourney(session);
  if (!journey) return null;

  return (
    <aside className="delivery-journey-panel" aria-label="متابعة التوصيل">
      <p className="delivery-journey-panel__headline">{journey.headline}</p>
      {journey.driverName && (
        <p className="delivery-journey-panel__driver">السائق: {journey.driverName}</p>
      )}
      <ul className="delivery-journey-panel__stores">
        {journey.storeSteps.map((step) => (
          <li
            key={step.key}
            className={`delivery-journey-panel__store delivery-journey-panel__store--${step.tone}`}
          >
            <span className="delivery-journey-panel__store-icon" aria-hidden>{step.icon}</span>
            <span className="delivery-journey-panel__store-text">
              <strong>{step.storeName}</strong>
              <span>{step.label}</span>
            </span>
          </li>
        ))}
      </ul>
    </aside>
  );
}

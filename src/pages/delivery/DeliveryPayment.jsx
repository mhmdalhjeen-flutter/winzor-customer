import { useEffect } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';

/**
 * Delivery confirm and payment live on one screen now.
 * Keep this route so old links still land on the unified flow.
 */
export default function DeliveryPayment() {
  const navigate = useNavigate();

  useEffect(() => {
    navigate('/delivery/confirm', { replace: true });
  }, [navigate]);

  return <Navigate to="/delivery/confirm" replace />;
}

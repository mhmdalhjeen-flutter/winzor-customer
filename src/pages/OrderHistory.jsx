import { Navigate } from 'react-router-dom';

/** @deprecated Use /orders-delivery?tab=history */
export default function OrderHistory() {
  return <Navigate to="/orders-delivery?tab=history" replace />;
}

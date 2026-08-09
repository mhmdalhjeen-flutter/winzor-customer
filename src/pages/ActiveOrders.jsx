import { Navigate } from 'react-router-dom';

/** @deprecated Use /orders-delivery */
export default function ActiveOrders() {
  return <Navigate to="/orders-delivery" replace />;
}

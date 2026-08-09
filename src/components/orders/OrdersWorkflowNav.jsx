import { useNavigate } from 'react-router-dom';
import { ShoppingCart, ClipboardList, History } from 'lucide-react';

const LINKS = {
  cart: {
    path: '/cart',
    label: 'سلة المشتريات',
    icon: ShoppingCart,
  },
  pending: {
    path: '/orders-delivery',
    label: 'الطلبات والدلفري',
    icon: ClipboardList,
  },
  history: {
    path: '/orders-delivery?tab=history',
    label: 'الطلبات السابقة',
    icon: History,
  },
};

/**
 * Cross-navigation between cart, pending orders, and order history.
 * @param {'cart'|'pending'|'history'} current - active page key
 */
export default function OrdersWorkflowNav({ current }) {
  const navigate = useNavigate();

  return (
    <nav className="orders-workflow-nav" aria-label="تنقل الطلبات">
      {Object.entries(LINKS)
        .filter(([key]) => key !== current)
        .map(([key, link]) => (
          <button
            key={key}
            type="button"
            className="orders-workflow-nav__btn"
            onClick={() => navigate(link.path)}
          >
            <link.icon size={15} strokeWidth={2.2} aria-hidden />
            <span>{link.label}</span>
          </button>
        ))}
    </nav>
  );
}

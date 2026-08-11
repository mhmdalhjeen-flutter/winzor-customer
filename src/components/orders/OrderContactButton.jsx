import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MessageCircle, Phone } from 'lucide-react';
import { getOrderContactTarget, phoneDialHref } from '../../utils/orderContact';

export default function OrderContactButton({ order, className = '' }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const target = getOrderContactTarget(order);

  useEffect(() => {
    if (!open) return undefined;
    const onDocClick = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onDocClick);
    return () => document.removeEventListener('pointerdown', onDocClick);
  }, [open]);

  if (!target) return null;

  const tel = phoneDialHref(target.phone);
  const canChat = Boolean(target.chatUserId);
  const canCall = Boolean(tel);

  if (!canChat && !canCall) return null;

  const openChat = () => {
    if (!target.chatUserId) return;
    localStorage.setItem('chatContext', JSON.stringify({
      recipientId: target.chatUserId,
      recipientName: target.chatLabel,
      orderId: order._id || order.id,
    }));
    setOpen(false);
    navigate('/chat');
  };

  return (
    <div ref={rootRef} className={`order-contact ${className}`.trim()} dir="rtl">
      <button
        type="button"
        className="order-contact__fab"
        aria-label={target.title}
        aria-expanded={open}
        onClick={(event) => {
          event.stopPropagation();
          setOpen((value) => !value);
        }}
      >
        <MessageCircle size={16} strokeWidth={2.25} />
      </button>

      {open && (
        <div className="order-contact__menu" role="menu" aria-label={target.title}>
          <p className="order-contact__menu-title">{target.title}</p>
          {canCall && (
            <a
              href={tel}
              className="order-contact__menu-item"
              role="menuitem"
              onClick={(event) => event.stopPropagation()}
            >
              <Phone size={15} />
              {target.phoneLabel}
            </a>
          )}
          {canChat && (
            <button
              type="button"
              className="order-contact__menu-item"
              role="menuitem"
              onClick={(event) => {
                event.stopPropagation();
                openChat();
              }}
            >
              <MessageCircle size={15} />
              {target.chatLabelAction}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

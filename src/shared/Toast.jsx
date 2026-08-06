import React, { createContext, useContext, useState, useCallback } from 'react';
import { CheckCircle2, AlertCircle, Info } from 'lucide-react';

const ToastContext = createContext({ toast: () => {} });

export const useToast = () => useContext(ToastContext);

const icons = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
};

const toneClasses = {
  success: 'app-toast--success',
  error: 'app-toast--error',
  info: 'app-toast--info',
};

export const ToastProvider = ({ children }) => {
  const [items, setItems] = useState([]);

  const toast = useCallback((message, type = 'success') => {
    const id = Date.now();
    setItems((prev) => [...prev, { id, message, type }]);
    setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 3200);
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="app-toast-stack" dir="rtl">
        {items.map((t) => {
          const Icon = icons[t.type] || Info;
          return (
            <div
              key={t.id}
              className={`app-toast ${toneClasses[t.type] || toneClasses.info}`}
              role="status"
            >
              <Icon size={14} strokeWidth={2.4} className="app-toast__icon" />
              <span className="app-toast__message">{t.message}</span>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export default ToastProvider;

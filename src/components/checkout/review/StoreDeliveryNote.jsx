import React from 'react';

/** Read-only store delivery instruction — visually distinct from customer notes. */
export default function StoreDeliveryNote({ note, className = '', showLabel = true }) {
  const text = String(note || '').trim();
  if (!text) return null;

  return (
    <div className={`cr-store-note${className ? ` ${className}` : ''}`}>
      {showLabel && (
        <span className="cr-store-note__label">ملاحظة المتجر:</span>
      )}
      <p className="cr-store-note__text">{text}</p>
    </div>
  );
}

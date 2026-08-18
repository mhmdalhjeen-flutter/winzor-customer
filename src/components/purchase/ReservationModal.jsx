import { createPortal } from 'react-dom';
import { useEffect, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import {
  answersFromValues,
  getReservationFields,
  isReservationNoteField,
  reservationItemTitle,
  validateReservationAnswers,
} from '../../utils/reservationSettings';
import '../../styles/reservationModal.css';

function inputTypeFor(fieldType) {
  if (fieldType === "phone") return "tel";
  if (fieldType === "number") return "number";
  if (fieldType === "date") return "date";
  if (fieldType === "time") return "time";
  return "text";
}

export default function ReservationModal({
  open,
  item,
  itemType = "product",
  submitting = false,
  error = "",
  onClose,
  onSubmit,
}) {
  const fields = getReservationFields(item);
  const [values, setValues] = useState({});
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!open) return undefined;
    setValues({});
    setErrors({});
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [open, item?._id]);

  if (!open || !item) return null;

  const title = reservationItemTitle(item, itemType);

  const handleSubmit = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (submitting) return;
    const nextErrors = validateReservationAnswers(fields, values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    onSubmit?.(answersFromValues(fields, values));
  };

  const stop = (e) => {
    e.stopPropagation();
  };

  return createPortal(
    <div
      className="reservation-modal-overlay"
      role="presentation"
      onClick={onClose}
      onPointerDown={stop}
      onTouchStart={stop}
      onTouchMove={stop}
      onWheel={stop}
    >
      <div
        className="reservation-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="reservation-modal-title"
        dir="rtl"
        onClick={stop}
        onPointerDown={stop}
      >
        <div className="reservation-modal__head">
          <button type="button" className="reservation-modal__close" onClick={onClose} aria-label="إغلاق" disabled={submitting}>
            <X size={18} />
          </button>
          <h3 id="reservation-modal-title">احجز {title}</h3>
        </div>

        <form className="reservation-modal__body" onSubmit={handleSubmit}>
          {fields.length === 0 && (
            <p className="reservation-modal__empty">يمكنك إرسال طلب الحجز مباشرة.</p>
          )}

          {fields.map((field) => (
            isReservationNoteField(field) ? (
              <div key={field.id} className="reservation-modal__note" role="note">
                {field.content}
              </div>
            ) : (
              <label key={field.id} className="reservation-modal__field">
                <span>
                  {field.label}
                  {field.required ? " *" : ""}
                </span>
                {field.type === "textarea" ? (
                  <textarea
                    rows={3}
                    value={values[field.id] || ""}
                    onChange={(e) => setValues((prev) => ({ ...prev, [field.id]: e.target.value }))}
                    disabled={submitting}
                  />
                ) : (
                  <input
                    type={inputTypeFor(field.type)}
                    inputMode={field.type === "number" ? "decimal" : field.type === "phone" ? "tel" : undefined}
                    value={values[field.id] || ""}
                    onChange={(e) => setValues((prev) => ({ ...prev, [field.id]: e.target.value }))}
                    disabled={submitting}
                  />
                )}
                {errors[field.id] && <em>{errors[field.id]}</em>}
              </label>
            )
          ))}

          {error && <p className="reservation-modal__error">{error}</p>}

          <button type="submit" className="reservation-modal__submit" disabled={submitting}>
            {submitting ? <Loader2 size={16} className="animate-spin" /> : "إرسال الحجز"}
          </button>
        </form>
      </div>
    </div>,
    document.body,
  );
}

export const RESERVATION_FIELD_TYPES = ["text", "phone", "number", "date", "time", "textarea", "note"];

export function isReservationEnabled(item) {
  return item?.reservationSettings?.enabled === true;
}

export function isReservationNoteField(field) {
  return String(field?.type || "") === "note";
}

function normalizeFieldType(type) {
  if (type === "long_text") return "textarea";
  if (type === "ملاحظة") return "note";
  return type || "text";
}

export function getReservationFields(item) {
  const fields = Array.isArray(item?.reservationSettings?.fields)
    ? item.reservationSettings.fields
    : [];
  return [...fields]
    .map((field, index) => {
      const type = normalizeFieldType(field.type);
      const label = field.label || field.name || "";
      const content = type === "note" ? String(field.content || label || "").trim() : "";
      return {
        id: field.id,
        label,
        type,
        required: type === "note" ? false : !!field.required,
        content,
        order: Number.isInteger(field.order) ? field.order : index,
      };
    })
    .filter((field) => field.id && (isReservationNoteField(field) ? field.content : field.label))
    .sort((a, b) => a.order - b.order);
}

export function validateReservationAnswers(fields, values) {
  const errors = {};
  for (const field of fields) {
    if (isReservationNoteField(field)) continue;
    const value = String(values?.[field.id] ?? "").trim();
    if (field.required && !value) {
      errors[field.id] = `${field.label} مطلوب`;
    }
  }
  return errors;
}

export function answersFromValues(fields, values) {
  return fields
    .filter((field) => !isReservationNoteField(field))
    .map((field) => ({
      fieldId: field.id,
      value: String(values?.[field.id] ?? "").trim(),
    }));
}

export function reservationItemTitle(item, itemType = "product") {
  if (!item) return "العنصر";
  const type = String(itemType || "").toLowerCase();
  if (type === "offer") return item.title || item.name || "العرض";
  return item.name || item.title || "العنصر";
}

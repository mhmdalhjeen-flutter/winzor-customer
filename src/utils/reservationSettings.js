export const RESERVATION_FIELD_TYPES = ["text", "phone", "number", "date", "time", "textarea"];

export function isReservationEnabled(item) {
  return item?.reservationSettings?.enabled === true;
}

export function getReservationFields(item) {
  const fields = Array.isArray(item?.reservationSettings?.fields)
    ? item.reservationSettings.fields
    : [];
  return [...fields]
    .map((field, index) => ({
      id: field.id,
      label: field.label || field.name || "",
      type: field.type === "long_text" ? "textarea" : (field.type || "text"),
      required: !!field.required,
      order: Number.isInteger(field.order) ? field.order : index,
    }))
    .filter((field) => field.id && field.label)
    .sort((a, b) => a.order - b.order);
}

export function validateReservationAnswers(fields, values) {
  const errors = {};
  for (const field of fields) {
    const value = String(values?.[field.id] ?? "").trim();
    if (field.required && !value) {
      errors[field.id] = `${field.label} مطلوب`;
    }
  }
  return errors;
}

export function answersFromValues(fields, values) {
  return fields.map((field) => ({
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

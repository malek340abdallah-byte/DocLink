export type BookingFormValues = {
  patientName: string;
  email: string;
  phone: string;
  reason: string;
};

export type BookingFieldName = keyof BookingFormValues;
export type BookingFieldErrors = Partial<Record<BookingFieldName, string>>;

export function validateBookingFields(values: BookingFormValues): BookingFieldErrors {
  const errors: BookingFieldErrors = {};
  const patientName = values.patientName.trim();
  const email = values.email.trim();
  const phone = values.phone.trim();
  const reason = values.reason.trim();

  if (patientName.length < 2) errors.patientName = "Enter your full name (at least 2 characters).";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Enter a valid email address.";
  const phoneDigits = phone.replace(/\D/g, "");
  if (phoneDigits.length < 7 || phoneDigits.length > 15 || !/^[+\d(][\d\s()+.-]*$/.test(phone)) {
    errors.phone = "Enter a phone number with 7 to 15 digits.";
  }
  if (reason.length > 500) errors.reason = "Keep your reason for visit under 500 characters.";
  return errors;
}

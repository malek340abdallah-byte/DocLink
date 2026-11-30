# Patient appointment services

`appointmentsApi.ts` sends `POST /api/appointments` with only `doctorId`, `clinicId`, and `startsAt`. It sends a UUID in `Idempotency-Key` and reuses that key for retries of the same request. The server calculates `endsAt`. Same-origin requests include the browser session cookies for backend authentication.

The doctor and availability screens are still sample data. They must be replaced with the confirmed doctor, clinic, consultation duration, and availability responses before booking can be enabled for patients. Do not add fabricated UUIDs or appointment records to those screens.

`CancelAppointmentAction` sends `PATCH /api/appointments/{id}/cancel` without a body for an actual appointment supplied by its caller. It only renders for future `CONFIRMED` appointments. No patient appointment-list endpoint is currently confirmed, so the app does not fetch or fabricate appointments.

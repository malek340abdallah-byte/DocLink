# Booking service integration notes

`mockBookingService.ts` is a browser-only prototype boundary. It validates the selected doctor and availability again at submission time, creates a clearly simulated reference, and stores confirmation-only fields in `sessionStorage`. Patient name, email, phone, and visit reason are not put in the URL or retained by the mock confirmation service.

When a booking API is available, replace `createMockBooking` with a server-side call that accepts a doctor ID, appointment start time with an explicit clinic timezone (the sample clinics use `Asia/Beirut`), patient contact fields, and an optional visit reason. The server must recheck availability atomically and return a booking reference plus an authoritative status. Add an idempotency key so retries cannot create duplicate appointments. The confirmation route should then load only the returned reference from the server and distinguish pending requests from confirmed appointments.

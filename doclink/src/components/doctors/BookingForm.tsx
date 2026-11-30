"use client";

import { useRef, useState, type FormEvent } from "react";
import { AlertCircle, ArrowLeft, CheckCircle2, ShieldCheck } from "lucide-react";
import Link from "next/link";
import AppointmentSummary from "./AppointmentSummary";
import { clinicLocalTimeToIso, formatAppointmentDate, formatAppointmentTime } from "../../lib/appointments";
import { createAppointment, createIdempotencyKey } from "../../services/appointmentsApi";
import type { AppointmentRequest, BookingAppointment } from "../../types/appointment";
import type { Doctor } from "../../types/doctor";

type BookingFormProps = {
  doctor: Doctor;
  date: string;
  time: string;
  returnTo: string;
};

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export default function BookingForm({ doctor, date, time, returnTo }: BookingFormProps) {
  const submittingRef = useRef(false);
  const attemptFingerprintRef = useRef("");
  const attemptKeyRef = useRef("");
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState<BookingAppointment | null>(null);
  const profileHref = `/doctors/${doctor.id}?${new URLSearchParams({ returnTo }).toString()}#appointment`;
  const bookingContext = doctor.bookingContext;
  const startsAt = clinicLocalTimeToIso(date, time);
  const hasRealBookingContext = Boolean(
    bookingContext && isUuid(doctor.id) && bookingContext.doctorId === doctor.id
      && isUuid(bookingContext.doctorId) && isUuid(bookingContext.clinicId)
      && Number.isInteger(bookingContext.consultationMinutes) && bookingContext.consultationMinutes > 0
      && startsAt
      && bookingContext.availableStartsAt?.some((availableStart) => Date.parse(availableStart) === Date.parse(startsAt)),
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current || !hasRealBookingContext || !bookingContext) return;

    if (!startsAt || new Date(startsAt).getTime() <= Date.now()) {
      setFormError("This appointment time is invalid or has passed. Choose another available time.");
      return;
    }
    if (!bookingContext.availableStartsAt?.some((availableStart) => Date.parse(availableStart) === Date.parse(startsAt))) {
      setFormError("This time is from the sample schedule and cannot be booked. Please choose a time confirmed by the clinic.");
      return;
    }
    const request: AppointmentRequest = {
      doctorId: bookingContext.doctorId,
      clinicId: bookingContext.clinicId,
      startsAt,
    };
    const fingerprint = JSON.stringify(request);
    if (attemptFingerprintRef.current !== fingerprint) {
      try {
        attemptKeyRef.current = createIdempotencyKey();
        attemptFingerprintRef.current = fingerprint;
      } catch (error) {
        setFormError(error instanceof Error ? error.message : "We could not start this booking. Please try again.");
        return;
      }
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setFormError("");
    try {
      const appointment = await createAppointment(request, attemptKeyRef.current);
      setConfirmation(appointment);
      attemptFingerprintRef.current = "";
      attemptKeyRef.current = "";
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "We could not confirm this appointment. Please try again.");
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-8">
      <form onSubmit={handleSubmit} className="min-w-0 rounded-3xl border border-border bg-surface p-5 shadow-sm sm:p-7">
        <div>
          <h2 className="text-xl font-bold text-foreground">Confirm your appointment</h2>
          <p className="mt-1 text-sm text-secondary">Booking requires an authenticated patient session.</p>
        </div>

        {!hasRealBookingContext && !confirmation && (
          <div role="status" className="mt-5 rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm leading-relaxed text-foreground">
            <p className="font-semibold">Online booking is not connected for this profile yet.</p>
            <p className="mt-1 text-secondary">This is a sample doctor and time. Booking stays disabled until the clinic provides its real doctor and clinic IDs, consultation duration, and live availability for the selected time.</p>
          </div>
        )}

        {formError && (
          <p role="alert" className="mt-5 flex items-start gap-2 rounded-xl border border-danger/30 bg-danger/5 p-3 text-sm text-foreground">
            <AlertCircle size={18} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />{formError}
          </p>
        )}

        {confirmation ? (
          <section aria-live="polite" className="mt-6 rounded-2xl border border-primary/30 bg-light-teal p-5">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 shrink-0 text-primary-dark" size={22} aria-hidden="true" />
              <div>
                <h3 className="font-bold text-foreground">Appointment confirmed</h3>
                <p className="mt-1 text-sm text-secondary">The server confirmed your appointment.</p>
                <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-secondary">Booking reference</p>
                <p className="mt-1 break-all font-mono font-bold text-primary-dark">{confirmation.bookingReference}</p>
                <p className="mt-3 text-sm text-secondary">{new Intl.DateTimeFormat("en", { timeZone: "Asia/Beirut", dateStyle: "full" }).format(new Date(confirmation.startsAt))} at {new Intl.DateTimeFormat("en", { timeZone: "Asia/Beirut", hour: "numeric", minute: "2-digit" }).format(new Date(confirmation.startsAt))}</p>
              </div>
            </div>
          </section>
        ) : null}

        <p className="mt-6 flex items-start gap-2 rounded-xl bg-light-teal p-3 text-xs leading-relaxed text-secondary">
          <ShieldCheck size={17} className="mt-0.5 shrink-0 text-primary-dark" aria-hidden="true" />
          A booking appears only after the appointment service confirms it. When signed in, your session cookies accompany this same-origin request.
        </p>

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          <Link href={profileHref} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border px-4 py-3 text-sm font-semibold text-secondary hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            <ArrowLeft size={17} aria-hidden="true" />Back to appointment
          </Link>
          {!confirmation && (
            <button type="submit" disabled={!hasRealBookingContext || isSubmitting} className="min-h-12 rounded-xl bg-primary-dark px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-dark/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-60">
              {isSubmitting ? "Confirming appointment…" : "Confirm appointment"}
            </button>
          )}
        </div>
      </form>

      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <AppointmentSummary doctor={doctor} date={date} time={time} />
        <div className="rounded-2xl border border-border bg-surface p-4 text-sm text-secondary">
          <h2 className="font-semibold text-foreground">Appointment details</h2>
          <p className="mt-2">{doctor.fullName}</p>
          <p className="mt-1">{formatAppointmentDate(date)} at {formatAppointmentTime(time)}</p>
          <p className="mt-1">{doctor.clinicName}</p>
        </div>
      </aside>
    </div>
  );
}

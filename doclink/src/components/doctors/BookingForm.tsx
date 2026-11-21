"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, ShieldCheck } from "lucide-react";
import Link from "next/link";
import AppointmentSummary from "./AppointmentSummary";
import { formatAppointmentDate, formatAppointmentTime } from "../../lib/appointments";
import { validateBookingFields, type BookingFieldErrors, type BookingFieldName } from "../../lib/bookingValidation";
import { createMockBooking } from "../../services/mockBookingService";
import type { Doctor } from "../../types/doctor";

type BookingFormProps = {
  doctor: Doctor;
  date: string;
  time: string;
  returnTo: string;
};

export default function BookingForm({ doctor, date, time, returnTo }: BookingFormProps) {
  const router = useRouter();
  const submittingRef = useRef(false);
  const [errors, setErrors] = useState<BookingFieldErrors>({});
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const profileHref = `/doctors/${doctor.id}?${new URLSearchParams({ returnTo }).toString()}#appointment`;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;

    const formData = new FormData(event.currentTarget);
    const patientName = String(formData.get("patientName") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const phone = String(formData.get("phone") ?? "").trim();
    const reason = String(formData.get("reason") ?? "").trim();
    const nextErrors = validateBookingFields({ patientName, email, phone, reason });

    setErrors(nextErrors);
    setFormError("");
    if (Object.keys(nextErrors).length > 0) {
      const firstErrorKey = Object.keys(nextErrors)[0] as BookingFieldName | undefined;
      const firstInvalid = firstErrorKey
        ? event.currentTarget.elements.namedItem(firstErrorKey)
        : null;
      if (firstInvalid instanceof HTMLElement) firstInvalid.focus();
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      createMockBooking({
        doctorId: doctor.id,
        date,
        time,
        patientName,
        email,
        phone,
        reason,
      });
      router.replace("/booking/success");
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "We could not prepare this booking. Please try again.");
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-8">
      <form noValidate onSubmit={handleSubmit} className="min-w-0 rounded-3xl border border-border bg-surface p-5 shadow-sm sm:p-7">
        <div>
          <h2 className="text-xl font-bold text-foreground">Your details</h2>
          <p className="mt-1 text-sm text-secondary">Fields marked required are needed to prepare this simulated booking.</p>
        </div>

        {formError && (
          <p role="alert" className="mt-5 flex items-start gap-2 rounded-xl border border-danger/30 bg-danger/5 p-3 text-sm text-foreground">
            <AlertCircle size={18} className="mt-0.5 shrink-0 text-danger" aria-hidden="true" />{formError}
          </p>
        )}

        <div className="mt-6 space-y-5">
          <FormField id="patientName" label="Full name" error={errors.patientName}>
            <input id="patientName" name="patientName" autoComplete="name" required minLength={2} maxLength={100} aria-invalid={Boolean(errors.patientName)} aria-describedby={errors.patientName ? "patientName-error" : undefined} className={inputClass(Boolean(errors.patientName))} placeholder="Your first and last name" />
          </FormField>
          <FormField id="email" label="Email address" error={errors.email}>
            <input id="email" name="email" type="email" autoComplete="email" required maxLength={254} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "email-error" : undefined} className={inputClass(Boolean(errors.email))} placeholder="you@example.com" />
          </FormField>
          <FormField id="phone" label="Phone number" error={errors.phone}>
            <input id="phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" required maxLength={24} aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? "phone-error" : "phone-hint"} className={inputClass(Boolean(errors.phone))} placeholder="e.g. +961 70 123 456" />
            {!errors.phone && <p id="phone-hint" className="mt-1.5 text-xs text-secondary">Include your country code if you are outside Lebanon.</p>}
          </FormField>
          <FormField id="reason" label="Reason for visit" error={errors.reason} optional>
            <textarea id="reason" name="reason" rows={4} maxLength={500} aria-invalid={Boolean(errors.reason)} aria-describedby={errors.reason ? "reason-error" : "reason-hint"} className={`${inputClass(Boolean(errors.reason))} min-h-28 resize-y py-3`} placeholder="Share anything you would like the clinic to know (optional)." />
            {!errors.reason && <p id="reason-hint" className="mt-1.5 text-xs text-secondary">Optional, up to 500 characters.</p>}
          </FormField>
        </div>

        <p className="mt-6 flex items-start gap-2 rounded-xl bg-light-teal p-3 text-xs leading-relaxed text-secondary">
          <ShieldCheck size={17} className="mt-0.5 shrink-0 text-primary-dark" aria-hidden="true" />
          This is a demo booking. Your contact details are not sent to a clinic or saved in the confirmation.
        </p>

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          <Link href={profileHref} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border px-4 py-3 text-sm font-semibold text-secondary hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            <ArrowLeft size={17} aria-hidden="true" />Back to appointment
          </Link>
          <button type="submit" disabled={isSubmitting} className="min-h-12 rounded-xl bg-primary-dark px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-dark/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-wait disabled:opacity-70">
            {isSubmitting ? "Preparing booking…" : "Confirm mock booking"}
          </button>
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

function FormField({
  id,
  label,
  error,
  optional = false,
  children,
}: {
  id: BookingFieldName;
  label: string;
  error?: string;
  optional?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-semibold text-foreground">
        {label}{optional ? <span className="ml-1 font-normal text-secondary">(optional)</span> : <span className="ml-1 text-danger" aria-hidden="true">*</span>}
      </label>
      {children}
      {error && <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm text-danger">{error}</p>}
    </div>
  );
}

function inputClass(invalid: boolean): string {
  return `min-h-12 w-full min-w-0 rounded-xl border bg-background px-3 text-sm text-foreground outline-none placeholder:text-secondary/70 focus:ring-2 ${invalid ? "border-danger focus:border-danger focus:ring-danger/20" : "border-border focus:border-primary focus:ring-primary/20"}`;
}

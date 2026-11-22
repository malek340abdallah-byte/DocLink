"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, CalendarCheck, MapPin } from "lucide-react";
import { formatAppointmentDate, formatAppointmentTime } from "../../lib/appointments";
import { getMockBookingSnapshot, parseMockBookingSnapshot, subscribeToMockBooking } from "../../services/mockBookingService";

export default function BookingConfirmation() {
  const snapshot = useSyncExternalStore(subscribeToMockBooking, getMockBookingSnapshot, () => "__server__");
  const booking = snapshot === "__server__" ? null : parseMockBookingSnapshot(snapshot);

  if (snapshot === "__server__") {
    return <div className="min-h-[50vh] animate-pulse rounded-3xl bg-light-teal" aria-label="Loading confirmation" />;
  }

  if (!booking) {
    return (
      <section className="mx-auto max-w-2xl rounded-3xl border border-border bg-surface p-6 text-center shadow-sm sm:p-10">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-light-teal text-primary-dark"><CalendarCheck size={30} aria-hidden="true" /></div>
        <h1 className="mt-5 text-2xl font-bold text-foreground">No booking confirmation found</h1>
        <p className="mt-2 leading-relaxed text-secondary">This confirmation is available only in the browser session where a mock booking was submitted. You can browse doctors to start again.</p>
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-border px-5 py-3 text-sm font-semibold text-secondary hover:bg-background">Return to homepage</Link>
          <Link href="/doctors" className="inline-flex min-h-12 items-center justify-center rounded-xl bg-primary-dark px-5 py-3 text-sm font-semibold text-white hover:bg-primary-dark/90">Find doctors</Link>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-3xl overflow-hidden rounded-3xl border border-border bg-surface shadow-sm">
      <div className="bg-light-teal px-5 py-8 text-center sm:px-10 sm:py-10">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-success shadow-sm"><CalendarCheck size={32} aria-hidden="true" /></div>
        <p className="mt-5 text-sm font-semibold text-primary-dark">Mock booking prepared</p>
        <h1 className="mt-2 text-2xl leading-tight font-bold text-foreground sm:text-3xl">Your appointment request is ready</h1>
        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-secondary">
          This is a simulated booking for the DocLink prototype. It has not been sent to a clinic and is not a confirmed medical appointment.
        </p>
      </div>

      <div className="p-5 sm:p-8">
        <div className="rounded-2xl border border-border bg-background p-4 sm:p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-secondary">Mock reference</p>
          <p className="mt-1 break-all font-mono text-lg font-bold text-primary-dark">{booking.bookingReference}</p>
        </div>

        <div className="mt-6">
          <h2 className="text-lg font-bold text-foreground">Appointment details</h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            <Detail label="Doctor" value={booking.doctorName} />
            <Detail label="Specialty" value={booking.specialty} />
            <Detail label="Date" value={formatAppointmentDate(booking.appointmentDate)} />
            <Detail label="Time" value={formatAppointmentTime(booking.appointmentTime)} />
          </dl>
          <div className="mt-5 flex items-start gap-2.5 rounded-xl bg-light-teal p-4 text-sm text-secondary">
            <MapPin size={18} className="mt-0.5 shrink-0 text-primary-dark" aria-hidden="true" />
            <div><p className="font-semibold text-foreground">{booking.clinicName}</p><p className="mt-1">{booking.clinicAddress}, {booking.location}</p></div>
          </div>
        </div>

        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-end">
          <Link href="/" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-border px-5 py-3 text-sm font-semibold text-secondary hover:bg-background">Return to homepage</Link>
          <Link href="/doctors" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary-dark px-5 py-3 text-sm font-semibold text-white hover:bg-primary-dark/90">Find doctors<ArrowRight size={17} aria-hidden="true" /></Link>
        </div>
      </div>
    </section>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-xs font-medium uppercase tracking-wide text-secondary">{label}</dt><dd className="mt-1 break-words font-semibold text-foreground">{value}</dd></div>;
}

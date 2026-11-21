"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CalendarDays, Clock3 } from "lucide-react";
import AppointmentSummary from "./AppointmentSummary";
import { formatAppointmentTime, getAppointmentSlots } from "../../lib/appointments";
import type { AppointmentDateOption } from "../../lib/appointments";
import type { Doctor } from "../../types/doctor";

type DoctorProfileBookingProps = {
  doctor: Doctor;
  dates: AppointmentDateOption[];
  returnTo: string;
};

export default function DoctorProfileBooking({ doctor, dates, returnTo }: DoctorProfileBookingProps) {
  const router = useRouter();
  const [selectedDate, setSelectedDate] = useState(dates[0]?.value ?? "");
  const [selectedTime, setSelectedTime] = useState("");
  const slots = selectedDate ? getAppointmentSlots(doctor.id, selectedDate) : [];
  const selectedSlotIsAvailable = slots.some((slot) => slot.time === selectedTime && slot.available);

  function continueToBooking() {
    if (!selectedDate || !selectedSlotIsAvailable) return;
    const query = new URLSearchParams({ date: selectedDate, time: selectedTime, returnTo });
    router.push(`/doctors/${doctor.id}/book?${query.toString()}`);
  }

  return (
    <section id="appointment" className="scroll-mt-24 rounded-3xl border border-border bg-surface p-5 shadow-sm sm:p-7">
      <div>
        <p className="text-sm font-semibold text-primary-dark">Book a visit</p>
        <h2 className="mt-1 text-2xl font-bold text-foreground">Choose a date and time</h2>
        <p className="mt-2 text-sm leading-relaxed text-secondary">
          Available times are shown for the next seven days. Times are local to the clinic.
        </p>
      </div>

      <fieldset className="mt-6">
        <legend className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
          <CalendarDays size={17} className="text-primary-dark" aria-hidden="true" />
          Select a date
        </legend>
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
          {dates.map((date) => {
            const selected = date.value === selectedDate;
            return (
              <button
                key={date.value}
                type="button"
                aria-pressed={selected}
                onClick={() => { setSelectedDate(date.value); setSelectedTime(""); }}
                className={`flex min-h-[4.5rem] flex-col items-center justify-center rounded-xl border px-1 py-2 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${selected ? "border-primary-dark bg-primary-dark text-white" : "border-border bg-white text-foreground hover:border-primary hover:bg-light-teal"}`}
              >
                <span className={`text-xs ${selected ? "text-white/80" : "text-secondary"}`}>{date.weekday}</span>
                <span className="mt-0.5 text-lg font-bold leading-tight">{date.day}</span>
                <span className={`text-xs ${selected ? "text-white/80" : "text-secondary"}`}>{date.month}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="mt-6">
        <legend className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground">
          <Clock3 size={17} className="text-primary-dark" aria-hidden="true" />
          Available times
        </legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {slots.map((slot) => {
            const selected = slot.time === selectedTime;
            return (
              <button
                key={slot.time}
                type="button"
                disabled={!slot.available}
                aria-pressed={selected}
                aria-label={`${formatAppointmentTime(slot.time)}${slot.available ? "" : ", unavailable"}`}
                onClick={() => setSelectedTime(slot.time)}
                className={`min-h-11 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${!slot.available ? "cursor-not-allowed border-border bg-background text-secondary/50 line-through" : selected ? "border-primary-dark bg-primary-dark text-white" : "border-border bg-white text-foreground hover:border-primary hover:bg-light-teal"}`}
              >
                {formatAppointmentTime(slot.time)}
                {!slot.available && <span className="sr-only"> unavailable</span>}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-secondary">Unavailable times are shown for clarity and cannot be selected.</p>
      </fieldset>

      {selectedSlotIsAvailable ? (
        <div className="mt-6 space-y-4">
          <AppointmentSummary doctor={doctor} date={selectedDate} time={selectedTime} />
          <button
            type="button"
            onClick={continueToBooking}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary-dark px-5 py-3 font-semibold text-white transition-colors hover:bg-primary-dark/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Continue to Booking
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </div>
      ) : (
        <p className="mt-5 rounded-xl bg-background px-4 py-3 text-sm text-secondary" aria-live="polite">
          Select an available time to see your appointment summary and continue.
        </p>
      )}
    </section>
  );
}

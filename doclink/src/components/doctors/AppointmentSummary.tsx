import { CalendarDays, Clock3, MapPin } from "lucide-react";
import { formatAppointmentDate, formatAppointmentTime } from "../../lib/appointments";
import type { Doctor } from "../../types/doctor";

type AppointmentSummaryProps = {
  doctor: Doctor;
  date: string;
  time: string;
};

export default function AppointmentSummary({ doctor, date, time }: AppointmentSummaryProps) {
  return (
    <section className="rounded-2xl border border-border bg-light-teal p-4 sm:p-5" aria-label="Selected appointment summary">
      <h3 className="font-semibold text-foreground">Your appointment</h3>
      <dl className="mt-3 space-y-3 text-sm text-secondary">
        <div className="flex items-start gap-2.5">
          <CalendarDays size={17} className="mt-0.5 shrink-0 text-primary-dark" aria-hidden="true" />
          <div><dt className="sr-only">Date</dt><dd>{formatAppointmentDate(date)}</dd></div>
        </div>
        <div className="flex items-start gap-2.5">
          <Clock3 size={17} className="mt-0.5 shrink-0 text-primary-dark" aria-hidden="true" />
          <div><dt className="sr-only">Time</dt><dd>{formatAppointmentTime(time)}</dd></div>
        </div>
        <div className="flex items-start gap-2.5">
          <MapPin size={17} className="mt-0.5 shrink-0 text-primary-dark" aria-hidden="true" />
          <div><dt className="sr-only">Clinic</dt><dd className="font-medium text-foreground">{doctor.clinicName}</dd><dd>{doctor.clinicAddress}, {doctor.location}</dd></div>
        </div>
      </dl>
    </section>
  );
}

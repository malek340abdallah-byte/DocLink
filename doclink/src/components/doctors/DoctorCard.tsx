import { ArrowRight, CalendarDays, MapPin, Stethoscope } from "lucide-react";
import Link from "next/link";
import { getSpecialtyName } from "../../lib/doctors";
import type { Doctor } from "../../types/doctor";

type DoctorCardProps = {
  doctor: Doctor;
  returnTo: string;
};

export default function DoctorCard({ doctor, returnTo }: DoctorCardProps) {
  const profileHref = `/doctors/${doctor.id}?${new URLSearchParams({ returnTo }).toString()}`;
  const initials = doctor.fullName
    .replace("Dr. ", "")
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("");

  return (
    <article className="flex min-w-0 flex-col rounded-2xl border border-border bg-surface p-5 shadow-sm transition-shadow hover:shadow-md sm:p-6">
      <div className="flex min-w-0 items-start gap-4">
        <div
          aria-label={`Illustrated placeholder for ${doctor.fullName}`}
          role="img"
          className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-light-teal text-xl font-semibold text-primary-dark ring-1 ring-primary/10 sm:h-[4.5rem] sm:w-[4.5rem]"
        >
          {initials}
        </div>
        <div className="min-w-0 flex-1 pt-1">
          <h2 className="break-words text-lg font-bold leading-snug text-foreground sm:text-xl">
            {doctor.fullName}
          </h2>
          <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-primary-dark">
            <Stethoscope size={16} aria-hidden="true" />
            {getSpecialtyName(doctor.specialtyId)}
          </p>
        </div>
      </div>

      <dl className="mt-5 space-y-3 border-t border-border pt-4 text-sm text-secondary">
        <div className="flex min-w-0 items-start gap-2.5">
          <Stethoscope size={17} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
          <div className="min-w-0">
            <dt className="sr-only">Clinic</dt>
            <dd className="break-words font-medium text-foreground">{doctor.clinicName}</dd>
          </div>
        </div>
        <div className="flex items-start gap-2.5">
          <MapPin size={17} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
          <div>
            <dt className="sr-only">Location</dt>
            <dd>{doctor.location}</dd>
          </div>
        </div>
        <div className="flex items-start gap-2.5">
          <CalendarDays size={17} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
          <div>
            <dt className="sr-only">Experience</dt>
            <dd>{doctor.yearsExperience} years of experience</dd>
          </div>
        </div>
      </dl>

      <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Link
          href={profileHref}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border px-3 py-2.5 text-sm font-semibold text-secondary transition-colors hover:border-primary hover:bg-light-teal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          View Profile
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
        <Link
          href={`${profileHref}#appointment`}
          className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary-dark px-3 py-2.5 text-center text-sm font-semibold text-white transition-colors hover:bg-primary-dark/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Book Appointment
        </Link>
      </div>
    </article>
  );
}

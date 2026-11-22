import { SearchX } from "lucide-react";
import Link from "next/link";
import DoctorCard from "./DoctorCard";
import type { Doctor, DoctorFilters } from "../../types/doctor";

type DoctorResultsProps = {
  doctors: Doctor[];
  filters: DoctorFilters;
  returnTo: string;
};

export default function DoctorResults({ doctors, filters, returnTo }: DoctorResultsProps) {
  if (doctors.length === 0) {
    return (
      <div className="flex min-h-80 flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface px-5 py-12 text-center sm:px-8">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-light-teal text-primary-dark">
          <SearchX size={28} aria-hidden="true" />
        </div>
        <h2 className="mt-5 text-xl font-bold text-foreground">No doctors found</h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-secondary">
          Try another name or location, or clear your filters to see all available sample profiles.
        </p>
        <Link
          href="/doctors"
          className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl bg-primary-dark px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-dark/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Reset filters
        </Link>
        <span className="sr-only">
          Current filters: {filters.query}, {filters.specialty}, {filters.location}
        </span>
      </div>
    );
  }

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:gap-5">
      {doctors.map((doctor) => (
        <DoctorCard key={doctor.id} doctor={doctor} returnTo={returnTo} />
      ))}
    </div>
  );
}

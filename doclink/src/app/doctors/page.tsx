import { Suspense } from "react";
import Navbar from "../../components/Navbar";
import Footer from "../../components/Footer";
import DoctorFilters from "../../components/doctors/DoctorFilters";
import DoctorResults from "../../components/doctors/DoctorResults";
import { getDoctors } from "../../lib/doctors";
import type { DoctorFilters as DoctorFilterValues } from "../../types/doctor";

function getFirstValue(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

export default function DoctorsPage({
  searchParams,
}: PageProps<"/doctors">) {
  return (
    <>
      <Navbar />
      <main className="flex-1">
        <section className="bg-light-teal px-4 py-10 sm:px-6 sm:py-14 lg:px-8 lg:py-16">
          <div className="mx-auto max-w-7xl">
            <p className="text-sm font-semibold tracking-wide text-primary-dark">
              DocLink Doctor Directory
            </p>
            <h1 className="mt-3 max-w-3xl text-3xl leading-tight font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
              Find care that feels right.
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-secondary sm:text-lg">
              Explore trusted local specialists and find a healthcare professional for your needs.
            </p>
            <p className="mt-3 text-xs text-secondary/80">
              Sample directory for the DocLink patient experience preview.
            </p>
          </div>
        </section>

        <section className="px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <Suspense fallback={<DirectoryLoading />}>
              <DoctorDirectory searchParams={searchParams} />
            </Suspense>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

async function DoctorDirectory({
  searchParams,
}: {
  searchParams: PageProps<"/doctors">["searchParams"];
}) {
  const params = await searchParams;
  const filters: DoctorFilterValues = {
    query: getFirstValue(params.query),
    specialty: getFirstValue(params.specialty),
    location: getFirstValue(params.location),
  };
  const results = await getDoctors(filters);
  const returnParams = new URLSearchParams();
  if (filters.query) returnParams.set("query", filters.query);
  if (filters.specialty) returnParams.set("specialty", filters.specialty);
  if (filters.location) returnParams.set("location", filters.location);
  const returnTo = returnParams.size ? `/doctors?${returnParams.toString()}` : "/doctors";

  return (
    <div className="grid min-w-0 gap-7 md:grid-cols-[15rem_minmax(0,1fr)] lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8">
      <aside aria-label="Doctor search filters" className="min-w-0">
        <DoctorFilters filters={filters} />
      </aside>

      <section aria-labelledby="doctor-results-heading" className="min-w-0">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <div>
            <h2 id="doctor-results-heading" className="text-xl font-bold text-foreground sm:text-2xl">
              Available doctors
            </h2>
            <p className="mt-1 text-sm text-secondary" aria-live="polite">
              {results.length} {results.length === 1 ? "doctor" : "doctors"} found
            </p>
          </div>
        </div>
        <DoctorResults doctors={results} filters={filters} returnTo={returnTo} />
      </section>
    </div>
  );
}

function DirectoryLoading() {
  return (
    <div className="grid min-w-0 gap-7 md:grid-cols-[15rem_minmax(0,1fr)] lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8" aria-label="Loading doctors">
      <div className="h-64 animate-pulse rounded-2xl border border-border bg-surface" />
      <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="h-72 animate-pulse rounded-2xl border border-border bg-surface" />
        ))}
      </div>
    </div>
  );
}

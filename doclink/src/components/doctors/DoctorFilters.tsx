import Link from "next/link";
import { Filter, RotateCcw, Search } from "lucide-react";
import { specialties } from "../../data/specialties";
import type { DoctorFilters as DoctorFilterValues } from "../../types/doctor";

type DoctorFiltersProps = {
  filters: DoctorFilterValues;
};

export default function DoctorFilters({ filters }: DoctorFiltersProps) {
  return (
    <div className="space-y-4">
      <form action="/doctors" method="GET" role="search">
        <label htmlFor="query" className="mb-2 block text-sm font-semibold text-foreground">
          Search by doctor name
        </label>
        <div className="flex min-h-12 items-center gap-2 rounded-xl border border-border bg-surface px-3 shadow-sm focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
          <Search size={18} className="shrink-0 text-secondary" aria-hidden="true" />
          <input
            id="query"
            name="query"
            type="search"
            defaultValue={filters.query}
            placeholder="e.g. Layla Haddad"
            className="h-11 min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-secondary/70"
          />
        </div>
        <input type="hidden" name="specialty" value={filters.specialty} />
        <input type="hidden" name="location" value={filters.location} />
        <button
          type="submit"
          className="mt-3 min-h-11 w-full rounded-xl bg-primary-dark px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-dark/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Search doctors
        </button>
      </form>

      <details
        open
        className="rounded-2xl border border-border bg-surface p-4 shadow-sm md:sticky md:top-24 md:p-5"
      >
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-semibold text-foreground marker:hidden md:pointer-events-none md:min-h-0 md:cursor-default [&::-webkit-details-marker]:hidden">
          <span className="inline-flex items-center gap-2">
            <Filter size={18} className="text-primary-dark" aria-hidden="true" />
            Refine your search
          </span>
          <span className="text-xs font-medium text-secondary md:hidden">Show / hide</span>
        </summary>

        <div className="pt-4 md:pt-5">
          <form action="/doctors" method="GET" className="space-y-4">
            <input type="hidden" name="query" value={filters.query} />
            <div>
              <label htmlFor="specialty" className="mb-2 block text-sm font-semibold text-foreground">
                Medical specialty
              </label>
              <select
                id="specialty"
                name="specialty"
                defaultValue={filters.specialty}
                className="h-12 w-full min-w-0 rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              >
                <option value="">All specialties</option>
                {specialties.map((specialty) => (
                  <option key={specialty.id} value={specialty.id}>
                    {specialty.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="location" className="mb-2 block text-sm font-semibold text-foreground">
                City or area
              </label>
              <input
                id="location"
                name="location"
                type="search"
                defaultValue={filters.location}
                placeholder="e.g. Beirut"
                className="h-12 w-full min-w-0 rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none placeholder:text-secondary/70 focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>

            <button
              type="submit"
              className="min-h-11 w-full rounded-xl border border-primary px-4 py-2.5 text-sm font-semibold text-primary-dark transition-colors hover:bg-light-teal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Apply filters
            </button>
          </form>
        </div>
      </details>

      <Link
        href="/doctors"
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-primary-dark transition-colors hover:bg-light-teal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <RotateCcw size={16} aria-hidden="true" />
        Clear all filters
      </Link>
    </div>
  );
}

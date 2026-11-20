
import { specialties } from "../data/specialties";

export default function SearchBar() {
  return (
    <section className="bg-background px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">

        {/* Section heading */}
        <div className="mb-8 text-center">
          <h2 className="text-2xl font-bold text-foreground sm:text-3xl">
            Find your healthcare specialist
          </h2>

          <p className="mt-3 text-secondary">
            Search for the right doctor based on your needs.
          </p>
        </div>

        {/* Search form */}
        <form
          action="/doctors"
          method="GET"
          className="grid gap-4 rounded-2xl border border-border bg-surface p-4 shadow-sm sm:p-6 md:grid-cols-2 lg:grid-cols-4 lg:items-end"
        >
          {/* Doctor name */}
          <div>
            <label
              htmlFor="query"
              className="mb-2 block text-sm font-medium text-foreground"
            >
              Doctor&apos;s name
            </label>

            <input
              id="query"
              name="query"
              type="search"
              placeholder="Search by name"
              className="h-12 w-full rounded-lg border border-border bg-background px-4 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>

          {/* Specialty */}
          <div>
            <label
              htmlFor="specialty"
              className="mb-2 block text-sm font-medium text-foreground"
            >
              Specialty
            </label>

            <select
              id="specialty"
              name="specialty"
              className="h-12 w-full rounded-lg border border-border bg-background px-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            >
              <option value="">All specialties</option>

              {specialties.map((specialty) => (
                <option key={specialty.id} value={specialty.id}>
                  {specialty.name}
                </option>
              ))}
            </select>
          </div>

          {/* Location */}
          <div>
            <label
              htmlFor="location"
              className="mb-2 block text-sm font-medium text-foreground"
            >
              Location
            </label>

            <input
              id="location"
              name="location"
              type="text"
              placeholder="Enter your city"
              className="h-12 w-full rounded-lg border border-border bg-background px-4 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>

          {/* Search button */}
          <button
            type="submit"
            className="h-12 w-full cursor-pointer rounded-lg bg-primary-dark px-6 font-semibold text-white transition-colors hover:bg-primary-dark/90"
          >
            Search Doctors
          </button>
        </form>

      </div>
    </section>
  );
}

export default function Loading() {
  return (
    <main className="min-h-[60vh] px-4 py-10 sm:px-6 lg:px-8" aria-label="Loading doctor directory">
      <div className="mx-auto max-w-7xl">
        <div className="h-10 w-2/3 max-w-md animate-pulse rounded-lg bg-light-teal" />
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="h-72 animate-pulse rounded-2xl border border-border bg-surface" />
          ))}
        </div>
      </div>
    </main>
  );
}

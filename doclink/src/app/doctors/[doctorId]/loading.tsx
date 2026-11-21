export default function Loading() {
  return (
    <main className="min-h-[60vh] animate-pulse bg-light-teal px-4 py-12 sm:px-6 lg:px-8" aria-label="Loading doctor profile">
      <div className="mx-auto max-w-7xl">
        <div className="h-40 rounded-3xl bg-white" />
        <div className="mt-7 grid gap-6 lg:grid-cols-2">
          <div className="h-80 rounded-3xl bg-white" />
          <div className="h-96 rounded-3xl bg-white" />
        </div>
      </div>
    </main>
  );
}

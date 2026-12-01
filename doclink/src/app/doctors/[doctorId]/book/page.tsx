import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { AlertTriangle, ArrowLeft, CalendarClock } from "lucide-react";
import Link from "next/link";
import Navbar from "../../../../components/Navbar";
import Footer from "../../../../components/Footer";
import BookingForm from "../../../../components/doctors/BookingForm";
import { doctors } from "../../../../data/doctors";
import { formatAppointmentDate, formatAppointmentTime, isValidAppointmentSelection } from "../../../../lib/appointments";
import { getSafeDoctorReturnTo } from "../../../../lib/navigation";

export default function DoctorBookingPage(props: PageProps<"/doctors/[doctorId]/book">) {
  return (
    <>
      <Navbar />
      <main className="flex-1">
        <Suspense fallback={<BookingLoading />}>
          <BookingContent params={props.params} searchParams={props.searchParams} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}

async function BookingContent({
  params,
  searchParams,
}: Pick<PageProps<"/doctors/[doctorId]/book">, "params" | "searchParams">) {
  const [{ doctorId }, query] = await Promise.all([params, searchParams]);
  await connection();
  const doctor = doctors.find((item) => item.id === doctorId);
  if (!doctor) notFound();

  const date = firstValue(query.date);
  const time = firstValue(query.time);
  const returnTo = getSafeDoctorReturnTo(query.returnTo);
  const profileHref = `/doctors/${doctor.id}?${new URLSearchParams({ returnTo }).toString()}#appointment`;
  const selectionIsValid = isValidAppointmentSelection(doctor.id, date, time);

  return (
    <>
      <section className="bg-light-teal px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <Link href={profileHref} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-primary-dark hover:bg-white/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            <ArrowLeft size={17} aria-hidden="true" />Back to appointment selection
          </Link>
          <p className="mt-4 text-sm font-semibold text-primary-dark">DocLink appointment request</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Review and confirm</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-secondary sm:text-base">Review the selected time. Booking is enabled only when the clinic provides verified details and live availability.</p>
          <p className="mt-3 text-xs font-medium text-secondary">Sample profiles and generated times in this preview cannot create real appointments.</p>
        </div>
      </section>

      <section className="px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="mx-auto max-w-7xl">
          {selectionIsValid ? (
            <BookingForm doctor={doctor} date={date} time={time} returnTo={returnTo} />
          ) : (
            <InvalidSelection doctorName={doctor.fullName} doctorId={doctor.id} returnTo={returnTo} date={date} time={time} />
          )}
        </div>
      </section>
    </>
  );
}

function InvalidSelection({
  doctorName,
  doctorId,
  returnTo,
  date,
  time,
}: {
  doctorName: string;
  doctorId: string;
  returnTo: string;
  date: string;
  time: string;
}) {
  const hasCompleteSelection = Boolean(date && time);
  return (
    <section className="mx-auto max-w-2xl rounded-3xl border border-warning/40 bg-surface p-6 text-center shadow-sm sm:p-9">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-warning/10 text-foreground"><AlertTriangle size={27} aria-hidden="true" /></div>
      <h2 className="mt-5 text-2xl font-bold text-foreground">{hasCompleteSelection ? "This appointment time is unavailable" : "Choose an appointment first"}</h2>
      <p className="mt-2 leading-relaxed text-secondary">
        {hasCompleteSelection
          ? `The selected time${date ? ` on ${formatAppointmentDate(date)}` : ""}${time ? ` at ${formatAppointmentTime(time)}` : ""} is missing or no longer available for ${doctorName}.`
          : `Select both an available date and time with ${doctorName} before continuing.`}
      </p>
      <Link href={`/doctors/${doctorId}?${new URLSearchParams({ returnTo }).toString()}#appointment`} className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary-dark px-5 py-3 font-semibold text-white hover:bg-primary-dark/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
        <CalendarClock size={18} aria-hidden="true" />Choose another time
      </Link>
    </section>
  );
}

function firstValue(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function BookingLoading() {
  return <div className="min-h-[70vh] animate-pulse bg-light-teal" aria-label="Loading booking form" />;
}

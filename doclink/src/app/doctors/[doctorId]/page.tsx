import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, Languages, MapPin, GraduationCap, Stethoscope } from "lucide-react";
import Link from "next/link";
import Navbar from "../../../components/Navbar";
import Footer from "../../../components/Footer";
import DoctorProfileBooking from "../../../components/doctors/DoctorProfileBooking";
import { doctors } from "../../../data/doctors";
import { getSpecialtyName } from "../../../lib/doctors";
import { getUpcomingAppointmentDates } from "../../../lib/appointments";
import { getSafeDoctorReturnTo } from "../../../lib/navigation";

export default function DoctorProfilePage(props: PageProps<"/doctors/[doctorId]">) {
  return (
    <>
      <Navbar />
      <main className="flex-1">
        <Suspense fallback={<ProfileLoading />}>
          <DoctorProfileContent params={props.params} searchParams={props.searchParams} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}

async function DoctorProfileContent({
  params,
  searchParams,
}: Pick<PageProps<"/doctors/[doctorId]">, "params" | "searchParams">) {
  const [{ doctorId }, query] = await Promise.all([params, searchParams]);
  await connection();
  const doctor = doctors.find((item) => item.id === doctorId);
  if (!doctor) notFound();

  const returnTo = getSafeDoctorReturnTo(query.returnTo);
  const specialty = getSpecialtyName(doctor.specialtyId);
  const initials = doctor.fullName.replace("Dr. ", "").split(" ").map((part) => part[0]).slice(0, 2).join("");

  return (
    <>
      <section className="bg-light-teal px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <Link href={returnTo} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-primary-dark hover:bg-white/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
            <ArrowLeft size={17} aria-hidden="true" />
            Back to doctors
          </Link>
          <div className="mt-5 flex flex-col gap-5 rounded-3xl border border-white/80 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:p-8">
            <div role="img" aria-label={`Illustrated placeholder for ${doctor.fullName}`} className="flex h-24 w-24 shrink-0 items-center justify-center rounded-3xl bg-light-teal text-3xl font-bold text-primary-dark ring-1 ring-primary/10 sm:h-28 sm:w-28">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-primary-dark">{specialty}</p>
              <h1 className="mt-1 break-words text-3xl font-bold tracking-tight text-foreground sm:text-4xl">{doctor.fullName}</h1>
              <p className="mt-3 flex items-start gap-2 text-sm text-secondary">
                <MapPin size={17} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
                <span>{doctor.clinicName} · {doctor.location}</span>
              </p>
              <p className="mt-2 text-sm text-secondary">{doctor.yearsExperience} years of experience</p>
            </div>
            <Link href="#appointment" className="inline-flex min-h-12 items-center justify-center rounded-xl bg-primary-dark px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-dark/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:self-center">
              Choose an appointment
            </Link>
          </div>
          <p className="mt-4 text-xs text-secondary/80">Fictional sample profile for the DocLink patient experience preview.</p>
        </div>
      </section>

      <section className="px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="mx-auto grid max-w-7xl min-w-0 gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(22rem,0.85fr)] lg:gap-8">
          <div className="space-y-5">
            <section className="rounded-3xl border border-border bg-surface p-5 shadow-sm sm:p-7">
              <h2 className="text-xl font-bold text-foreground">About {doctor.fullName}</h2>
              <p className="mt-3 leading-relaxed text-secondary">{doctor.biography}</p>
              <div className="mt-6 grid gap-6 sm:grid-cols-2">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground"><GraduationCap size={18} className="text-primary-dark" aria-hidden="true" />Qualifications</h3>
                  <ul className="mt-3 space-y-2 text-sm leading-relaxed text-secondary">
                    {doctor.qualifications.map((qualification) => <li key={qualification}>{qualification}</li>)}
                  </ul>
                </div>
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground"><Languages size={18} className="text-primary-dark" aria-hidden="true" />Languages</h3>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {doctor.languages.map((language) => <li key={language} className="rounded-full bg-light-teal px-3 py-1.5 text-sm font-medium text-primary-dark">{language}</li>)}
                  </ul>
                  <h3 className="mt-6 flex items-center gap-2 text-sm font-semibold text-foreground"><Stethoscope size={18} className="text-primary-dark" aria-hidden="true" />Specialty</h3>
                  <p className="mt-2 text-sm text-secondary">{specialty}</p>
                </div>
              </div>
            </section>

            <section className="rounded-3xl border border-border bg-surface p-5 shadow-sm sm:p-7">
              <h2 className="text-xl font-bold text-foreground">Clinic details</h2>
              <p className="mt-3 font-semibold text-foreground">{doctor.clinicName}</p>
              <p className="mt-1 text-sm text-secondary">{doctor.clinicAddress}</p>
              <p className="mt-1 text-sm text-secondary">{doctor.location}</p>
              <p className="mt-4 text-sm text-secondary">Appointment times are local to the clinic.</p>
            </section>
          </div>

          <DoctorProfileBooking doctor={doctor} dates={getUpcomingAppointmentDates(7)} returnTo={returnTo} />
        </div>
      </section>
    </>
  );
}

function ProfileLoading() {
  return <div className="min-h-[60vh] animate-pulse bg-light-teal" aria-label="Loading doctor profile" />;
}

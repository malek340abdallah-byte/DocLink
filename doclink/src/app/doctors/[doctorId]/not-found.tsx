import Link from "next/link";
import { Search } from "lucide-react";
import Navbar from "../../../components/Navbar";
import Footer from "../../../components/Footer";

export default function DoctorNotFound() {
  return (
    <>
      <Navbar />
      <main className="flex flex-1 items-center px-4 py-16 sm:px-6 lg:px-8">
        <section className="mx-auto w-full max-w-xl rounded-3xl border border-border bg-surface p-7 text-center shadow-sm sm:p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-light-teal text-primary-dark"><Search size={26} aria-hidden="true" /></div>
          <h1 className="mt-5 text-2xl font-bold text-foreground">Doctor not found</h1>
          <p className="mt-2 text-sm leading-relaxed text-secondary">This profile may have moved or the address may be incorrect. Browse the directory to find another doctor.</p>
          <Link href="/doctors" className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl bg-primary-dark px-5 py-3 text-sm font-semibold text-white hover:bg-primary-dark/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Find doctors</Link>
        </section>
      </main>
      <Footer />
    </>
  );
}

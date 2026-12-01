"use client";

import Link from "next/link";
import { AlertCircle } from "lucide-react";

export default function BookingConfirmation() {
  return (
    <section className="mx-auto max-w-2xl rounded-3xl border border-border bg-surface p-6 text-center shadow-sm sm:p-10">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-warning/10 text-foreground"><AlertCircle size={27} aria-hidden="true" /></div>
      <h1 className="mt-5 text-2xl font-bold text-foreground">No appointment confirmation to show</h1>
      <p className="mt-2 leading-relaxed text-secondary">A confirmed booking is shown only after the appointment service returns its confirmation. Return to the doctor list to start a booking.</p>
      <Link href="/doctors" className="mt-6 inline-flex min-h-12 items-center justify-center rounded-xl bg-primary-dark px-5 py-3 text-sm font-semibold text-white hover:bg-primary-dark/90">Find doctors</Link>
    </section>
  );
}

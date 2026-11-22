
import Link from "next/link";
import {
  HeartPulse,
  Hand,
  Smile,
  Brain,
  Baby,
  Stethoscope,
  ArrowRight,
} from "lucide-react";

import { specialties } from "../data/specialties";

const specialtyIcons = {
  cardiology: HeartPulse,
  dermatology: Hand,
  dentistry: Smile,
  neurology: Brain,
  pediatrics: Baby,
  "general-medicine": Stethoscope,
};

export default function Specialties() {
  return (
    <section className="bg-background px-4 py-12 sm:px-6 md:py-16 lg:px-8">
      <div className="mx-auto max-w-7xl">

        {/* Section heading */}
        <div className="mb-10 text-center">
          <h2 className="text-2xl font-bold text-foreground sm:text-3xl">
            Explore Medical Specialties
          </h2>

          <p className="mt-3 text-secondary">
            Find the right specialist for your healthcare needs.
          </p>
        </div>

        {/* Specialty cards */}
        <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-6">
          {specialties.map((specialty) => {
            const Icon = specialtyIcons[specialty.id];

            return (
              <Link
                key={specialty.id}
                href={`/doctors?specialty=${specialty.id}`}
                className="group flex flex-col items-center rounded-2xl border border-border bg-surface p-4 text-center transition-all hover:-translate-y-1 hover:border-primary hover:shadow-md focus-visible:ring-2 focus-visible:ring-primary sm:p-6"
              >
                <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-light-teal text-primary-dark transition-colors group-hover:bg-primary-dark group-hover:text-white">
                  <Icon size={28} strokeWidth={1.8} aria-hidden="true" />
                </div>

                <h3 className="mt-4 text-sm font-semibold text-foreground sm:text-base">
                  {specialty.name}
                </h3>

                <p className="mt-2 text-xs text-secondary sm:text-sm">
                  {specialty.description}
                </p>
              </Link>
            );
          })}
        </div>

        {/* View all button */}
        <div className="mt-8 text-center">
          <Link
            href="/doctors"
            className="inline-flex min-h-11 items-center gap-2 font-semibold text-primary-dark hover:underline"
          >
            View all specialties
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>

      </div>
    </section>
  );
}

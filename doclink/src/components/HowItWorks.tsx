
import { Search, CalendarDays, CalendarCheck } from "lucide-react";

const steps = [
  {
    number: "01",
    icon: Search,
    title: "Find a Doctor",
    description:
      "Explore doctors and medical specialties to find the right healthcare professional.",
  },
  {
    number: "02",
    icon: CalendarDays,
    title: "Choose a Time",
    description:
      "Check available appointment slots and select a time that suits your schedule.",
  },
  {
    number: "03",
    icon: CalendarCheck,
    title: "Book Your Visit",
    description:
      "Complete your booking and receive your appointment confirmation.",
  },
];

export default function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-20 bg-light-teal px-4 py-14 sm:px-6 md:py-20 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">

        <div className="mb-12 text-center">
          <h2 className="text-2xl font-bold text-foreground sm:text-3xl">
            Healthcare made simple
          </h2>

          <p className="mt-3 text-secondary">
            Book your appointment in three easy steps.
          </p>
        </div>

        <div className="grid gap-10 md:grid-cols-3">
          {steps.map((step) => {
            const Icon = step.icon;

            return (
              <div
                key={step.number}
                className="flex flex-col items-center text-center"
              >
                <div className="relative flex h-20 w-20 items-center justify-center rounded-2xl bg-white text-primary-dark shadow-sm">
                  <Icon size={34} strokeWidth={1.8} aria-hidden="true" />

                  <span className="absolute -top-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full bg-primary-dark text-xs font-bold text-white">
                    {step.number}
                  </span>
                </div>

                <h3 className="mt-6 text-xl font-semibold text-foreground">
                  {step.title}
                </h3>

                <p className="mt-3 max-w-xs leading-relaxed text-secondary">
                  {step.description}
                </p>
              </div>
            );
          })}
        </div>

      </div>
    </section>
  );
}


import Link from "next/link";
import Image from "next/image";
export default function HeroSection() {
  return (
    <section className="bg-light-teal">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 md:py-20 lg:grid-cols-2 lg:px-8">

        {/* Text content */}
        <div className="text-center lg:text-left">

          <span className="inline-block rounded-full bg-white px-4 py-2 text-sm font-medium text-primary-dark">
            Your trusted healthcare partner
          </span>

          <h1 className="mt-6 text-4xl leading-tight font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
            Find the right doctor.
            <span className="block text-primary-dark">
              Book with confidence.
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-secondary sm:text-lg lg:mx-0">
            Connect with healthcare professionals, explore medical
            specialties, and book your appointments easily — all
            in one place.
          </p>

          <div className="mt-8 flex flex-col justify-center gap-4 sm:flex-row lg:justify-start">
            <Link
              href="/doctors"
              className="rounded-xl bg-primary-dark px-8 py-4 text-center font-semibold text-white transition-colors hover:bg-primary-dark/90"
            >
              Find a Doctor
            </Link>

            <Link
              href="#how-it-works"
              className="rounded-xl border border-primary-dark px-8 py-4 text-center font-semibold text-primary-dark transition-colors hover:bg-white"
            >
              How It Works
            </Link>
          </div>

        </div>

        {/* Hero doctor image */}
<div className="relative aspect-[4/3] w-full overflow-hidden rounded-3xl">
  <Image
    src="/images/hero-doctor.png"
    alt="Welcoming female healthcare professional"
    fill
    sizes="(max-width: 1023px) 100vw, 50vw"
    className="object-cover object-top"
    priority
  />
</div>

      </div>
    </section>
  );
}

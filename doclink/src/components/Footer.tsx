
import Link from "next/link";
import { HeartPulse } from "lucide-react";

const footerSections = [
  {
    title: "Quick Links",
    links: [
      { label: "Home", href: "/" },
      { label: "Find Doctors", href: "/doctors" },
      { label: "How It Works", href: "/#how-it-works" },
    ],
  },
  {
    title: "For Patients",
    links: [
      { label: "Browse Doctors", href: "/doctors" },
      { label: "Create an Account", href: "/register" },
      { label: "Login", href: "/login" },
    ],
  },
  {
    title: "Support",
    links: [
      { label: "About Us", href: "/about" },
      { label: "Contact Us", href: "/contact" },
      { label: "Privacy Policy", href: "/privacy" },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="bg-foreground text-white">
      <div className="mx-auto max-w-7xl px-4 pt-12 sm:px-6 lg:px-8">

        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">

          {/* Brand information */}
          <div className="col-span-2 md:col-span-1">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-2xl font-bold"
            >
              <HeartPulse
                size={30}
                className="text-primary-light"
                aria-hidden="true"
              />
              DocLink
            </Link>

            <p className="mt-4 max-w-xs text-sm leading-relaxed text-slate-300">
              Connecting patients with healthcare professionals,
              simply and conveniently.
            </p>
          </div>

          {/* Footer navigation */}
          {footerSections.map((section) => (
            <div key={section.title}>
              <h3 className="mb-4 font-semibold">
                {section.title}
              </h3>

              <ul className="space-y-1">
                {section.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      className="inline-flex min-h-11 items-center text-sm text-slate-300 transition-colors hover:text-primary-light"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

        </div>

        {/* Copyright */}
        <div className="mt-10 border-t border-white/10 py-6 text-center">
          <p className="text-sm text-slate-300">
            &copy; 2026 DocLink.
            All rights reserved.
          </p>
        </div>

      </div>
    </footer>
  );
}

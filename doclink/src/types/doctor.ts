import type { BookingContext } from "./appointment";

export type Doctor = {
  id: string;
  bookingContext?: BookingContext;
  fullName: string;
  specialtyId: string;
  clinicName: string;
  clinicAddress: string;
  location: string;
  yearsExperience: number;
  biography: string;
  qualifications: string[];
  languages: string[];
};

export type DoctorFilters = {
  query: string;
  specialty: string;
  location: string;
};

import { specialties } from "../data/specialties";
import { doctors } from "../data/doctors";
import type { Doctor, DoctorFilters } from "../types/doctor";

const specialtyNames = new Map<string, string>(
  specialties.map((specialty) => [specialty.id, specialty.name]),
);

/** Data access boundary for the doctor directory; replace the source here when an API is ready. */
export async function getDoctors(filters: DoctorFilters): Promise<Doctor[]> {
  const query = filters.query.trim().toLocaleLowerCase();
  const location = filters.location.trim().toLocaleLowerCase();

  return doctors.filter((doctor) => {
    const matchesName =
      !query || doctor.fullName.toLocaleLowerCase().includes(query);
    const matchesSpecialty =
      !filters.specialty || doctor.specialtyId === filters.specialty;
    const matchesLocation =
      !location || doctor.location.toLocaleLowerCase().includes(location);

    return matchesName && matchesSpecialty && matchesLocation;
  });
}

export function getSpecialtyName(specialtyId: string): string {
  return specialtyNames.get(specialtyId) ?? "Medical professional";
}

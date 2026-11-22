export function getSafeDoctorReturnTo(value: string | string[] | undefined): string {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (!candidate || candidate === "/doctors") return "/doctors";
  if (candidate.startsWith("/doctors?") || candidate.startsWith("/doctors#")) return candidate;
  return "/doctors";
}

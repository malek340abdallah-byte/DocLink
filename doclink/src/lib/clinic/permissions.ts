
import "server-only";
import { prisma } from "@/lib/prisma";

export type ClinicPermission =
  | "MANAGE_STAFF"
  | "MANAGE_DOCTORS"
  | "MANAGE_SCHEDULE"
  | "MANAGE_APPOINTMENTS";

type ClinicRole = "OWNER" | "ADMIN" | "RECEPTIONIST";

const ROLE_PERMISSIONS: Record<
  ClinicRole,
  readonly ClinicPermission[]
> = {
  OWNER: [
    "MANAGE_STAFF",
    "MANAGE_DOCTORS",
    "MANAGE_SCHEDULE",
    "MANAGE_APPOINTMENTS",
  ],

  ADMIN: [
    "MANAGE_DOCTORS",
    "MANAGE_SCHEDULE",
    "MANAGE_APPOINTMENTS",
  ],

  RECEPTIONIST: [
    "MANAGE_APPOINTMENTS",
  ],
};

export class ClinicPermissionError extends Error {
  constructor() {
    super("Insufficient clinic permissions");
    this.name = "ClinicPermissionError";
  }
}

function isClinicRole(value: string): value is ClinicRole {
  return (
    value === "OWNER" ||
    value === "ADMIN" ||
    value === "RECEPTIONIST"
  );
}

export async function assertClinicPermission(
  authUserId: string,
  clinicId: string,
  permission: ClinicPermission
) {
  const membership = await prisma.clinicMembership.findUnique({
    where: {
      clinicId_authUserId: {
        clinicId,
        authUserId,
      },
    },
    select: {
      id: true,
      role: true,
      status: true,
      acceptedAt: true,
    },
  });

  if (
    !membership ||
    membership.status !== "ACTIVE" ||
    !membership.acceptedAt ||
    !isClinicRole(membership.role) ||
    !ROLE_PERMISSIONS[membership.role].includes(permission)
  ) {
    throw new ClinicPermissionError();
  }

  return {
    membershipId: membership.id,
    role: membership.role,
  };
}

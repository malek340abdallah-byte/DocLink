import "server-only";

import type { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  acceptedAssignmentWhere,
  directoryId,
  directoryPage,
  directoryQuery,
  escapeSearchTerm,
  publicClinicSelect,
  publicClinicWhere,
  publicDoctorSelect,
} from "./query";

export const doctorDirectoryQuery = directoryQuery.extend({
  clinicId: directoryId.optional(),
});

const publicAssignmentWhere = {
  ...acceptedAssignmentWhere,
  clinic: publicClinicWhere,
} satisfies Prisma.DoctorClinicAssignmentWhereInput;

const doctorWithClinicsSelect = {
  ...publicDoctorSelect,
  clinics: {
    where: publicAssignmentWhere,
    orderBy: [{ clinic: { name: "asc" } }, { clinicId: "asc" }],
    select: { clinic: { select: publicClinicSelect } },
  },
} satisfies Prisma.DoctorSelect;

type DoctorWithClinics = Prisma.DoctorGetPayload<{ select: typeof doctorWithClinicsSelect }>;

function mapDoctor({ clinics, ...doctor }: DoctorWithClinics) {
  return { ...doctor, clinics: clinics.map(({ clinic }) => clinic) };
}

export async function listPublicDoctors({
  q,
  specialty,
  clinicId,
  limit,
  cursor,
}: z.output<typeof doctorDirectoryQuery>) {
  const where: Prisma.DoctorWhereInput = {
    clinics: { some: { ...publicAssignmentWhere, clinicId } },
  };

  if (q) where.fullName = { contains: escapeSearchTerm(q), mode: "insensitive" };
  if (specialty) {
    where.specialty = { equals: escapeSearchTerm(specialty), mode: "insensitive" };
  }

  if (cursor) {
    const [fullName, id] = cursor;
    where.OR = [{ fullName: { gt: fullName } }, { fullName, id: { gt: id } }];
  }

  const rows = await prisma.doctor.findMany({
    where,
    select: doctorWithClinicsSelect,
    orderBy: [{ fullName: "asc" }, { id: "asc" }],
    take: limit + 1,
  });

  const { data, nextCursor } = directoryPage(rows, limit, (row) => row.fullName);
  return { data: data.map(mapDoctor), nextCursor };
}

export async function getPublicDoctor(doctorId: string) {
  const doctor = await prisma.doctor.findFirst({
    where: { id: doctorId, clinics: { some: publicAssignmentWhere } },
    select: doctorWithClinicsSelect,
  });
  return doctor ? mapDoctor(doctor) : null;
}

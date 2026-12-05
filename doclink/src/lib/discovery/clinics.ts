import "server-only";

import type { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import {
  acceptedAssignmentWhere,
  directoryPage,
  directoryQuery,
  escapeSearchTerm,
  publicClinicSelect,
  publicClinicWhere,
  publicDoctorSelect,
} from "./query";

export async function listPublicClinics({
  q,
  specialty,
  limit,
  cursor,
}: z.output<typeof directoryQuery>) {
  const conditions: Prisma.ClinicWhereInput[] = [];

  if (q) {
    const search = { contains: escapeSearchTerm(q), mode: "insensitive" } as const;
    conditions.push({ OR: [{ name: search }, { address: search }] });
  }

  if (specialty) {
    conditions.push({
      doctors: {
        some: {
          ...acceptedAssignmentWhere,
          doctor: { specialty: { equals: escapeSearchTerm(specialty), mode: "insensitive" } },
        },
      },
    });
  }

  if (cursor) {
    const [name, id] = cursor;
    conditions.push({ OR: [{ name: { gt: name } }, { name, id: { gt: id } }] });
  }

  const rows = await prisma.clinic.findMany({
    where: { ...publicClinicWhere, AND: conditions },
    select: publicClinicSelect,
    orderBy: [{ name: "asc" }, { id: "asc" }],
    take: limit + 1,
  });
  return directoryPage(rows, limit, (row) => row.name);
}

export async function getPublicClinic(clinicId: string) {
  const clinic = await prisma.clinic.findFirst({
    where: { id: clinicId, ...publicClinicWhere },
    select: {
      ...publicClinicSelect,
      doctors: {
        where: acceptedAssignmentWhere,
        orderBy: [{ doctor: { fullName: "asc" } }, { doctorId: "asc" }],
        select: { doctor: { select: publicDoctorSelect } },
      },
    },
  });

  if (!clinic) return null;

  const { doctors, ...summary } = clinic;
  return { ...summary, doctors: doctors.map(({ doctor }) => doctor) };
}

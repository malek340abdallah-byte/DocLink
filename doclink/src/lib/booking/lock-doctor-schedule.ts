
import "server-only";
import type { Prisma } from "@/generated/prisma/client";

export async function lockDoctorSchedule(
  tx: Prisma.TransactionClient,
  doctorId: string
): Promise<boolean> {
  const rows = await tx.$queryRaw<Array<{ id: string }>>`
    SELECT id
    FROM public.doctors
    WHERE id = ${doctorId}::uuid
    FOR UPDATE
  `;

  return rows.length === 1;
}

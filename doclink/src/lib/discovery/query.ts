import { z } from "zod";

export const directoryHeaders = { "Cache-Control": "no-store" };
export const directoryId = z.uuid();

const cursorValue = z.tuple([z.string(), directoryId]);
const cursorSchema = z.string().regex(/^[A-Za-z0-9_-]+$/).transform((value, context) => {
  try {
    const decoded = cursorValue.safeParse(
      JSON.parse(Buffer.from(value, "base64url").toString("utf8"))
    );
    if (decoded.success) return decoded.data;
  } catch {
    // Report malformed JSON in the same way as an invalid cursor shape.
  }

  context.addIssue({ code: "custom", message: "Invalid directory cursor" });
  return z.NEVER;
});

export const directoryQuery = z.object({
  q: z.string().trim().max(120).optional(),
  specialty: z.string().trim().max(120).optional(),
  limit: z.string().regex(/^[0-9]{1,2}$/).transform(Number)
    .pipe(z.number().int().min(1).max(50)).default(20),
  cursor: cursorSchema.optional(),
}).strict();

export const publicClinicWhere = { isPublished: true } as const;

export const acceptedAssignmentWhere = {
  status: "ACTIVE",
  acceptedAt: { not: null },
} as const;

export const publicDoctorSelect = {
  id: true,
  fullName: true,
  specialty: true,
  consultationMinutes: true,
} as const;

export const publicClinicSelect = {
  id: true,
  name: true,
  address: true,
  timezone: true,
} as const;

export function escapeSearchTerm(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export function directoryPage<T extends { id: string }>(
  rows: T[],
  limit: number,
  nameOf: (row: T) => string
) {
  const data = rows.slice(0, limit);
  const last = data.at(-1);
  const nextCursor = rows.length > limit && last
    ? Buffer.from(JSON.stringify([nameOf(last), last.id])).toString("base64url")
    : null;
  return { data, nextCursor };
}

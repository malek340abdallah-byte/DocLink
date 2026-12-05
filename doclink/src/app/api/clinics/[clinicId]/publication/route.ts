import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";

const clinicIdSchema = z.string().uuid();
const publicationSchema = z.object({
  isPublished: z.boolean(),
}).strict();

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ clinicId: string }> }
) {
  try {
    const { clinicId } = await params;

    if (!clinicIdSchema.safeParse(clinicId).success) {
      return NextResponse.json(
        { error: "Invalid clinic ID" },
        { status: 400 }
      );
    }

    if (request.headers.get("origin") !== new URL(request.url).origin) {
      return NextResponse.json(
        { error: "Request origin not allowed" },
        { status: 403 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const body: unknown = await request.json().catch(() => null);
    const parsed = publicationSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid publication request" },
        { status: 400 }
      );
    }

    const clinic = await prisma.$transaction(async (tx) => {
      // Keep owner authorization stable through the clinic update.
      const owners = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id
        FROM public.clinic_memberships
        WHERE clinic_id = ${clinicId}::uuid
          AND auth_user_id = ${user.id}::uuid
          AND role = 'OWNER'
          AND status = 'ACTIVE'
          AND accepted_at IS NOT NULL
        FOR SHARE
      `;

      if (owners.length === 0) {
        return null;
      }

      return tx.clinic.update({
        where: { id: clinicId },
        data: { isPublished: parsed.data.isPublished },
        select: { id: true, isPublished: true },
      });
    });

    if (!clinic) {
      return NextResponse.json(
        { error: "Insufficient clinic permissions" },
        { status: 403 }
      );
    }

    return NextResponse.json(
      { clinic },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Clinic publication update failed:", error);

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

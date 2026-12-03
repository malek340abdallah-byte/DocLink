
import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";

// Validate invitation input
const invitationSchema = z
  .object({
    inviteeEmail: z.string().trim().email(),
    role: z.enum(["ADMIN", "RECEPTIONIST"]),
  })
  .strict();

// Custom error for existing clinic members
class ExistingClinicMemberError extends Error {
  constructor() {
    super("This person already has a clinic membership");
    this.name = "ExistingClinicMemberError";
  }
}

export async function POST(
  request: Request,
  {
    params,
  }: {
    params: Promise<{ clinicId: string }>;
  }
) {
  try {
    // 1. Validate clinic ID
    const { clinicId } = await params;

    if (!z.string().uuid().safeParse(clinicId).success) {
      return NextResponse.json(
        { error: "Invalid clinic ID" },
        { status: 400 }
      );
    }

    // 2. Verify request origin
    const origin = request.headers.get("origin");

    if (
      !origin ||
      origin !== new URL(request.url).origin
    ) {
      return NextResponse.json(
        { error: "Request origin not allowed" },
        { status: 403 }
      );
    }

    // 3. Authenticate with Supabase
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

    // 4. Validate invitation details
    const body: unknown = await request.json().catch(
      () => null
    );

    const parsed = invitationSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid invitation details" },
        { status: 400 }
      );
    }

    const inviteeEmail =
      parsed.data.inviteeEmail.toLowerCase();

    // 5. Start database transaction
    const invitation = await prisma.$transaction(
      async (tx) => {
        // 6. Check that the authenticated user
        // is an ACTIVE, accepted clinic OWNER.
        const owners = await tx.$queryRaw<
          Array<{ id: string }>
        >`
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

        // 7. Prevent inviting someone who
        // already belongs to this clinic.
        //
        // This includes ACTIVE, INVITED,
        // SUSPENDED and REVOKED memberships.
        const existingMembers = await tx.$queryRaw<
          Array<{ id: string }>
        >`
          SELECT m.id
          FROM public.clinic_memberships m
          JOIN auth.users u
            ON u.id = m.auth_user_id
          WHERE m.clinic_id = ${clinicId}::uuid
            AND lower(btrim(u.email)) = ${inviteeEmail}
          LIMIT 1
        `;

        if (existingMembers.length > 0) {
          throw new ExistingClinicMemberError();
        }

        // 8. Expire previous outdated invitations
        // to the same email and clinic.
        const now = new Date();

        await tx.clinicStaffInvitation.updateMany({
          where: {
            clinicId,
            inviteeEmail,
            status: "PENDING",
            expiresAt: {
              lte: now,
            },
          },
          data: {
            status: "EXPIRED",
          },
        });

        // 9. Create a new PENDING invitation.
        //
        // Only ADMIN and RECEPTIONIST roles
        // are accepted by the input schema.
        // OWNER cannot be invited here.
        const created =
          await tx.clinicStaffInvitation.create({
            data: {
              clinicId,
              inviteeEmail,
              role: parsed.data.role,
              invitedByAuthUserId: user.id,
              status: "PENDING",
              expiresAt: new Date(
                now.getTime() +
                  7 * 24 * 60 * 60 * 1000
              ),
            },
            select: {
              id: true,
              clinicId: true,
              inviteeEmail: true,
              role: true,
              status: true,
              expiresAt: true,
              createdAt: true,
            },
          });

        return created;
      },
      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.ReadCommitted,
        maxWait: 10000,
        timeout: 10000,
      }
    );

    // 10. Reject users without OWNER permission
    if (!invitation) {
      return NextResponse.json(
        {
          error: "Insufficient clinic permissions",
        },
        { status: 403 }
      );
    }

    // 11. Return the created invitation
    return NextResponse.json(
      { invitation },
      {
        status: 201,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    // 12. Existing clinic membership
    if (error instanceof ExistingClinicMemberError) {
      return NextResponse.json(
        {
          error: error.message,
        },
        { status: 409 }
      );
    }

    // 13. Duplicate pending invitation
    const databaseError = error as {
      code?: string;
      message?: string;
      meta?: {
        database_error?: string;
      };
      cause?: {
        code?: string;
        message?: string;
      };
    } | null;

    const errorDetails = [
      databaseError?.code,
      databaseError?.message,
      databaseError?.meta?.database_error,
      databaseError?.cause?.code,
      databaseError?.cause?.message,
    ]
      .filter(Boolean)
      .join(" ");

    if (
      /P2002|23505|clinic_staff_one_pending_invite_per_email/i.test(
        errorDetails
      )
    ) {
      return NextResponse.json(
        {
          error:
            "A conflicting invitation already exists",
        },
        { status: 409 }
      );
    }

    // 14. Unexpected server error
    console.error("Staff invitation failed:", error);

    return NextResponse.json(
      {
        error: "Internal server error",
      },
      { status: 500 }
    );
  }
}

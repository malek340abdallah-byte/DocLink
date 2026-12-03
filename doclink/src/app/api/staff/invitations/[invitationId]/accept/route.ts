
import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";

class InvitationError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
  }
}



export async function POST(
  request: Request,
  {
    params,
  }: {
    params: Promise<{ invitationId: string }>;
  }
) {
  try {
    const { invitationId } = await params;

    if (!z.string().uuid().safeParse(invitationId).success) {
      return NextResponse.json(
        { error: "Invalid invitation ID" },
        { status: 400 }
      );
    }

    // Protect cookie-authenticated POST requests.
    const origin = request.headers.get("origin");

    if (!origin || origin !== new URL(request.url).origin) {
      return NextResponse.json(
        { error: "Request origin not allowed" },
        { status: 403 }
      );
    }

    // Verify the signed-in user with Supabase.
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

    if (!user.email || !user.email_confirmed_at) {
      return NextResponse.json(
        { error: "Verified email required" },
        { status: 403 }
      );
    }

    const verifiedEmail = user.email.trim().toLowerCase();

    const result = await prisma.$transaction(
      async (tx) => {
        // Lock this invitation against concurrent acceptance.
        const locked = await tx.$queryRaw<
          Array<{ id: string }>
        >`
          SELECT id
          FROM public.clinic_staff_invitations
          WHERE id = ${invitationId}::uuid
          FOR UPDATE
        `;

        if (locked.length === 0) {
          throw new InvitationError(
            404,
            "Invitation not found"
          );
        }

        const invitation =
          await tx.clinicStaffInvitation.findUnique({
            where: { id: invitationId },
          });

        if (!invitation) {
          throw new InvitationError(
            404,
            "Invitation not found"
          );
        }

        // Never accept an invitation belonging to another email.
        if (invitation.inviteeEmail !== verifiedEmail) {
          throw new InvitationError(
            403,
            "Invitation does not belong to this account"
          );
        }

        if (invitation.status !== "PENDING") {
          throw new InvitationError(
            409,
            "Invitation is no longer pending"
          );
        }

        if (invitation.expiresAt <= new Date()) {
          throw new InvitationError(
            410,
            "Invitation has expired"
          );
        }

        // Ordinary invitations cannot grant ownership.
        if (
          invitation.role !== "ADMIN" &&
          invitation.role !== "RECEPTIONIST"
        ) {
          throw new InvitationError(
            409,
            "Invalid invitation role"
          );
        }

        const existing =
          await tx.clinicMembership.findUnique({
            where: {
              clinicId_authUserId: {
                clinicId: invitation.clinicId,
                authUserId: user.id,
              },
            },
            select: { id: true },
          });

        // Never overwrite an existing clinic membership.
        if (existing) {
          throw new InvitationError(
            409,
            "Clinic membership already exists"
          );
        }

        const now = new Date();

        // Create membership and accept invitation atomically.
        const membership =
          await tx.clinicMembership.create({
            data: {
              clinicId: invitation.clinicId,
              authUserId: user.id,
              role: invitation.role,
              status: "ACTIVE",
              acceptedAt: now,
            },
            select: {
              id: true,
              clinicId: true,
              role: true,
              status: true,
              acceptedAt: true,
            },
          });

        await tx.clinicStaffInvitation.update({
          where: { id: invitation.id },
          data: {
            status: "ACCEPTED",
            acceptedAt: now,
          },
        });

        return membership;
      },
      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.ReadCommitted,
        maxWait: 10000,
        timeout: 10000,
      }
    );

    return NextResponse.json(
      { membership: result },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    if (error instanceof InvitationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }

    const databaseError = error as {
      code?: string;
    };

    if (databaseError?.code === "P2002") {
      return NextResponse.json(
        { error: "Clinic membership already exists" },
        { status: 409 }
      );
    }

    console.error("Invitation acceptance failed:", error);

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}


import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  assertClinicPermission,
  ClinicPermissionError,
} from "@/lib/clinic/permissions";

export async function GET(
  _request: Request,
  {
    params,
  }: {
    params: Promise<{ clinicId: string }>;
  }
) {
  const { clinicId } = await params;

  if (!z.string().uuid().safeParse(clinicId).success) {
    return NextResponse.json(
      { error: "Invalid clinic ID" },
      { status: 400 }
    );
  }

  const supabase = await createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  try {
    const membership = await assertClinicPermission(
      user.id,
      clinicId,
      "MANAGE_SCHEDULE"
    );

    return NextResponse.json(
      {
        canManageSchedule: true,
        role: membership.role,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (error instanceof ClinicPermissionError) {
      return NextResponse.json(
        { error: "Insufficient clinic permissions" },
        { status: 403 }
      );
    }

    console.error("Clinic permission check failed:", error);

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

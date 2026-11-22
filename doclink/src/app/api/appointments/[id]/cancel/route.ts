
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase-server";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        {
          success: false,
          message: "Authentication required",
        },
        { status: 401 }
      );
    }

    const { id } = await context.params;

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    if (!uuidPattern.test(id)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid appointment ID",
        },
        { status: 400 }
      );
    }

    const { data: patient, error: patientError } = await supabase
      .from("patients")
      .select("id")
      .eq("auth_user_id", user.id)
      .maybeSingle();

    if (patientError) {
      return NextResponse.json(
        {
          success: false,
          message: "Unable to retrieve patient record",
        },
        { status: 500 }
      );
    }

    if (!patient) {
      return NextResponse.json(
        {
          success: false,
          message: "Patient profile not found",
        },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        message:
          "Cancellation is not available until database permissions are configured",
      },
      { status: 503 }
    );
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: "Cancellation request failed",
      },
      { status: 500 }
    );
  }
}

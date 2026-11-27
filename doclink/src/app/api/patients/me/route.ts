
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";

import { randomUUID } from "node:crypto";
import { z } from "zod";

export async function GET() {
  try {
    const supabase = await createClient();

    // Verify identity with Supabase Auth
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

    // Find the patient linked to this Auth user
    const patient = await prisma.patient.findUnique({
      where: {
        authUserId: user.id,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
      },
    });

    if (!patient) {
      return NextResponse.json(
        { error: "Patient profile not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { patient },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Patient profile lookup failed:", error);

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}


const createProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
}).strict();

export async function POST(request: Request) {
  try {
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

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON" },
        { status: 400 }
      );
    }

    const parsed = createProfileSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid profile data" },
        { status: 400 }
      );
    }

    const patient = await prisma.patient.upsert({
      where: {
        authUserId: user.id,
      },
      create: {
        id: randomUUID(),
        authUserId: user.id,
        fullName: parsed.data.fullName,
        email: user.email,
      },
      update: {},
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
      },
    });

    return NextResponse.json(
      { patient },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Conflicting patient record" },
        { status: 409 }
      );
    }

    console.error("Patient creation failed:", error);

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

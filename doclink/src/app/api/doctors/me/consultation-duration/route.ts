import { NextResponse } from "next/server";
import { z } from "zod";
import { maximumConsultationMinutes } from "@/lib/booking/availability-rules";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";

const durationSchema = z.object({
  consultationMinutes: z.number().int().min(1).max(maximumConsultationMinutes),
}).strict();

export async function PATCH(request: Request) {
  try {
    if (request.headers.get("origin") !== new URL(request.url).origin) {
      return NextResponse.json(
        { error: "Request origin not allowed" },
        { status: 403 }
      );
    }

    const supabase = await createClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body: unknown = await request.json().catch(() => null);
    const parsed = durationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid consultation duration" },
        { status: 400 }
      );
    }

    const [doctor] = await prisma.doctor.updateManyAndReturn({
      where: { authUserId: user.id },
      data: { consultationMinutes: parsed.data.consultationMinutes },
      select: { id: true, consultationMinutes: true },
    });
    if (!doctor) {
      return NextResponse.json({ error: "Doctor not found" }, { status: 404 });
    }

    return NextResponse.json({ doctor }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Doctor consultation duration update failed:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

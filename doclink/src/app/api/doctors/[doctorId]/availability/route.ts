import { NextResponse } from "next/server";
import { z } from "zod";
import { getCalendarDates } from "@/lib/booking/availability-rules";
import { listAvailableSlots } from "@/lib/booking/list-available-slots";
import { directoryHeaders, directoryId } from "@/lib/discovery/query";

const availabilityQuery = z.object({
  clinicId: directoryId,
  from: z.iso.date(),
  to: z.iso.date(),
}).strict();

export async function GET(
  request: Request,
  { params }: { params: Promise<{ doctorId: string }> }
) {
  const { doctorId } = await params;
  const parsed = availabilityQuery.safeParse(
    Object.fromEntries(new URL(request.url).searchParams)
  );

  if (!directoryId.safeParse(doctorId).success || !parsed.success) {
    return NextResponse.json(
      { error: "Invalid availability parameters" },
      { status: 400, headers: directoryHeaders }
    );
  }

  const { clinicId, from, to } = parsed.data;
  const dates = getCalendarDates(from, to);
  if (!dates) {
    return NextResponse.json(
      { error: "Availability requires an ascending range of at most 14 inclusive dates" },
      { status: 400, headers: directoryHeaders }
    );
  }

  try {
    const data = await listAvailableSlots(doctorId, clinicId, dates);
    if (!data) {
      return NextResponse.json(
        { error: "Doctor not available at this clinic" },
        { status: 404, headers: directoryHeaders }
      );
    }

    return NextResponse.json({ data }, { headers: directoryHeaders });
  } catch (error) {
    console.error("Appointment availability lookup failed:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500, headers: directoryHeaders }
    );
  }
}

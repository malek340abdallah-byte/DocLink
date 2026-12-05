import { NextResponse } from "next/server";
import { getPublicDoctor } from "@/lib/discovery/doctors";
import { directoryHeaders, directoryId } from "@/lib/discovery/query";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ doctorId: string }> }
) {
  const { doctorId } = await params;
  if (!directoryId.safeParse(doctorId).success) {
    return NextResponse.json(
      { error: "Invalid doctor ID" },
      { status: 400, headers: directoryHeaders }
    );
  }

  try {
    const data = await getPublicDoctor(doctorId);
    if (!data) {
      return NextResponse.json(
        { error: "Doctor not found" },
        { status: 404, headers: directoryHeaders }
      );
    }
    return NextResponse.json({ data }, { headers: directoryHeaders });
  } catch (error) {
    console.error("Doctor lookup failed:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500, headers: directoryHeaders }
    );
  }
}

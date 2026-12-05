import { NextResponse } from "next/server";
import { getPublicClinic } from "@/lib/discovery/clinics";
import { directoryHeaders, directoryId } from "@/lib/discovery/query";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ clinicId: string }> }
) {
  const { clinicId } = await params;
  if (!directoryId.safeParse(clinicId).success) {
    return NextResponse.json(
      { error: "Invalid clinic ID" },
      { status: 400, headers: directoryHeaders }
    );
  }

  try {
    const data = await getPublicClinic(clinicId);
    if (!data) {
      return NextResponse.json(
        { error: "Clinic not found" },
        { status: 404, headers: directoryHeaders }
      );
    }
    return NextResponse.json({ data }, { headers: directoryHeaders });
  } catch (error) {
    console.error("Clinic lookup failed:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500, headers: directoryHeaders }
    );
  }
}

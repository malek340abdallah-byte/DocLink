import { NextResponse } from "next/server";
import { listPublicClinics } from "@/lib/discovery/clinics";
import { directoryHeaders, directoryQuery } from "@/lib/discovery/query";

export async function GET(request: Request) {
  const parsed = directoryQuery.safeParse(
    Object.fromEntries(new URL(request.url).searchParams)
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid clinic search parameters" },
      { status: 400, headers: directoryHeaders }
    );
  }

  try {
    return NextResponse.json(await listPublicClinics(parsed.data), { headers: directoryHeaders });
  } catch (error) {
    console.error("Clinic search failed:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500, headers: directoryHeaders }
    );
  }
}

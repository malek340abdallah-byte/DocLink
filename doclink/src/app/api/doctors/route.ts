import { NextResponse } from "next/server";
import { doctorDirectoryQuery, listPublicDoctors } from "@/lib/discovery/doctors";
import { directoryHeaders } from "@/lib/discovery/query";

export async function GET(request: Request) {
  const parsed = doctorDirectoryQuery.safeParse(
    Object.fromEntries(new URL(request.url).searchParams)
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid doctor search parameters" },
      { status: 400, headers: directoryHeaders }
    );
  }

  try {
    return NextResponse.json(await listPublicDoctors(parsed.data), { headers: directoryHeaders });
  } catch (error) {
    console.error("Doctor search failed:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500, headers: directoryHeaders }
    );
  }
}

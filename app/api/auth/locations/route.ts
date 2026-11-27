import { NextResponse } from "next/server";
import { listOfficeLocations } from "@/lib/server/office-locations";

export const runtime = "nodejs";

export async function GET() {
  try {
    const locations = await listOfficeLocations();
    return NextResponse.json({ locations }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Office locations could not be loaded.", error);
    return NextResponse.json(
      { error: "Office locations are temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}

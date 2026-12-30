import { NextResponse } from "next/server";

import { getDriveApiBase } from "@/lib/drive/config";


export async function GET() {
  return NextResponse.json(
    { driveApiBase: getDriveApiBase() },
    { headers: { "Cache-Control": "public, max-age=3600" } },
  );
}

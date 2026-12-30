import { NextResponse, type NextRequest } from "next/server";

import { getPublicOrigin, publicUrl } from "@/lib/auth/config";
import { clearSessionCookies } from "@/lib/auth/session";


function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const expectedHost = new URL(getPublicOrigin(request.url)).host;
    return new URL(origin).host === expectedHost;
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin logout is not allowed." }, { status: 403 });
  }

  const response = NextResponse.redirect(publicUrl("/", request.url), { status: 303 });
  clearSessionCookies(response);
  response.headers.set("Cache-Control", "no-store");
  return response;
}

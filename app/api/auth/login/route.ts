import { NextResponse } from "next/server";
import {
  AuthConfigurationError,
  createSessionToken,
  DEFAULT_SESSION_DURATION,
  REMEMBERED_SESSION_DURATION,
  SESSION_COOKIE_NAME,
  verifyAdminCredentials,
} from "@/lib/server/auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Enter a valid email address and password." }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Enter a valid email address and password." }, { status: 400 });
  }

  const credentials = body as { email?: unknown; password?: unknown; remember?: unknown };
  if (typeof credentials.email !== "string"
    || typeof credentials.password !== "string"
    || credentials.email.length > 254
    || credentials.password.length > 1024) {
    return NextResponse.json({ error: "Enter a valid email address and password." }, { status: 400 });
  }

  try {
    if (!verifyAdminCredentials(credentials.email, credentials.password)) {
      return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
    }

    const duration = credentials.remember === true
      ? REMEMBERED_SESSION_DURATION
      : DEFAULT_SESSION_DURATION;
    const token = createSessionToken(credentials.email, duration);
    const response = NextResponse.json({ ok: true });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: duration,
    });
    return response;
  } catch (error) {
    if (error instanceof AuthConfigurationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("ERP sign-in failed due to a server configuration error.");
    return NextResponse.json({ error: "Sign-in is temporarily unavailable." }, { status: 500 });
  }
}

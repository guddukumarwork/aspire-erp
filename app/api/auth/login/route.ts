import { NextResponse } from "next/server";
import {
  AuthConfigurationError,
  createSessionToken,
  DEFAULT_SESSION_DURATION,
  REMEMBERED_SESSION_DURATION,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/auth";
import { authenticateUser } from "@/lib/server/users";
import {
  getAccessibleCompanyLocations,
  normalizeCompanyLocation,
  COMPANY_LOCATION_COOKIE,
  isCompanyLocation,
} from "@/constants/company-location";
import { listOfficeLocations } from "@/lib/server/office-locations";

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

  const credentials = body as { email?: unknown; password?: unknown; remember?: unknown; location?: unknown };
  if (typeof credentials.email !== "string"
    || typeof credentials.password !== "string"
    || credentials.email.length > 254
    || credentials.password.length > 1024) {
    return NextResponse.json({ error: "Enter a valid email address and password." }, { status: 400 });
  }
  if (!isCompanyLocation(credentials.location)) {
    return NextResponse.json({ error: "Select a valid company location." }, { status: 400 });
  }

  try {
    const account = await authenticateUser(credentials.email, credentials.password);
    if (!account) {
      return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
    }
    const availableLocations = await listOfficeLocations();
    const normalizedLocation = normalizeCompanyLocation(credentials.location);
    const location = availableLocations.find((available) =>
      available.toLocaleLowerCase() === normalizedLocation?.toLocaleLowerCase(),
    );
    if (!location) {
      return NextResponse.json({ error: "Select a valid office location." }, { status: 400 });
    }
    const accessibleLocations = account.role === "Super Admin"
      ? availableLocations
      : getAccessibleCompanyLocations(account.role, account.assignedLocations, account.location);
    if (!accessibleLocations.some((assigned) => assigned.toLocaleLowerCase() === location.toLocaleLowerCase())) {
      return NextResponse.json({ error: "Your account is not assigned to this location." }, { status: 403 });
    }

    const remember = credentials.remember === true;
    const duration = remember
      ? REMEMBERED_SESSION_DURATION
      : DEFAULT_SESSION_DURATION;
    const token = createSessionToken(account.email, duration);
    const response = NextResponse.json({ ok: true });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      ...(remember ? { maxAge: duration } : {}),
    });
    response.cookies.set(COMPANY_LOCATION_COOKIE, location, {
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      ...(remember ? { maxAge: duration } : {}),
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

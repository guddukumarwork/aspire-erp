import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { normalizeCompanyLocations } from "@/constants/company-location";
import { AuthConfigurationError, getSessionEmail, SESSION_COOKIE_NAME } from "@/lib/auth/auth";
import { listOfficeLocations } from "@/lib/server/office-locations";
import { createUser, findUserByEmail, isDuplicateUserError, listManagedUsers } from "@/lib/server/users";

export const runtime = "nodejs";

async function authorizeUserManagement() {
  const sessionEmail = getSessionEmail((await cookies()).get(SESSION_COOKIE_NAME)?.value);
  if (!sessionEmail) return NextResponse.json({ error: "Sign in before managing users." }, { status: 401 });

  const currentUser = await findUserByEmail(sessionEmail);
  if (currentUser?.role !== "Super Admin") {
    return NextResponse.json({ error: "Only a Super Admin can manage users." }, { status: 403 });
  }
  return null;
}

export async function GET() {
  try {
    const authorizationError = await authorizeUserManagement();
    if (authorizationError) return authorizationError;

    const users = await listManagedUsers();
    return NextResponse.json({ users }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthConfigurationError) {
      return NextResponse.json({ error: error.message }, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
    console.error("User list could not be loaded due to a server error.");
    return NextResponse.json({ error: "The user list is temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

export async function POST(request: Request) {
  try {
    const authorizationError = await authorizeUserManagement();
    if (authorizationError) return authorizationError;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Enter valid user details." }, { status: 400 });
    }
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Enter valid user details." }, { status: 400 });
    }

    const details = body as {
      name?: unknown;
      employeeId?: unknown;
      email?: unknown;
      department?: unknown;
      designation?: unknown;
      assignedLocations?: unknown;
      password?: unknown;
    };
    const assignedLocations = normalizeCompanyLocations(details.assignedLocations, await listOfficeLocations());
    if (typeof details.name !== "string" || !details.name.trim() || details.name.length > 120
      || typeof details.employeeId !== "string" || !details.employeeId.trim() || details.employeeId.length > 32
      || typeof details.email !== "string" || details.email.length > 254
      || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email)
      || typeof details.department !== "string" || !details.department.trim() || details.department.length > 100
      || typeof details.designation !== "string" || !details.designation.trim() || details.designation.length > 100
      || !assignedLocations
      || typeof details.password !== "string" || details.password.length < 12 || details.password.length > 1024) {
      return NextResponse.json({ error: "Check the required fields and try again." }, { status: 400 });
    }

    await createUser({
      name: details.name.trim(),
      employeeId: details.employeeId.trim(),
      email: details.email.trim().toLowerCase(),
      department: details.department.trim(),
      designation: details.designation.trim(),
      token: null,
      role: "User",
      location: assignedLocations[0],
      assignedLocations,
      profilePicture: "",
    }, details.password);
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthConfigurationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    if (isDuplicateUserError(error)) {
      return NextResponse.json({ error: "This email address or employee ID is already in use." }, { status: 409 });
    }
    console.error("User creation failed due to a server error.");
    return NextResponse.json({ error: "User creation is temporarily unavailable." }, { status: 500 });
  }
}

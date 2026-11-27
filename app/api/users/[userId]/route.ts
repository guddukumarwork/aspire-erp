import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { normalizeCompanyLocations } from "@/constants/company-location";
import { AuthConfigurationError, getSessionEmail, SESSION_COOKIE_NAME } from "@/lib/auth/auth";
import { listOfficeLocations } from "@/lib/server/office-locations";
import { deleteManagedUser, findUserByEmail, isDuplicateUserError, updateManagedUser } from "@/lib/server/users";
import type { ManagedUserDetails } from "@/models/users";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ userId: string }> };

async function authorizeUserManagement() {
  const sessionEmail = getSessionEmail((await cookies()).get(SESSION_COOKIE_NAME)?.value);
  if (!sessionEmail) return NextResponse.json({ error: "Sign in before managing users." }, { status: 401 });

  const currentUser = await findUserByEmail(sessionEmail);
  if (currentUser?.role !== "Super Admin") {
    return NextResponse.json({ error: "Only a Super Admin can manage users." }, { status: 403 });
  }
  return null;
}

function isValidUserId(userId: string) {
  return /^[\da-f]{24}$/i.test(userId)
    || /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(userId);
}

export async function PUT(request: Request, { params }: RouteContext) {
  try {
    const authorizationError = await authorizeUserManagement();
    if (authorizationError) return authorizationError;

    const { userId } = await params;
    if (!isValidUserId(userId)) {
      return NextResponse.json({ error: "The selected user is invalid." }, { status: 400 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Enter valid user details." }, { status: 400 });
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Enter valid user details." }, { status: 400 });
    }

    const details = body as Record<string, unknown>;
    const password = details.password;
    const assignedLocations = normalizeCompanyLocations(details.assignedLocations, await listOfficeLocations());
    const validPassword = password === undefined
      || (typeof password === "string" && (password.length === 0 || (password.length >= 12 && password.length <= 1024)));
    if (typeof details.name !== "string" || !details.name.trim() || details.name.length > 120
      || typeof details.employeeId !== "string" || !details.employeeId.trim() || details.employeeId.length > 32
      || typeof details.email !== "string" || details.email.length > 254
      || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email.trim())
      || typeof details.department !== "string" || !details.department.trim() || details.department.length > 100
      || typeof details.designation !== "string" || !details.designation.trim() || details.designation.length > 100
      || !assignedLocations
      || !validPassword) {
      return NextResponse.json({ error: "Check the required fields and try again." }, { status: 400 });
    }

    const userDetails: ManagedUserDetails = {
      name: details.name.trim(),
      employeeId: details.employeeId.trim(),
      email: details.email.trim().toLowerCase(),
      department: details.department.trim(),
      designation: details.designation.trim(),
      location: assignedLocations[0],
      assignedLocations,
    };
    const updated = await updateManagedUser(
      userId,
      userDetails,
      typeof password === "string" && password.length > 0 ? password : undefined,
    );
    if (!updated) return NextResponse.json({ error: "The user could not be found." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof AuthConfigurationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    if (isDuplicateUserError(error)) {
      return NextResponse.json({ error: "This email address or employee ID is already in use." }, { status: 409 });
    }
    console.error("User update failed due to a server error.");
    return NextResponse.json({ error: "User updates are temporarily unavailable." }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  try {
    const authorizationError = await authorizeUserManagement();
    if (authorizationError) return authorizationError;

    const { userId } = await params;
    if (!isValidUserId(userId)) {
      return NextResponse.json({ error: "The selected user is invalid." }, { status: 400 });
    }

    const deleted = await deleteManagedUser(userId);
    if (!deleted) return NextResponse.json({ error: "The user could not be found." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof AuthConfigurationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("User deletion failed due to a server error.");
    return NextResponse.json({ error: "User deletion is temporarily unavailable." }, { status: 500 });
  }
}

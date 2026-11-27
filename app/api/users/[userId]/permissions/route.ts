import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { normalizeUserPermissions } from "@/constants/module-permissions";
import { AuthConfigurationError, getSessionEmail, SESSION_COOKIE_NAME } from "@/lib/auth/auth";
import { findUserByEmail, updateManagedUserPermissions } from "@/lib/server/users";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ userId: string }> };

function isValidUserId(userId: string) {
  return /^[\da-f]{24}$/i.test(userId)
    || /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(userId);
}

export async function PUT(request: Request, { params }: RouteContext) {
  try {
    const email = getSessionEmail((await cookies()).get(SESSION_COOKIE_NAME)?.value);
    if (!email) return NextResponse.json({ error: "Sign in before managing access." }, { status: 401 });

    const currentUser = await findUserByEmail(email);
    if (currentUser?.role !== "Super Admin") {
      return NextResponse.json({ error: "Only a Super Admin can manage user access." }, { status: 403 });
    }

    const { userId } = await params;
    if (!isValidUserId(userId)) {
      return NextResponse.json({ error: "The selected user is invalid." }, { status: 400 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Enter valid access rights." }, { status: 400 });
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Enter valid access rights." }, { status: 400 });
    }

    const permissions = normalizeUserPermissions((body as Record<string, unknown>).permissions);
    if (!permissions) {
      return NextResponse.json({ error: "Access rights must include valid permissions for every module." }, { status: 400 });
    }

    const updated = await updateManagedUserPermissions(userId, permissions);
    if (!updated) return NextResponse.json({ error: "The user could not be found." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof AuthConfigurationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("User access update failed due to a server error.");
    return NextResponse.json({ error: "User access is temporarily unavailable." }, { status: 500 });
  }
}

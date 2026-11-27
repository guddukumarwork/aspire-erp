import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getAccessibleCompanyLocations } from "@/constants/company-location";
import { getUserPermissions } from "@/constants/module-permissions";
import { SESSION_COOKIE_NAME, AuthConfigurationError, getSessionEmail } from "@/lib/auth/auth";
import { getDatabase } from "@/lib/server/mongodb";
import { listOfficeLocations } from "@/lib/server/office-locations";
import type { User, UserProfile } from "@/models/users";

export const runtime = "nodejs";

export async function GET() {
  try {
    const cookieStore = await cookies();
    const email = getSessionEmail(cookieStore.get(SESSION_COOKIE_NAME)?.value);
    if (!email) {
      return NextResponse.json(
        { error: "Your session has expired. Sign in again." },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    }

    const account = await (await getDatabase()).collection<User>("users").findOne(
      { email },
      {
        projection: {
          _id: 0,
          name: 1,
          employeeId: 1,
          email: 1,
          department: 1,
          designation: 1,
          location: 1,
          assignedLocations: 1,
          permissions: 1,
          role: 1,
          profilePicture: 1,
        },
      },
    );
    if (!account) {
      return NextResponse.json(
        { error: "Your account could not be found. Sign in again." },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    }

    const user: UserProfile = {
      name: account.name,
      employeeId: account.employeeId,
      email: account.email,
      department: account.department,
      designation: account.designation ?? "",
      location: account.location ?? "",
      role: account.role,
      profilePicture: account.profilePicture,
      permissions: getUserPermissions(account.permissions, account.role),
      assignedLocations: account.role === "Super Admin"
        ? await listOfficeLocations()
        : getAccessibleCompanyLocations(account.role, account.assignedLocations, account.location),
    };
    return NextResponse.json({ user }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthConfigurationError) {
      return NextResponse.json({ error: error.message }, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
    console.error("ERP user details lookup failed.");
    return NextResponse.json(
      { error: "User information is temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}

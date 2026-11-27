import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  COMPANY_LOCATION_COOKIE,
  getAccessibleCompanyLocations,
  isCompanyLocation,
  normalizeCompanyLocation,
  type CompanyLocation,
} from "@/constants/company-location";
import { getSessionEmail, SESSION_COOKIE_NAME } from "@/lib/auth/auth";
import { listOfficeLocations } from "@/lib/server/office-locations";
import { findUserByEmail } from "@/lib/server/users";
import type { User } from "@/models/users";

export type ErpAccess =
  | { user: User; location: CompanyLocation }
  | { response: NextResponse };

export async function getErpAccess(): Promise<ErpAccess> {
  const cookieStore = await cookies();
  const email = getSessionEmail(cookieStore.get(SESSION_COOKIE_NAME)?.value);
  if (!email) {
    return { response: NextResponse.json({ error: "Sign in before accessing ERP data." }, { status: 401 }) };
  }

  const user = await findUserByEmail(email);
  if (!user) {
    return { response: NextResponse.json({ error: "Your account could not be found." }, { status: 401 }) };
  }

  const requestedLocation = cookieStore.get(COMPANY_LOCATION_COOKIE)?.value;
  if (!isCompanyLocation(requestedLocation)) {
    return { response: NextResponse.json({ error: "Select an assigned location and sign in again." }, { status: 403 }) };
  }

  const availableLocations = await listOfficeLocations();
  const normalizedLocation = normalizeCompanyLocation(requestedLocation);
  const location = availableLocations.find((available) =>
    available.toLocaleLowerCase() === normalizedLocation?.toLocaleLowerCase(),
  );
  if (!location) {
    return { response: NextResponse.json({ error: "The active office location is no longer available." }, { status: 403 }) };
  }

  const accessibleLocations = user.role === "Super Admin"
    ? availableLocations
    : getAccessibleCompanyLocations(user.role, user.assignedLocations, user.location);
  if (!accessibleLocations.some((assigned) => assigned.toLocaleLowerCase() === location.toLocaleLowerCase())) {
    return { response: NextResponse.json({ error: "Your account is not assigned to this location." }, { status: 403 }) };
  }

  return { user, location };
}

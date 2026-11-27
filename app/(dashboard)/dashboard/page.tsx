import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Dashboard from "@/components/dashboard/dashboard-page";
import { getSessionEmail, SESSION_COOKIE_NAME } from "@/lib/auth/auth";
import {
  COMPANY_LOCATION_COOKIE,
  DEFAULT_COMPANY_LOCATION,
  isCompanyLocation,
} from "@/constants/company-location";

export default async function Page() {
  const cookieStore = await cookies();
  const sessionEmail = getSessionEmail(cookieStore.get(SESSION_COOKIE_NAME)?.value);
  if (!sessionEmail) redirect("/");
  const locationCookie = cookieStore.get(COMPANY_LOCATION_COOKIE)?.value;
  const initialLocation = isCompanyLocation(locationCookie) ? locationCookie : DEFAULT_COMPANY_LOCATION;
  return <Dashboard userEmail={sessionEmail} initialLocation={initialLocation} />;
}

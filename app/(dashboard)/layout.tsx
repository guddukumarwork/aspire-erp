import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { COMPANY_LOCATION_COOKIE, DEFAULT_COMPANY_LOCATION, isCompanyLocation } from "@/constants/company-location";
import DashboardWorkspace from "@/components/layout/dashboard-workspace";
import { getSessionEmail, SESSION_COOKIE_NAME } from "@/lib/auth/auth";

export default async function DashboardLayout({ children }: Readonly<{ children: ReactNode }>) {
  const cookieStore = await cookies();
  const userEmail = getSessionEmail(cookieStore.get(SESSION_COOKIE_NAME)?.value);
  if (!userEmail) redirect("/");
  const location = cookieStore.get(COMPANY_LOCATION_COOKIE)?.value;
  const initialLocation = isCompanyLocation(location) ? location : DEFAULT_COMPANY_LOCATION;

  return (
    <DashboardWorkspace userEmail={userEmail} initialLocation={initialLocation}>
      {children}
    </DashboardWorkspace>
  );
}

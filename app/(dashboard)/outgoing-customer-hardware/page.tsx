import { cookies } from "next/headers";
import { COMPANY_LOCATION_COOKIE, DEFAULT_COMPANY_LOCATION, isCompanyLocation } from "@/constants/company-location";
import OutgoingCustomerHardwarePage from "@/features/outgoing-customer-hardware/components/outgoing-customer-hardware-page";

export default async function Page() {
  const cookieStore = await cookies();
  const location = cookieStore.get(COMPANY_LOCATION_COOKIE)?.value;
  const initialLocation = isCompanyLocation(location) ? location : DEFAULT_COMPANY_LOCATION;
  return <OutgoingCustomerHardwarePage initialLocation={initialLocation} />;
}

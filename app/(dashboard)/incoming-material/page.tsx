import { cookies } from "next/headers";
import { COMPANY_LOCATION_COOKIE, DEFAULT_COMPANY_LOCATION, isCompanyLocation } from "@/constants/company-location";
import IncomingMaterialPage from "@/features/incoming-material/components/incoming-material-page";

export default async function Page() {
  const cookieStore = await cookies();
  const location = cookieStore.get(COMPANY_LOCATION_COOKIE)?.value;
  const initialLocation = isCompanyLocation(location) ? location : DEFAULT_COMPANY_LOCATION;
  return <IncomingMaterialPage initialLocation={initialLocation} />;
}

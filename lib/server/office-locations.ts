import { COMPANY_LOCATIONS, normalizeCompanyLocation } from "@/constants/company-location";
import { getDatabase } from "@/lib/server/mongodb";

type OfficeLocationDocument = { value: string };

const officeLocationKey = "aspire-erp-user-office-locations";

export async function listOfficeLocations() {
  const collection = (await getDatabase()).collection<OfficeLocationDocument>("erp_data");
  const record = await collection.findOne({ scope: "global", key: officeLocationKey });
  if (!record) return COMPANY_LOCATIONS.map(({ value }) => value);

  let parsed: unknown;
  try {
    parsed = JSON.parse(record.value);
  } catch {
    throw new Error("The shared office location list has invalid JSON.");
  }
  if (!Array.isArray(parsed) || !parsed.every((location) =>
    typeof location === "string" && normalizeCompanyLocation(location) !== null,
  )) {
    throw new Error("The shared office location list has an invalid format.");
  }
  if (parsed.length === 0) return COMPANY_LOCATIONS.map(({ value }) => value);

  const locations = parsed.map(normalizeCompanyLocation).filter(
    (location): location is string => location !== null,
  );
  return [...new Map(locations.map((location) => [location.toLocaleLowerCase(), location])).values()];
}

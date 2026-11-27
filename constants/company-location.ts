export const COMPANY_LOCATION_COOKIE = "aspire-erp-company-location";
export const DEFAULT_COMPANY_LOCATION = "gurugram";

export const COMPANY_LOCATIONS = [
  { value: "gurugram", label: "Gurugram" },
  { value: "mumbai", label: "Mumbai" },
  { value: "kolkata", label: "Kolkata" },
] as const;

export type CompanyLocation = string;

export function isCompanyLocation(value: unknown): value is CompanyLocation {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= 100;
}

export function normalizeCompanyLocation(value: unknown): CompanyLocation | null {
  if (!isCompanyLocation(value)) return null;
  const trimmed = value.trim();
  const normalized = trimmed.toLocaleLowerCase();
  return COMPANY_LOCATIONS.find((location) =>
    location.value === normalized || location.label.toLocaleLowerCase() === normalized,
  )?.value ?? trimmed;
}

export function getCompanyLocationLabel(value: string): string {
  return COMPANY_LOCATIONS.find((location) =>
    location.value.toLocaleLowerCase() === value.toLocaleLowerCase(),
  )?.label ?? value;
}

export function normalizeCompanyLocations(
  value: unknown,
  availableLocations: readonly string[] = COMPANY_LOCATIONS.map(({ value: location }) => location),
): CompanyLocation[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const locations: string[] = [];
  for (const valueLocation of value) {
    const normalized = normalizeCompanyLocation(valueLocation);
    if (!normalized) return null;
    const canonical = availableLocations.find((available) =>
      available.toLocaleLowerCase() === normalized.toLocaleLowerCase(),
    );
    if (!canonical) return null;
    locations.push(canonical);
  }
  return [...new Map(locations.map((location) => [location.toLocaleLowerCase(), location])).values()];
}

export function getAccessibleCompanyLocations(
  role: string,
  assignedLocations: unknown,
  legacyLocation: unknown,
): CompanyLocation[] {
  if (role === "Super Admin") return COMPANY_LOCATIONS.map(({ value }) => value);
  const locations = Array.isArray(assignedLocations) ? assignedLocations : [legacyLocation];
  return [...new Map(locations.map(normalizeCompanyLocation).filter(
    (location): location is CompanyLocation => location !== null,
  ).map((location) => [location.toLocaleLowerCase(), location])).values()];
}

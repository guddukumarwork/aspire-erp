export const ERP_STORAGE_KEYS = [
  "aspire-erp-master-records",
  "aspire-erp-parts",
  "aspire-erp-resources",
  "aspire-erp-warehouse-columns",
  "aspire-erp-incoming-material",
  "aspire-erp-incoming-warehouse-locations",
  "aspire-erp-incoming-part-statuses",
  "aspire-erp-outgoing-customer-hardware",
  "aspire-erp-delivery-details",
  "aspire-erp-people-data",
  "aspire-erp-account-entries",
  "aspire-erp-part-asset-owners",
  "aspire-erp-product-categories",
  "aspire-erp-project-names",
  "aspire-erp-part-hardware-categories",
  "aspire-erp-part-item-names",
  "aspire-erp-part-inventory-categories",
  "aspire-erp-part-part-numbers",
  "aspire-erp-part-ordering-part-numbers",
  "aspire-erp-user-departments",
  "aspire-erp-user-designations",
  "aspire-erp-user-office-locations",
] as const;

export type ErpStorageKey = (typeof ERP_STORAGE_KEYS)[number];
export const LARGE_ERP_STORAGE_KEYS = ["aspire-erp-parts", "aspire-erp-resources"] as const;
export const GLOBAL_ERP_STORAGE_KEYS = [
  "aspire-erp-user-departments",
  "aspire-erp-user-designations",
  "aspire-erp-user-office-locations",
] as const satisfies readonly ErpStorageKey[];

const erpValues = new Map<ErpStorageKey, string>();
const erpRevisions = new Map<ErpStorageKey, number>();

export function isErpStorageKey(key: string): key is ErpStorageKey {
  return (ERP_STORAGE_KEYS as readonly string[]).includes(key);
}

export function createErpObjectId() {
  const bytes = new Uint8Array(12);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function getErpValue(key: string) {
  return isErpStorageKey(key) ? erpValues.get(key) ?? null : null;
}

export function hydrateErpValues(
  values: Partial<Record<ErpStorageKey, string>>,
  revisions: Partial<Record<ErpStorageKey, number>>,
) {
  erpValues.clear();
  erpRevisions.clear();
  for (const key of ERP_STORAGE_KEYS) {
    if (typeof values[key] === "string") erpValues.set(key, values[key]);
    const revision = revisions[key];
    if (typeof revision === "number" && Number.isSafeInteger(revision) && revision >= 0) {
      erpRevisions.set(key, revision);
    }
  }
}

export async function setErpValue(key: string, value: string, expectedRevisionOverride?: number) {
  if (!isErpStorageKey(key)) throw new Error("This ERP data type is not supported.");
  JSON.parse(value);
  const expectedRevision = expectedRevisionOverride ?? erpRevisions.get(key) ?? 0;
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0) {
    throw new Error("The expected data revision is invalid. Reload the page and try again.");
  }
  const response = await fetch("/api/erp-data", {
    method: "PUT",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key, value, expectedRevision }),
  });
  const result = await response.json() as { error?: string; revision?: number; unchanged?: boolean };
  if (!response.ok) {
    throw new Error(result.error || "Your changes could not be saved to the server.");
  }
  const expectedResultRevision = result.unchanged === true ? expectedRevision : expectedRevision + 1;
  if (typeof result.revision !== "number"
    || !Number.isSafeInteger(result.revision)
    || result.revision !== expectedResultRevision) {
    throw new Error("The data service returned an invalid save confirmation.");
  }
  erpValues.set(key, value);
  erpRevisions.set(key, result.revision);
}

export function mergeErpValues(localValue: string, databaseValue: string | undefined) {
  if (databaseValue === undefined) return localValue;
  if (databaseValue === localValue) return databaseValue;

  try {
    const local: unknown = JSON.parse(localValue);
    const remote: unknown = JSON.parse(databaseValue);

    function merge(localPart: unknown, remotePart: unknown): unknown {
      if (Array.isArray(localPart) && Array.isArray(remotePart)) {
        const merged = new Map<string, unknown>();
        for (const item of remotePart) merged.set(getIdentity(item), item);
        for (const item of localPart) merged.set(getIdentity(item), item);
        return [...merged.values()];
      }
      if (isRecord(localPart) && isRecord(remotePart)) {
        const result: Record<string, unknown> = { ...remotePart };
        for (const [key, value] of Object.entries(localPart)) {
          result[key] = key in remotePart ? merge(value, remotePart[key]) : value;
        }
        return result;
      }
      if (typeof localPart !== typeof remotePart
        || Array.isArray(localPart) !== Array.isArray(remotePart)
        || (localPart === null) !== (remotePart === null)) {
        throw new Error("ERP data shapes do not match.");
      }
      return localPart;
    }

    return JSON.stringify(merge(local, remote));
  } catch {
    throw new Error("Local ERP data could not be safely merged with the database. Browser data has been preserved.");
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function getIdentity(value: unknown) {
  if (isRecord(value)) {
    if (typeof value.id === "string") return `id:${value.id}`;
    if (typeof value.employeeId === "string" && typeof value.date === "string") {
      return `attendance:${value.employeeId}:${value.date}`;
    }
  }
  if (typeof value === "string") return `string:${value.toLocaleLowerCase()}`;
  return `value:${JSON.stringify(value)}`;
}

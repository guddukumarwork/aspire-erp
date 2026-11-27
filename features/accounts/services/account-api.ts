import { getErpValue, setErpValue } from "@/lib/utils/erp-storage";

export const ACCOUNT_STORAGE_KEY = "aspire-erp-account-entries";
export const ACCOUNT_STORAGE_UNAVAILABLE = "__aspire_erp_storage_unavailable__";
export const ACCOUNT_UPDATED_EVENT = "aspire-erp-accounts-updated";

export function subscribeToAccountEntries(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(ACCOUNT_UPDATED_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(ACCOUNT_UPDATED_EVENT, onChange);
  };
}

export function getAccountEntriesSnapshot() {
  try {
    return getErpValue(ACCOUNT_STORAGE_KEY) ?? "[]";
  } catch {
    return ACCOUNT_STORAGE_UNAVAILABLE;
  }
}

export function getServerAccountEntriesSnapshot() {
  return null;
}

export async function saveAccountEntries(entriesJson: string) {
  await setErpValue(ACCOUNT_STORAGE_KEY, entriesJson);
  window.dispatchEvent(new Event(ACCOUNT_UPDATED_EVENT));
}

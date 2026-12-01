import { getErpValue, setErpValue } from "@/lib/utils/erp-storage";

export const PARTS_STORAGE_KEY = "aspire-erp-parts";
export const PARTS_STORAGE_UNAVAILABLE = "__aspire_erp_parts_storage_unavailable__";
export const PARTS_UPDATED_EVENT = "aspire-erp-parts-updated";
export const INCOMING_STORAGE_KEY = "aspire-erp-incoming-material";
export const INCOMING_STORAGE_UNAVAILABLE = "__aspire_erp_incoming_material_storage_unavailable__";
export const INCOMING_UPDATED_EVENT = "aspire-erp-incoming-material-updated";
export const WAREHOUSE_STORAGE_KEY = "aspire-erp-warehouse-columns";
export const WAREHOUSE_STORAGE_UNAVAILABLE = "__aspire_erp_warehouse_storage_unavailable__";
export const WAREHOUSE_UPDATED_EVENT = "aspire-erp-warehouse-columns-updated";
export const WAREHOUSE_LOCATIONS_STORAGE_KEY = "aspire-erp-incoming-warehouse-locations";
export const WAREHOUSE_LOCATIONS_UPDATED_EVENT = "aspire-erp-incoming-warehouse-locations-updated";
export const PART_STATUSES_STORAGE_KEY = "aspire-erp-incoming-part-statuses";
export const PART_STATUSES_UPDATED_EVENT = "aspire-erp-incoming-part-statuses-updated";
export const MASTER_OPTIONS_UNAVAILABLE = "__aspire_erp_incoming_master_options_unavailable__";
export const OUTGOING_STORAGE_KEY = "aspire-erp-outgoing-customer-hardware";
export const OUTGOING_STORAGE_UNAVAILABLE = "__aspire_erp_outgoing_storage_unavailable__";
export const OUTGOING_UPDATED_EVENT = "aspire-erp-outgoing-customer-hardware-updated";

function subscribeToEvents(events: readonly string[], onChange: () => void) {
  window.addEventListener("storage", onChange);
  for (const event of events) window.addEventListener(event, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    for (const event of events) window.removeEventListener(event, onChange);
  };
}

function getSnapshot(storageKey: string, unavailableValue: string) {
  try {
    return getErpValue(storageKey) ?? "[]";
  } catch {
    return unavailableValue;
  }
}

export function subscribeToParts(onChange: () => void) {
  return subscribeToEvents([PARTS_UPDATED_EVENT], onChange);
}

export function subscribeToIncoming(onChange: () => void) {
  return subscribeToEvents([INCOMING_UPDATED_EVENT], onChange);
}

export function subscribeToOutgoing(onChange: () => void) {
  return subscribeToEvents([OUTGOING_UPDATED_EVENT], onChange);
}

export function subscribeToWarehouse(onChange: () => void) {
  return subscribeToEvents([WAREHOUSE_UPDATED_EVENT, INCOMING_UPDATED_EVENT, OUTGOING_UPDATED_EVENT], onChange);
}

export function subscribeToWarehouseLocations(onChange: () => void) {
  return subscribeToEvents([WAREHOUSE_LOCATIONS_UPDATED_EVENT], onChange);
}

export function subscribeToPartStatuses(onChange: () => void) {
  return subscribeToEvents([PART_STATUSES_UPDATED_EVENT], onChange);
}

export function getPartsSnapshot() {
  return getSnapshot(PARTS_STORAGE_KEY, PARTS_STORAGE_UNAVAILABLE);
}

export function getIncomingSnapshot() {
  return getSnapshot(INCOMING_STORAGE_KEY, INCOMING_STORAGE_UNAVAILABLE);
}

export function getWarehouseSnapshot() {
  return getSnapshot(WAREHOUSE_STORAGE_KEY, WAREHOUSE_STORAGE_UNAVAILABLE);
}

export function getWarehouseLocationsSnapshot() {
  return getSnapshot(WAREHOUSE_LOCATIONS_STORAGE_KEY, MASTER_OPTIONS_UNAVAILABLE);
}

export function getPartStatusesSnapshot() {
  return getSnapshot(PART_STATUSES_STORAGE_KEY, MASTER_OPTIONS_UNAVAILABLE);
}

export function getOutgoingSnapshot() {
  return getSnapshot(OUTGOING_STORAGE_KEY, OUTGOING_STORAGE_UNAVAILABLE);
}

export function getServerSnapshot() {
  return null;
}

export function readIncomingMaterials() {
  return getErpValue(INCOMING_STORAGE_KEY) ?? "[]";
}

export function readWarehouseColumns() {
  return getErpValue(WAREHOUSE_STORAGE_KEY) ?? "[]";
}

export function readOutgoingShipments() {
  return getErpValue(OUTGOING_STORAGE_KEY) ?? "[]";
}

export function readWarehouseLocations() {
  return getErpValue(WAREHOUSE_LOCATIONS_STORAGE_KEY) ?? "[]";
}

export function readPartStatuses() {
  return getErpValue(PART_STATUSES_STORAGE_KEY) ?? "[]";
}

export async function saveIncomingMaterials(materialsJson: string) {
  await setErpValue(INCOMING_STORAGE_KEY, materialsJson);
  window.dispatchEvent(new Event(INCOMING_UPDATED_EVENT));
}

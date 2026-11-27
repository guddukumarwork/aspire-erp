"use client";

import { useSyncExternalStore } from "react";
import {
  getIncomingSnapshot,
  getOutgoingSnapshot,
  getPartStatusesSnapshot,
  getPartsSnapshot,
  getServerSnapshot,
  getWarehouseLocationsSnapshot,
  getWarehouseSnapshot,
  subscribeToIncoming,
  subscribeToPartStatuses,
  subscribeToParts,
  subscribeToWarehouse,
  subscribeToWarehouseLocations,
} from "../services/material-api";

export function useIncomingMaterialData() {
  const partsSnapshot = useSyncExternalStore(subscribeToParts, getPartsSnapshot, getServerSnapshot);
  const incomingSnapshot = useSyncExternalStore(subscribeToIncoming, getIncomingSnapshot, getServerSnapshot);
  const warehouseSnapshot = useSyncExternalStore(subscribeToWarehouse, getWarehouseSnapshot, getServerSnapshot);
  const outgoingSnapshot = useSyncExternalStore(subscribeToWarehouse, getOutgoingSnapshot, getServerSnapshot);
  const warehouseLocationsSnapshot = useSyncExternalStore(
    subscribeToWarehouseLocations,
    getWarehouseLocationsSnapshot,
    getServerSnapshot,
  );
  const partStatusesSnapshot = useSyncExternalStore(
    subscribeToPartStatuses,
    getPartStatusesSnapshot,
    getServerSnapshot,
  );

  return {
    partsSnapshot,
    incomingSnapshot,
    warehouseSnapshot,
    outgoingSnapshot,
    warehouseLocationsSnapshot,
    partStatusesSnapshot,
  };
}

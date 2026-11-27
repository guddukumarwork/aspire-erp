export type Part = {
  id: string;
  customerName: string;
  assetOwnerName: string;
  hardwareCategory: string;
  inventoryCategory?: string;
  itemName: string;
  itemDescription: string;
  partNo: string;
  orderingPartNo?: string;
};

export type IncomingMaterial = {
  id: string;
  partId: string;
  partNo: string;
  customerName: string;
  assetOwnerName: string;
  hardwareCategory: string;
  inventoryCategory: string;
  itemName: string;
  itemDescription: string;
  orderingPartNo: string;
  recvFrom: string;
  recvDate: string;
  inwDcNo: string;
  inwDcDate: string;
  inwCourier: string;
  inwAwbNo: string;
  inwPartStatus: string;
  inwTicketNo: string;
  project: string;
  whLoc: string;
  qty: number;
  binLoc: string;
  rate: number;
  serialNumbers?: string[];
  binColumn?: string;
  binRow?: number;
};

export type WarehouseColumn = {
  id: string;
  column: string;
  rows: number;
  maxCapacity: number;
};

export type SerialShipment = {
  serialNumbers: string[];
};

export function isMasterOptionList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string" && item.trim().length > 0);
}

export function isPart(value: unknown): value is Part {
  if (!value || typeof value !== "object") return false;
  const part = value as Record<string, unknown>;
  return typeof part.id === "string"
    && typeof part.customerName === "string"
    && typeof part.assetOwnerName === "string"
    && typeof part.hardwareCategory === "string"
    && typeof part.itemName === "string"
    && typeof part.itemDescription === "string"
    && typeof part.partNo === "string";
}

export function isIncomingMaterial(value: unknown): value is IncomingMaterial {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return typeof item.id === "string"
    && typeof item.partId === "string"
    && typeof item.partNo === "string"
    && typeof item.customerName === "string"
    && typeof item.assetOwnerName === "string"
    && typeof item.hardwareCategory === "string"
    && typeof item.inventoryCategory === "string"
    && typeof item.itemName === "string"
    && typeof item.itemDescription === "string"
    && typeof item.orderingPartNo === "string"
    && typeof item.recvFrom === "string"
    && typeof item.recvDate === "string"
    && typeof item.inwDcNo === "string"
    && typeof item.inwDcDate === "string"
    && typeof item.inwCourier === "string"
    && typeof item.inwAwbNo === "string"
    && typeof item.inwPartStatus === "string"
    && typeof item.inwTicketNo === "string"
    && typeof item.project === "string"
    && typeof item.whLoc === "string"
    && typeof item.qty === "number"
    && Number.isFinite(item.qty)
    && typeof item.binLoc === "string"
    && typeof item.rate === "number"
    && Number.isFinite(item.rate)
    && (item.serialNumbers === undefined || (Array.isArray(item.serialNumbers) && item.serialNumbers.every((serial) => typeof serial === "string")))
    && (item.binColumn === undefined || typeof item.binColumn === "string")
    && (item.binRow === undefined || (typeof item.binRow === "number" && Number.isSafeInteger(item.binRow)));
}

export function isWarehouseColumn(value: unknown): value is WarehouseColumn {
  if (!value || typeof value !== "object") return false;
  const column = value as Record<string, unknown>;
  return typeof column.id === "string"
    && typeof column.column === "string"
    && typeof column.rows === "number"
    && Number.isSafeInteger(column.rows)
    && column.rows > 0
    && typeof column.maxCapacity === "number"
    && Number.isSafeInteger(column.maxCapacity)
    && column.maxCapacity > 0;
}

export function isSerialShipment(value: unknown): value is SerialShipment {
  if (!value || typeof value !== "object") return false;
  const shipment = value as Record<string, unknown>;
  return Array.isArray(shipment.serialNumbers) && shipment.serialNumbers.every((serial) => typeof serial === "string");
}

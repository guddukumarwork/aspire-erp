export type Part = {
  id: string;
  customerId?: string;
  customerName: string;
  assetOwnerName: string;
  hardwareCategory: string;
  productCategory?: string;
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
  serialNumbers?: string[];
  itemDescription: string;
  orderingPartNo: string;
  systemDateRecv: string;
  recvFrom: string;
  recvDate: string;
  inwDcNo: string;
  inwDcDate: string;
  inwCourier: string;
  inwAwbNo: string;
  inwPartStatus: string;
  inwTicketNo: string;
  project: string;
  prodType?: string;
  whLoc: string;
  qty: number;
  binLoc: string;
  binColumn?: string;
  trackingType: "SERIALIZED" | "QUANTITY";
  unitRate: number;
  totalAmount: number;
  stockMovement?: string;
  remarks?: string;
  createdAt: string;
  updatedAt: string;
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
    && (part.customerId === undefined || typeof part.customerId === "string")
    && typeof part.customerName === "string"
    && typeof part.assetOwnerName === "string"
    && typeof part.hardwareCategory === "string"
    && (part.productCategory === undefined || typeof part.productCategory === "string")
    && typeof part.itemName === "string"
    && typeof part.itemDescription === "string"
    && typeof part.partNo === "string";
}


export function isIncomingMaterial(value: unknown): value is IncomingMaterial {
  if (!value || typeof value !== "object") return false;

  const item = value as Record<string, unknown>;

  return (
    typeof item.id === "string" &&
    typeof item.partId === "string" &&
    typeof item.partNo === "string" &&
    typeof item.customerName === "string" &&
    typeof item.assetOwnerName === "string" &&
    typeof item.hardwareCategory === "string" &&
    typeof item.inventoryCategory === "string" &&
    typeof item.itemName === "string" &&
    typeof item.itemDescription === "string" &&
    typeof item.orderingPartNo === "string" &&

    typeof item.systemDateRecv === "string" &&
    typeof item.recvFrom === "string" &&
    typeof item.recvDate === "string" &&

    typeof item.inwDcNo === "string" &&
    typeof item.inwDcDate === "string" &&
    typeof item.inwCourier === "string" &&
    typeof item.inwAwbNo === "string" &&

    typeof item.inwPartStatus === "string" &&
    typeof item.inwTicketNo === "string" &&
    typeof item.project === "string" &&

    (item.prodType === undefined || typeof item.prodType === "string") &&

    typeof item.whLoc === "string" &&

    typeof item.qty === "number" &&
    Number.isFinite(item.qty) &&

    typeof item.binLoc === "string" &&
    (item.binColumn === undefined || typeof item.binColumn === "string") &&

    (item.trackingType === "SERIALIZED" ||
      item.trackingType === "QUANTITY") &&

    typeof item.unitRate === "number" &&
    Number.isFinite(item.unitRate) &&

    typeof item.totalAmount === "number" &&
    Number.isFinite(item.totalAmount) &&

    (item.stockMovement === undefined ||
      typeof item.stockMovement === "string") &&

    (item.remarks === undefined ||
      typeof item.remarks === "string") &&

    (item.serialNumbers === undefined ||
      (Array.isArray(item.serialNumbers) &&
        item.serialNumbers.every(
          (serial) => typeof serial === "string"
        ))) &&

    typeof item.createdAt === "string" &&
    typeof item.updatedAt === "string"
  );
}

export function normalizeIncomingMaterial(value: unknown): IncomingMaterial | null {
  if (isIncomingMaterial(value)) return value;
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const item = value as Record<string, unknown>;
  const qty = typeof item.qty === "number" && Number.isFinite(item.qty) ? item.qty : null;
  if (qty === null) return null;
  if (item.serialNumbers !== undefined
    && (!Array.isArray(item.serialNumbers) || !item.serialNumbers.every((serial) => typeof serial === "string"))) {
    return null;
  }

  const unitRate = typeof item.unitRate === "number" && Number.isFinite(item.unitRate)
    ? item.unitRate
    : typeof item.rate === "number" && Number.isFinite(item.rate)
      ? item.rate
      : 0;
  const createdAt = typeof item.createdAt === "string"
    ? item.createdAt
    : typeof item.updatedAt === "string"
      ? item.updatedAt
      : typeof item.recvDate === "string"
        ? item.recvDate
        : "";
  const updatedAt = typeof item.updatedAt === "string" ? item.updatedAt : createdAt;
  const normalized: Record<string, unknown> = {
    ...item,
    systemDateRecv: typeof item.systemDateRecv === "string" ? item.systemDateRecv : item.recvDate,
    trackingType: item.trackingType === "SERIALIZED" || item.trackingType === "QUANTITY"
      ? item.trackingType
      : Array.isArray(item.serialNumbers) && item.serialNumbers.length > 0
        ? "SERIALIZED"
        : "QUANTITY",
    unitRate,
    totalAmount: typeof item.totalAmount === "number" && Number.isFinite(item.totalAmount)
      ? item.totalAmount
      : qty * unitRate,
    createdAt,
    updatedAt,
  };

  return isIncomingMaterial(normalized) ? normalized : null;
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

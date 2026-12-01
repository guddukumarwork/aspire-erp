export type OutgoingPart = {
  id: string;
  customerName: string;
  itemName: string;
  partNo: string;
};

export type StockReceipt = {
  id: string;
  partId: string;
  partNo: string;
  itemName: string;
  recvDate: string;
  binLoc: string;
  serialNumbers?: string[];
};

export type OutgoingShipment = {
  id: string;
  customerId: string;
  customerName: string;
  partId: string;
  partNo: string;
  itemName: string;
  quantity: number;
  serialNumbers: string[];
  ticketOrProject: string;
  contactPerson: string;
  contactPhone: string;
  contactEmail: string;
  address: string;
  shippedDate: string;
};

export function isOutgoingPart(value: unknown): value is OutgoingPart {
  if (!value || typeof value !== "object") return false;
  const part = value as Record<string, unknown>;
  return typeof part.id === "string"
    && typeof part.customerName === "string"
    && typeof part.itemName === "string"
    && typeof part.partNo === "string";
}

export function isStockReceipt(value: unknown): value is StockReceipt {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.id === "string"
    && typeof record.partId === "string"
    && typeof record.partNo === "string"
    && typeof record.itemName === "string"
    && typeof record.recvDate === "string"
    && typeof record.binLoc === "string"
    && (record.serialNumbers === undefined || (Array.isArray(record.serialNumbers) && record.serialNumbers.every((serial) => typeof serial === "string")));
}

export function isOutgoingShipment(value: unknown): value is OutgoingShipment {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.id === "string"
    && typeof record.customerId === "string"
    && typeof record.customerName === "string"
    && typeof record.partId === "string"
    && typeof record.partNo === "string"
    && typeof record.itemName === "string"
    && typeof record.quantity === "number"
    && Number.isSafeInteger(record.quantity)
    && Array.isArray(record.serialNumbers)
    && record.serialNumbers.every((serial) => typeof serial === "string")
    && typeof record.ticketOrProject === "string"
    && typeof record.contactPerson === "string"
    && typeof record.contactPhone === "string"
    && typeof record.contactEmail === "string"
    && typeof record.address === "string"
    && typeof record.shippedDate === "string";
}

import type { WarehouseColumn } from "@/features/incoming-material/models/incoming-material";

export type StockReceiptPlacement = {
  binColumn?: string;
  binRow?: number;
  binLoc?: string;
  qty?: number;
  serialNumbers?: string[];
};

export type WarehouseShipment = {
  serialNumbers: string[];
};

export function isConfiguredWarehouseColumn(value: unknown): value is WarehouseColumn {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.id === "string"
    && typeof record.column === "string"
    && record.column.trim().length > 0
    && typeof record.rows === "number"
    && Number.isSafeInteger(record.rows)
    && record.rows > 0
    && typeof record.maxCapacity === "number"
    && Number.isSafeInteger(record.maxCapacity)
    && record.maxCapacity > 0;
}

export function isStockReceiptPlacement(value: unknown): value is StockReceiptPlacement {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (record.binColumn === undefined || typeof record.binColumn === "string")
    && (record.binRow === undefined || (typeof record.binRow === "number" && Number.isSafeInteger(record.binRow)))
    && (record.binLoc === undefined || typeof record.binLoc === "string")
    && (record.qty === undefined || (typeof record.qty === "number" && Number.isSafeInteger(record.qty) && record.qty >= 0))
    && (record.serialNumbers === undefined || (Array.isArray(record.serialNumbers) && record.serialNumbers.every((serial) => typeof serial === "string")));
}

export function isWarehouseShipment(value: unknown): value is WarehouseShipment {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return Array.isArray(record.serialNumbers) && record.serialNumbers.every((serial) => typeof serial === "string");
}

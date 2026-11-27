export type MasterStatus = "Active" | "Inactive";
export type ItemKind = "product" | "service";

export type ContactMaster = {
  id: string;
  kind: "customer" | "supplier";
  name: string;
  code: string;
  contactPerson: string;
  email: string;
  phone: string;
  taxNumber: string;
  address: string;
  status: MasterStatus;
};

export type ItemMaster = {
  id: string;
  kind: ItemKind;
  name: string;
  code: string;
  categoryId: string;
  unit: string;
  price: number;
  openingStock: number;
  status: MasterStatus;
};

export type CategoryMaster = {
  id: string;
  kind: "category";
  name: string;
  appliesTo: "Products" | "Services" | "Both";
  description: string;
};

export type MasterRecord = ContactMaster | ItemMaster | CategoryMaster;

export type PartMaster = {
  id: string;
  customerId?: string;
  customerName: string;
  assetOwnerName: string;
  hardwareCategory: string;
  inventoryCategory?: string;
  itemName: string;
  itemDescription: string;
  partNo: string;
  orderingPartNo?: string;
};

export type MasterOption = {
  id: string;
  name: string;
  code?: string;
  kind: "customer" | "product" | "service";
  status: MasterStatus;
  contactPerson?: string;
  email?: string;
  phone?: string;
  address?: string;
};

export type ItemOption = {
  id: string;
  name: string;
  code?: string;
  kind: ItemKind;
  status: MasterStatus;
};

export type CustomerOption = {
  id: string;
  name: string;
  kind: "customer";
  status: MasterStatus;
};

export function isMasterRecordReference(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.id === "string"
    && typeof record.kind === "string"
    && typeof record.name === "string";
}

export function isMasterRecord(value: unknown): value is MasterRecord {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  if (typeof record.id !== "string" || typeof record.name !== "string") return false;
  if (record.kind === "customer" || record.kind === "supplier") {
    return typeof record.code === "string"
      && typeof record.contactPerson === "string"
      && typeof record.email === "string"
      && typeof record.phone === "string"
      && typeof record.taxNumber === "string"
      && typeof record.address === "string"
      && (record.status === "Active" || record.status === "Inactive");
  }
  if (record.kind === "product" || record.kind === "service") {
    return typeof record.code === "string"
      && typeof record.categoryId === "string"
      && typeof record.unit === "string"
      && typeof record.price === "number"
      && Number.isFinite(record.price)
      && typeof record.openingStock === "number"
      && Number.isFinite(record.openingStock)
      && (record.status === "Active" || record.status === "Inactive");
  }
  return record.kind === "category"
    && (record.appliesTo === "Products" || record.appliesTo === "Services" || record.appliesTo === "Both")
    && typeof record.description === "string";
}

export function isPartMaster(value: unknown): value is PartMaster {
  if (!value || typeof value !== "object") return false;
  const part = value as Record<string, unknown>;
  return typeof part.id === "string"
    && (part.customerId === undefined || typeof part.customerId === "string")
    && typeof part.customerName === "string"
    && typeof part.assetOwnerName === "string"
    && typeof part.hardwareCategory === "string"
    && typeof part.itemName === "string"
    && typeof part.itemDescription === "string"
    && typeof part.partNo === "string"
    && (part.orderingPartNo === undefined || typeof part.orderingPartNo === "string");
}

export function isMasterOption(value: unknown): value is MasterOption {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.id === "string"
    && typeof record.name === "string"
    && (record.kind === "customer" || record.kind === "product" || record.kind === "service")
    && (record.status === "Active" || record.status === "Inactive")
    && (record.code === undefined || typeof record.code === "string")
    && (record.contactPerson === undefined || typeof record.contactPerson === "string")
    && (record.email === undefined || typeof record.email === "string")
    && (record.phone === undefined || typeof record.phone === "string")
    && (record.address === undefined || typeof record.address === "string");
}

export function isItemOption(value: unknown): value is ItemOption {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.id === "string"
    && typeof record.name === "string"
    && (record.kind === "product" || record.kind === "service")
    && (record.status === "Active" || record.status === "Inactive")
    && (record.code === undefined || typeof record.code === "string");
}

export function isCustomerOption(value: unknown): value is CustomerOption {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.id === "string"
    && typeof record.name === "string"
    && record.kind === "customer"
    && (record.status === "Active" || record.status === "Inactive");
}

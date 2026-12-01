export type OutgoingMaterialItem = {
  partId: string;
  partNo: string;
  orderingPartNo: string;
  itemName: string;
  itemDescription: string;
  inventoryCategory: string;
  hardwareCategory: string;
  inwardId: string;
  inwardTicketNo: string;
  ticketNo?: string;
  quantity: number;
  serialNumbers: string[];
  rate: number;
  amount: number;
  remarks: string;
};

export type OutgoingMaterial = {
  id: string;
  outgoingTicketNo: string;
  customerId?: string;
  customerName?: string;
  assetOwnerName?: string;
  project: string;
  issueDate: string;
  issuedTo: string;
  contactNumber: string;
  gstNumber?: string;
  dcNo: string;
  dcDate: string;
  courier: string;
  awb: string;
  totalItems: number;
  totalQuantity: number;
  totalAmount: number;
  remarks: string;
  items: OutgoingMaterialItem[];
  createdBy: string;
  locationId: string;
  createdAt: string;
  updatedAt: string;
  address?: string;
  numberOfBoxes?: number;
  weightKg?: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isOutgoingMaterialItem(value: unknown): value is OutgoingMaterialItem {
  if (!isRecord(value)) return false;
  return typeof value.partId === "string"
    && typeof value.partNo === "string"
    && typeof value.orderingPartNo === "string"
    && typeof value.itemName === "string"
    && typeof value.itemDescription === "string"
    && typeof value.inventoryCategory === "string"
    && typeof value.hardwareCategory === "string"
    && typeof value.inwardId === "string"
    && typeof value.inwardTicketNo === "string"
    && (value.ticketNo === undefined || typeof value.ticketNo === "string")
    && typeof value.quantity === "number"
    && Number.isSafeInteger(value.quantity)
    && value.quantity > 0
    && Array.isArray(value.serialNumbers)
    && value.serialNumbers.every((serial) => typeof serial === "string")
    && typeof value.rate === "number"
    && Number.isFinite(value.rate)
    && value.rate >= 0
    && typeof value.amount === "number"
    && Number.isFinite(value.amount)
    && typeof value.remarks === "string";
}

export function isOutgoingMaterial(value: unknown): value is OutgoingMaterial {
  if (!isRecord(value)) return false;
  return typeof value.id === "string"
    && typeof value.outgoingTicketNo === "string"
    && (value.customerId === undefined || typeof value.customerId === "string")
    && (value.customerName === undefined || typeof value.customerName === "string")
    && (value.assetOwnerName === undefined || typeof value.assetOwnerName === "string")
    && typeof value.project === "string"
    && typeof value.issueDate === "string"
    && typeof value.issuedTo === "string"
    && typeof value.contactNumber === "string"
    && (value.gstNumber === undefined || typeof value.gstNumber === "string")
    && typeof value.dcNo === "string"
    && typeof value.dcDate === "string"
    && typeof value.courier === "string"
    && typeof value.awb === "string"
    && typeof value.totalItems === "number"
    && Number.isSafeInteger(value.totalItems)
    && value.totalItems >= 0
    && typeof value.totalQuantity === "number"
    && Number.isSafeInteger(value.totalQuantity)
    && value.totalQuantity >= 0
    && typeof value.totalAmount === "number"
    && Number.isFinite(value.totalAmount)
    && typeof value.remarks === "string"
    && Array.isArray(value.items)
    && value.items.every(isOutgoingMaterialItem)
    && typeof value.createdBy === "string"
    && typeof value.locationId === "string"
    && typeof value.createdAt === "string"
    && typeof value.updatedAt === "string"
    && (value.address === undefined || typeof value.address === "string")
    && (value.numberOfBoxes === undefined
      || (typeof value.numberOfBoxes === "number" && Number.isSafeInteger(value.numberOfBoxes) && value.numberOfBoxes > 0))
    && (value.weightKg === undefined
      || (typeof value.weightKg === "number" && Number.isFinite(value.weightKg) && value.weightKg > 0));
}

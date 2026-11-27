export type DeliveryRecord = {
  id: string;
  itemId: string;
  itemName: string;
  courier: string;
  awbNumber: string;
  senderName: string;
  shippedDate: string;
  deliveryDate: string;
};

export function isDeliveryRecord(value: unknown): value is DeliveryRecord {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.id === "string"
    && typeof record.itemId === "string"
    && typeof record.itemName === "string"
    && typeof record.courier === "string"
    && typeof record.awbNumber === "string"
    && typeof record.senderName === "string"
    && typeof record.shippedDate === "string"
    && typeof record.deliveryDate === "string";
}

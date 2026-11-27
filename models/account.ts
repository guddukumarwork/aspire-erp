export type EntryType = "income" | "expense";
export type EntryStatus = "Paid" | "Pending";

export type Entry = {
  id: string;
  type: EntryType;
  description: string;
  category: string;
  party: string;
  date: string;
  method: string;
  status: EntryStatus;
  amount: number;
};

export type EntryDraft = Omit<Entry, "id">;

export function isAccountEntry(value: unknown): value is Entry {
  if (!value || typeof value !== "object") return false;
  const entry = value as Record<string, unknown>;
  return typeof entry.id === "string"
    && (entry.type === "income" || entry.type === "expense")
    && typeof entry.description === "string"
    && typeof entry.category === "string"
    && typeof entry.party === "string"
    && typeof entry.date === "string"
    && typeof entry.method === "string"
    && (entry.status === "Paid" || entry.status === "Pending")
    && typeof entry.amount === "number"
    && Number.isFinite(entry.amount)
    && entry.amount > 0;
}

export function parseAccountEntries(snapshot: string): Entry[] {
  const parsed: unknown = JSON.parse(snapshot);
  if (!Array.isArray(parsed) || !parsed.every(isAccountEntry)) {
    throw new Error("Invalid saved account entries");
  }
  return parsed;
}

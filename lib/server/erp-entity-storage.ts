import { ObjectId, type Db, type Document } from "mongodb";
import type { ErpStorageKey } from "@/lib/utils/erp-storage";

type EntityRow = Document & { _id: ObjectId | string; entityKey?: string; scope: string; recordOrder: number; createAt?: string; updateAt?: string };
type EntityTable = { name: string; records: unknown[] };

const prefix = "aspire-erp-";
const collectionNameOverrides: Partial<Record<ErpStorageKey, string>> = {
  "aspire-erp-part-asset-owners": "part_asset_owners",
  "aspire-erp-part-hardware-categories": "part_hardware_categories",
  "aspire-erp-part-inventory-categories": "part_inventory_categories",
  "aspire-erp-part-item-names": "part_item_names",
  "aspire-erp-part-ordering-part-numbers": "ordering_part_numbers",
  "aspire-erp-part-part-numbers": "part_numbers",
  "aspire-erp-warehouse-columns": "warehouse_bin",
  "aspire-erp-incoming-part-statuses": "incoming_part_status",
  "aspire-erp-user-departments": "departments",
  "aspire-erp-user-designations": "designations",
  "aspire-erp-user-office-locations": "office_locations",
};
const renamedCollectionSources: Partial<Record<ErpStorageKey, string>> = {
  "aspire-erp-part-asset-owners": "erp_part_asset_owners",
  "aspire-erp-part-hardware-categories": "erp_part_hardware_categories",
  "aspire-erp-part-inventory-categories": "erp_part_inventory_categories",
  "aspire-erp-part-item-names": "erp_part_item_names",
  "aspire-erp-part-ordering-part-numbers": "erp_part_ordering_part_numbers",
  "aspire-erp-part-part-numbers": "erp_part_part_numbers",
  "aspire-erp-warehouse-columns": "erp_warehouse_columns",
  "aspire-erp-incoming-part-statuses": "erp_incoming_part_statuses",
  "aspire-erp-user-departments": "erp_user_departments",
  "aspire-erp-user-designations": "erp_user_designations",
  "aspire-erp-user-office-locations": "erp_user_office_locations",
};
const timestampedTables = new Set([
  "erp_customers", "warehouse_bin", "incoming_part_status", "erp_parts",
  "departments", "designations", "office_locations",
  "part_asset_owners", "part_hardware_categories", "part_inventory_categories",
  "part_item_names", "ordering_part_numbers", "part_numbers",
  "erp_product_categories", "erp_project_names",
]);
const idOnlyTables = new Set(["erp_customers", "erp_parts", "warehouse_bin"]);

function getTables(key: ErpStorageKey, value: unknown): EntityTable[] {
  if (key === "aspire-erp-master-records") {
    if (!Array.isArray(value)) throw new Error("Master data must be an array.");
    const buckets = new Map<string, unknown[]>([
      ["erp_customers", []], ["erp_items", []],
    ]);
    for (const record of value) {
      if (!record || typeof record !== "object" || Array.isArray(record)) throw new Error("Master data contains an invalid record.");
      const kind = (record as { kind?: unknown }).kind;
      if (kind === "supplier" || kind === "category") continue;
      const table = kind === "customer" ? "erp_customers"
        : kind === "product" || kind === "service" ? "erp_items" : null;
      if (!table) throw new Error("Master data contains an unknown entity.");
      if (table === "erp_items") {
        const item = { ...(record as Record<string, unknown>) };
        delete item.categoryId;
        buckets.get(table)?.push(item);
      } else {
        buckets.get(table)?.push(record);
      }
    }
    return [...buckets].map(([name, records]) => ({ name, records }));
  }

  if (key === "aspire-erp-people-data") {
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("People data must be an object.");
    const data = value as Record<string, unknown>;
    return [
      { name: "erp_employees", records: asArray(data.employees) },
      { name: "erp_attendance", records: asArray(data.attendance) },
      { name: "erp_leave_requests", records: asArray(data.leaveRequests) },
      { name: "erp_company_events", records: asArray(data.events) },
      { name: "erp_people_metadata", records: [{ id: "metadata", demo: data.demo === true }] },
    ];
  }

  const collectionName = collectionNameOverrides[key] ?? `erp_${key.slice(prefix.length).replace(/-/g, "_")}`;
  return [{ name: collectionName, records: Array.isArray(value) ? value : [value] }];
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function getIdentityFilter(scope: string, record: unknown, index: number, tableName: string): Document {
  if (typeof record === "string") return { scope, value: record };
  if (record && typeof record === "object" && !Array.isArray(record)) {
    const data = record as Record<string, unknown>;
    if (idOnlyTables.has(tableName) && typeof data.id === "string" && ObjectId.isValid(data.id)) {
      return { scope, _id: new ObjectId(data.id) };
    }
    if (typeof data.id === "string" && data.id) return { scope, id: data.id };
    if (typeof data.employeeId === "string" && typeof data.date === "string") {
      return { scope, employeeId: data.employeeId, date: data.date };
    }
    if (typeof data.name === "string") return { scope, name: data.name };
  }
  return { scope, recordOrder: index };
}

function rowFromRecord(scope: string, record: unknown, index: number, tableName: string, previous?: EntityRow): EntityRow {
  const recordObject = record && typeof record === "object" && !Array.isArray(record)
    ? record as Record<string, unknown>
    : null;
  const providedObjectId = idOnlyTables.has(tableName) && typeof recordObject?.id === "string" && ObjectId.isValid(recordObject.id)
    ? new ObjectId(recordObject.id)
    : null;
  const _id = providedObjectId ?? (previous?._id instanceof ObjectId ? previous._id : new ObjectId());
  if (typeof record === "string") {
    const row: EntityRow = { _id, scope, recordOrder: index, value: record };
    if (timestampedTables.has(tableName)) {
      const now = indiaTimestamp();
      row.createAt = timestampOrNow(previous?.createAt, now);
      row.updateAt = previous?.value === record ? timestampOrNow(previous.updateAt, now) : now;
    }
    return row;
  }
  if (!record || typeof record !== "object" || Array.isArray(record)) {
    return { _id, scope, recordOrder: index, value: record };
  }
  const fields: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    if ((key !== "id" || !idOnlyTables.has(tableName))
      && key !== "recordId" && key !== "entityKey" && key !== "recordOrder" && key !== "createAt" && key !== "updateAt") {
      fields[key] = value;
    }
  }
  const row: EntityRow = { ...fields, _id, scope, recordOrder: index };
  if (timestampedTables.has(tableName)) {
    const now = indiaTimestamp();
    const changed = !previous || JSON.stringify(stripStorageFields(previous)) !== JSON.stringify(fields);
    const existing = record as Record<string, unknown>;
    row.createAt = timestampOrNow(previous?.createAt ?? existing.createAt, now);
    row.updateAt = changed ? timestampOrNow(existing.updateAt, now) : timestampOrNow(previous?.updateAt, now);
  }
  return row;
}

function stripStorageFields(row: EntityRow) {
  const record: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (key !== "_id" && key !== "entityKey" && key !== "scope" && key !== "recordOrder" && key !== "createAt" && key !== "updateAt") record[key] = value;
  }
  return record;
}

function timestampOrNow(value: unknown, fallback: string) {
  if (value instanceof Date) return indiaTimestamp(value);
  if (typeof value === "string" && Number.isFinite(Date.parse(value))) return indiaTimestamp(new Date(value));
  return fallback;
}

function indiaTimestamp(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? "00";
  return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}:${part("second")}.${String(date.getMilliseconds()).padStart(3, "0")}+05:30`;
}

function recordFromRow(row: EntityRow, tableName: string): unknown {
  const record = stripStorageFields(row);
  if ("value" in record && (typeof record.value === "string" || Object.keys(record).length === 1)) return record.value;
  if (idOnlyTables.has(tableName) && row._id instanceof ObjectId) record.id = row._id.toHexString();
  if (typeof record.id !== "string" && typeof row.entityKey === "string"
    && (typeof record.employeeId !== "string" || typeof record.date !== "string")) record.id = row.entityKey;
  if (row.createAt) record.createAt = row.createAt;
  if (row.updateAt) record.updateAt = row.updateAt;
  return record;
}

export async function writeEntityTables(database: Db, scope: string, key: ErpStorageKey, serialized: string) {
  const parsed: unknown = JSON.parse(serialized);
  for (const table of getTables(key, parsed)) {
    const collection = database.collection<EntityRow>(table.name);
    await collection.createIndex({ scope: 1 }, { name: `${table.name}_scope_index` });
    const indexes = await collection.listIndexes().toArray();
    for (const index of indexes) {
      if (index.name !== "_id_" && ("recordId" in index.key || "entityKey" in index.key)) await collection.dropIndex(index.name);
    }
    const rows = await Promise.all(table.records.map(async (record, index) => {
      const previous = await collection.findOne(getIdentityFilter(scope, record, index, table.name)) ?? undefined;
      return rowFromRecord(scope, record, index, table.name, previous);
    }));
    if (rows.length) {
      await collection.bulkWrite(rows.map((row) => ({
        replaceOne: {
          filter: { _id: row._id, scope },
          replacement: row,
          upsert: true,
        },
      })));
      await collection.deleteMany({ scope, _id: { $nin: rows.map((row) => row._id) } });
    } else {
      await collection.deleteMany({ scope });
    }
  }
}

export async function readEntityTables(database: Db, scope: string, key: ErpStorageKey): Promise<string> {
  if (key === "aspire-erp-master-records") {
    await database.dropCollection("erp_suppliers");
    await database.dropCollection("erp_categories");
    await database.collection("erp_items").updateMany(
      { categoryId: { $exists: true } },
      { $unset: { categoryId: "" } },
    );
  }
  await migrateRenamedCollection(database, scope, key);
  await migrateDuplicateIdColumns(database, scope, key);
  await migrateLegacyEntitySchema(database, scope, key);
  const tables = getTables(key, key === "aspire-erp-people-data" ? { employees: [], attendance: [], leaveRequests: [], events: [] } : []);
  const loaded = new Map<string, unknown[]>();
  for (const table of tables) {
    const rows = await database.collection<EntityRow>(table.name).find({ scope }).sort({ recordOrder: 1 }).toArray();
    loaded.set(table.name, rows.map((row) => recordFromRow(row, table.name)));
  }

  if (key === "aspire-erp-master-records") {
    return JSON.stringify(["erp_customers", "erp_items"].flatMap((name) => loaded.get(name) ?? []));
  }
  if (key === "aspire-erp-people-data") {
    const metadata = loaded.get("erp_people_metadata")?.[0] as { demo?: unknown } | undefined;
    return JSON.stringify({
      employees: loaded.get("erp_employees") ?? [],
      attendance: loaded.get("erp_attendance") ?? [],
      leaveRequests: loaded.get("erp_leave_requests") ?? [],
      events: loaded.get("erp_company_events") ?? [],
      ...(metadata?.demo === true ? { demo: true } : {}),
    });
  }
  return JSON.stringify(loaded.get(tables[0]?.name ?? "") ?? []);
}

async function migrateLegacyEntitySchema(database: Db, scope: string, key: ErpStorageKey) {
  const tables = getTables(key, key === "aspire-erp-people-data" ? { employees: [], attendance: [], leaveRequests: [], events: [] } : []);
  const loaded = new Map<string, unknown[]>();
  let requiresMigration = false;
  for (const table of tables) {
    const rows = await database.collection<EntityRow>(table.name).find({ scope }).sort({ recordOrder: 1 }).toArray();
    if (rows.some((row) => !(row._id instanceof ObjectId) || "recordId" in row || "entityKey" in row
      || (idOnlyTables.has(table.name) && "id" in row))) requiresMigration = true;
    loaded.set(table.name, rows.map((row) => row._id instanceof ObjectId && !("recordId" in row) && !("entityKey" in row)
      && !(idOnlyTables.has(table.name) && "id" in row)
      ? recordFromRow(row, table.name)
      : recordFromLegacyRow(row)));
  }
  if (!requiresMigration) return;

  let migratedValue: unknown;
  if (key === "aspire-erp-master-records") {
    migratedValue = ["erp_customers", "erp_items"].flatMap((name) => loaded.get(name) ?? []);
  } else if (key === "aspire-erp-people-data") {
    const metadata = loaded.get("erp_people_metadata")?.[0] as { demo?: unknown } | undefined;
    migratedValue = {
      employees: loaded.get("erp_employees") ?? [],
      attendance: loaded.get("erp_attendance") ?? [],
      leaveRequests: loaded.get("erp_leave_requests") ?? [],
      events: loaded.get("erp_company_events") ?? [],
      ...(metadata?.demo === true ? { demo: true } : {}),
    };
  } else {
    migratedValue = loaded.get(tables[0]?.name ?? "") ?? [];
  }
  await writeEntityTables(database, scope, key, JSON.stringify(migratedValue));
}

async function migrateDuplicateIdColumns(database: Db, scope: string, key: ErpStorageKey) {
  const tableName = key === "aspire-erp-master-records" ? "erp_customers"
    : key === "aspire-erp-parts" ? "erp_parts"
      : key === "aspire-erp-warehouse-columns" ? "warehouse_bin" : null;
  if (!tableName) return;

  const collection = database.collection<EntityRow>(tableName);
  const rows = await collection.find({ scope }).toArray();
  const idMap = new Map<string, string>();
  for (const row of rows) {
    const oldId = typeof row.id === "string" ? row.id
      : typeof row.recordId === "string" ? row.recordId
        : typeof row.entityKey === "string" ? row.entityKey
          : typeof row._id === "string" && row._id.includes("|")
            ? decodeURIComponent(row._id.slice(row._id.indexOf("|") + 1)) : null;
    const needsCleanup = oldId !== null || !(row._id instanceof ObjectId)
      || "recordId" in row || "entityKey" in row;
    if (!needsCleanup) continue;
    const objectId = row._id instanceof ObjectId ? row._id : oldId && ObjectId.isValid(oldId) ? new ObjectId(oldId) : new ObjectId();
    if (!(row._id instanceof ObjectId)) {
      const replacement: EntityRow = { ...row, _id: objectId };
      delete replacement.id;
      delete replacement.recordId;
      delete replacement.entityKey;
      await collection.insertOne(replacement);
      await collection.deleteOne({ _id: row._id, scope });
    } else {
      await collection.updateOne(
        { _id: row._id, scope },
        { $unset: { id: "", recordId: "", entityKey: "" } },
      );
    }
    if (oldId) idMap.set(oldId, objectId.toHexString());
  }

  const indexes = await collection.listIndexes().toArray();
  for (const index of indexes) {
    if (index.name !== "_id_" && ("recordId" in index.key || "entityKey" in index.key)) await collection.dropIndex(index.name);
  }

  if (idMap.size === 0) return;
  const references = key === "aspire-erp-master-records"
    ? [{ collection: "erp_parts", field: "customerId" }, { collection: "erp_outgoing_customer_hardware", field: "customerId" }]
    : key === "aspire-erp-parts"
      ? [{ collection: "erp_incoming_material", field: "partId" }, { collection: "erp_outgoing_customer_hardware", field: "partId" }]
      : [];
  for (const reference of references) {
    const target = database.collection(reference.collection);
    for (const [oldId, newId] of idMap) {
      await target.updateMany({ scope, [reference.field]: oldId }, { $set: { [reference.field]: newId } });
    }
  }
}

async function migrateRenamedCollection(database: Db, scope: string, key: ErpStorageKey) {
  const oldName = renamedCollectionSources[key];
  const newTable = getTables(key, key === "aspire-erp-people-data" ? { employees: [], attendance: [], leaveRequests: [], events: [] } : [])[0];
  if (!oldName || !newTable) return;

  const destination = database.collection<EntityRow>(newTable.name);
  const source = database.collection<EntityRow>(oldName);
  if (await destination.countDocuments({ scope }) > 0) return;
  const oldRows = await source.find({ scope }).sort({ recordOrder: 1 }).toArray();
  if (!oldRows.length) return;
  const oldValue = oldRows.map(recordFromLegacyRow);
  await writeEntityTables(database, scope, key, JSON.stringify(oldValue));
  await source.deleteMany({ scope });
  if (await source.countDocuments({}) === 0) await source.drop();
}

function recordFromLegacyRow(row: EntityRow): unknown {
  const record: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (key !== "_id" && key !== "scope" && key !== "entityKey" && key !== "recordId" && key !== "recordOrder") record[key] = value;
  }
  if ("value" in record && (typeof record.value === "string" || Object.keys(record).length === 1)) return record.value;
  if ((typeof record.employeeId !== "string" || typeof record.date !== "string") && typeof record.id !== "string") {
    if (typeof row.recordId === "string") record.id = row.recordId;
    else if (typeof row.entityKey === "string") record.id = row.entityKey;
    else if (typeof row._id === "string" && row._id.includes("|")) {
      record.id = decodeURIComponent(row._id.slice(row._id.indexOf("|") + 1));
    }
  }
  return record;
}

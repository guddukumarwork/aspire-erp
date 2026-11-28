import {
  hasUserPermission,
  type PermissionAction,
  type PermissionModuleId,
} from "@/constants/module-permissions";
import type { User } from "@/models/users";
import type { ErpStorageKey } from "@/lib/utils/erp-storage";

type StoragePermissionRule = {
  readModules: readonly PermissionModuleId[];
  writeModules: readonly PermissionModuleId[];
};

export type ErpWriteRequirement = {
  module: PermissionModuleId;
  action: PermissionAction;
};

const storagePermissionRules: Record<ErpStorageKey, StoragePermissionRule> = {
  "aspire-erp-master-records": {
    readModules: ["customers", "master-items", "parts", "incoming-from-ir", "incoming-material", "outgoing-customer-hardware", "shipment-details", "delivery-details"],
    writeModules: [],
  },
  "aspire-erp-parts": {
    readModules: ["parts", "incoming-material", "outgoing-customer-hardware", "shipment-details"],
    writeModules: ["parts"],
  },
  "aspire-erp-resources": {
    readModules: ["resources", "incoming-from-ir"],
    writeModules: ["resources"],
  },
  "aspire-erp-warehouse-columns": {
    readModules: ["warehouse-columns", "incoming-material"],
    writeModules: ["warehouse-columns"],
  },
  "aspire-erp-incoming-material": {
    readModules: ["incoming-material", "outgoing-customer-hardware", "warehouse-columns", "shipment-details"],
    writeModules: ["incoming-material"],
  },
  "aspire-erp-incoming-warehouse-locations": {
    readModules: ["incoming-material"],
    writeModules: [],
  },
  "aspire-erp-incoming-part-statuses": {
    readModules: ["incoming-part-statuses", "incoming-material"],
    writeModules: ["incoming-part-statuses"],
  },
  "aspire-erp-outgoing-customer-hardware": {
    readModules: ["outgoing-customer-hardware", "incoming-material", "warehouse-columns", "shipment-details"],
    writeModules: ["outgoing-customer-hardware"],
  },
  "aspire-erp-delivery-details": {
    readModules: ["delivery-details"],
    writeModules: ["delivery-details"],
  },
  "aspire-erp-people-data": {
    readModules: ["people"],
    writeModules: ["people"],
  },
  "aspire-erp-account-entries": {
    readModules: ["accounts"],
    writeModules: ["accounts"],
  },
  "aspire-erp-part-asset-owners": {
    readModules: ["asset-owners", "parts", "incoming-material", "outgoing-customer-hardware"],
    writeModules: ["asset-owners"],
  },
  "aspire-erp-product-categories": {
    readModules: ["product-categories", "master-items", "parts"],
    writeModules: ["product-categories"],
  },
  "aspire-erp-project-names": {
    readModules: ["project-names", "incoming-material", "outgoing-customer-hardware"],
    writeModules: ["project-names"],
  },
  "aspire-erp-part-hardware-categories": {
    readModules: ["hardware-categories", "parts", "incoming-material", "outgoing-customer-hardware"],
    writeModules: ["hardware-categories"],
  },
  "aspire-erp-part-item-names": {
    readModules: ["item-names", "parts", "incoming-material", "outgoing-customer-hardware"],
    writeModules: ["item-names"],
  },
  "aspire-erp-part-inventory-categories": {
    readModules: ["inventory-categories", "parts", "incoming-material", "outgoing-customer-hardware"],
    writeModules: ["inventory-categories"],
  },
  "aspire-erp-part-part-numbers": {
    readModules: ["parts"],
    writeModules: ["parts"],
  },
  "aspire-erp-part-ordering-part-numbers": {
    readModules: ["parts"],
    writeModules: ["parts"],
  },
  "aspire-erp-user-departments": {
    readModules: ["departments"],
    writeModules: ["departments"],
  },
  "aspire-erp-user-designations": {
    readModules: ["designations"],
    writeModules: ["designations"],
  },
  "aspire-erp-user-office-locations": {
    readModules: ["office-locations"],
    writeModules: ["office-locations"],
  },
};

const emptyValues = new Set<ErpStorageKey>([
  "aspire-erp-master-records",
  "aspire-erp-parts",
  "aspire-erp-resources",
  "aspire-erp-warehouse-columns",
  "aspire-erp-incoming-material",
  "aspire-erp-incoming-warehouse-locations",
  "aspire-erp-incoming-part-statuses",
  "aspire-erp-outgoing-customer-hardware",
  "aspire-erp-delivery-details",
  "aspire-erp-account-entries",
  "aspire-erp-part-asset-owners",
  "aspire-erp-product-categories",
  "aspire-erp-project-names",
  "aspire-erp-part-hardware-categories",
  "aspire-erp-part-item-names",
  "aspire-erp-part-inventory-categories",
  "aspire-erp-part-part-numbers",
  "aspire-erp-part-ordering-part-numbers",
  "aspire-erp-user-departments",
  "aspire-erp-user-designations",
  "aspire-erp-user-office-locations",
]);

export function canReadErpKey(user: User, key: ErpStorageKey) {
  return storagePermissionRules[key].readModules.some((moduleId) =>
    hasUserPermission(user.role, user.permissions, moduleId, "view"),
  );
}

export function filterErpValueForRead(user: User, key: ErpStorageKey, value: string): string | null {
  if (!canReadErpKey(user, key)) return null;
  if (key !== "aspire-erp-master-records" || user.role === "Super Admin") return value;
  try {
    const records: unknown = JSON.parse(value);
    if (!Array.isArray(records)) throw new Error("Master data must be an array.");
    return JSON.stringify(records.filter((record) => canReadMasterRecord(user, record)));
  } catch {
    throw new Error("Master data could not be filtered safely.");
  }
}

export function prepareErpValueForWrite(
  user: User,
  key: ErpStorageKey,
  currentValue: string | undefined,
  requestedValue: string,
): { allowed: boolean; value: string; changed: boolean } {
  if (key === "aspire-erp-master-records") {
    return prepareMasterRecordsWrite(user, currentValue, requestedValue);
  }

  const operations = getChangedOperations(currentValue, requestedValue, key);
  const modules = storagePermissionRules[key].writeModules;
  const allowed = user.role === "Super Admin" || operations.every((action) => modules.some((moduleId) =>
    hasUserPermission(user.role, user.permissions, moduleId, action),
  ));
  return { allowed, value: requestedValue, changed: operations.length > 0 };
}

function getChangedOperations(currentValue: string | undefined, nextValue: string, key: ErpStorageKey) {
  let current: unknown;
  let next: unknown;
  try {
    next = JSON.parse(nextValue);
    current = currentValue === undefined ? (emptyValues.has(key) ? [] : {}) : JSON.parse(currentValue);
  } catch {
    throw new Error("ERP data could not be compared safely.");
  }
  const operations = new Set<PermissionAction>();
  collectChangedOperations(current, next, operations, currentValue === undefined);
  return [...operations];
}

function collectChangedOperations(current: unknown, next: unknown, operations: Set<PermissionAction>, isNewDocument: boolean) {
  if (isDeepEqual(current, next)) return;

  if (Array.isArray(current) && Array.isArray(next)) {
    const currentItems = new Map(current.map((item) => [getIdentity(item), item]));
    const nextItems = new Map(next.map((item) => [getIdentity(item), item]));
    for (const [identity, item] of currentItems) {
      if (!nextItems.has(identity)) {
        operations.add("delete");
      } else if (!isDeepEqual(item, nextItems.get(identity))) {
        operations.add("edit");
      }
    }
    for (const identity of nextItems.keys()) {
      if (!currentItems.has(identity)) operations.add("add");
    }
    if (operations.size === 0) operations.add("edit");
    return;
  }

  if (isRecord(current) && isRecord(next)) {
    for (const key of new Set([...Object.keys(current), ...Object.keys(next)])) {
      const currentValue = current[key];
      const nextValue = next[key];
      if (currentValue === undefined && nextValue !== undefined) {
        if (Array.isArray(nextValue)) {
          collectChangedOperations([], nextValue, operations, isNewDocument);
        } else if (isRecord(nextValue)) {
          collectChangedOperations({}, nextValue, operations, isNewDocument);
        } else {
          operations.add(isNewDocument ? "add" : "edit");
        }
      } else if (nextValue === undefined && currentValue !== undefined) {
        operations.add("edit");
      } else {
        collectChangedOperations(currentValue, nextValue, operations, false);
      }
    }
    return;
  }

  operations.add(isNewDocument ? "add" : "edit");
}

function prepareMasterRecordsWrite(user: User, currentValue: string | undefined, requestedValue: string) {
  let currentRecords: unknown;
  let requestedRecords: unknown;
  try {
    currentRecords = currentValue === undefined ? [] : JSON.parse(currentValue);
    requestedRecords = JSON.parse(requestedValue);
  } catch {
    throw new Error("Master data could not be compared safely.");
  }
  if (!Array.isArray(currentRecords) || !Array.isArray(requestedRecords)) {
    throw new Error("Master data must be an array.");
  }
  if (!requestedRecords.every((record) => getMasterRecordModule(record) !== null)) {
    return { allowed: false, value: currentValue ?? "[]", changed: false };
  }
  if (user.role === "Super Admin") {
    return {
      allowed: true,
      value: requestedValue,
      changed: !isDeepEqual(currentRecords, requestedRecords),
    };
  }

  const currentById = new Map(currentRecords.filter(isRecordWithId).map((record) => [record.id, record]));
  const requestedById = new Map(requestedRecords.filter(isRecordWithId).map((record) => [record.id, record]));
  if (currentById.size !== currentRecords.length || requestedById.size !== requestedRecords.length) {
    throw new Error("Master records must have valid identifiers.");
  }

  const mergedRecords = new Map(currentById);
  let allowed = true;
  for (const [id, requestedRecord] of requestedById) {
    const currentRecord = currentById.get(id);
    const moduleId = getMasterRecordModule(requestedRecord);
    if (!moduleId || !canReadMasterRecord(user, requestedRecord)) {
      allowed = false;
      continue;
    }
    if (!currentRecord) {
      if (!hasUserPermission(user.role, user.permissions, moduleId, "add")) allowed = false;
      mergedRecords.set(id, requestedRecord);
    } else if (!isDeepEqual(currentRecord, requestedRecord)) {
      const currentModule = getMasterRecordModule(currentRecord);
      if (!currentModule
        || !hasUserPermission(user.role, user.permissions, currentModule, "edit")
        || currentModule !== moduleId) {
        allowed = false;
      } else {
        mergedRecords.set(id, requestedRecord);
      }
    }
  }

  for (const [id, currentRecord] of currentById) {
    if (requestedById.has(id)) continue;
    const moduleId = getMasterRecordModule(currentRecord);
    if (moduleId && hasUserPermission(user.role, user.permissions, moduleId, "view")) {
      if (hasUserPermission(user.role, user.permissions, moduleId, "delete")) {
        mergedRecords.delete(id);
      } else {
        allowed = false;
      }
    }
  }

  const records = [...mergedRecords.values()];
  return {
    allowed,
    value: JSON.stringify(records),
    changed: !isDeepEqual(currentRecords, records),
  };
}

function canReadMasterRecord(user: User, record: unknown) {
  const moduleId = getMasterRecordModule(record);
  if (!moduleId) return false;
  if (hasUserPermission(user.role, user.permissions, moduleId, "view")) return true;
  const dependencies: Partial<Record<PermissionModuleId, readonly PermissionModuleId[]>> = {
    customers: ["parts", "incoming-material", "outgoing-customer-hardware", "shipment-details", "delivery-details"],
    "master-items": ["incoming-material", "outgoing-customer-hardware"],
  };
  return dependencies[moduleId]?.some((dependentModule) =>
    hasUserPermission(user.role, user.permissions, dependentModule, "view"),
  ) ?? false;
}

function getMasterRecordModule(record: unknown): PermissionModuleId | null {
  if (!isRecord(record)) return null;
  if (record.kind === "customer") return "customers";
  if (record.kind === "product" || record.kind === "service") return "master-items";
  return null;
}

function isRecordWithId(value: unknown): value is Record<string, unknown> & { id: string } {
  return isRecord(value) && typeof value.id === "string" && value.id.length > 0;
}

function getIdentity(value: unknown) {
  if (isRecord(value)) {
    if (typeof value.id === "string") return `id:${value.id}`;
    if (typeof value.employeeId === "string" && typeof value.date === "string") {
      return `attendance:${value.employeeId}:${value.date}`;
    }
    if (typeof value.code === "string") return `code:${value.code}`;
    if (typeof value.column === "string") return `column:${value.column}`;
  }
  if (typeof value === "string") return `string:${value.toLocaleLowerCase()}`;
  return `value:${JSON.stringify(value)}`;
}

function isDeepEqual(left: unknown, right: unknown) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

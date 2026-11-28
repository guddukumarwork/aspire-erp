export const PERMISSION_ACTIONS = [
  { id: "view", label: "View" },
  { id: "add", label: "Add" },
  { id: "edit", label: "Edit" },
  { id: "delete", label: "Delete" },
] as const;

export const PERMISSION_MODULES = [
  { id: "dashboard", label: "Dashboard" },
  { id: "departments", label: "Departments" },
  { id: "designations", label: "Designations" },
  { id: "office-locations", label: "Office Locations" },
  { id: "resources", label: "Resources" },
  { id: "customers", label: "Customers" },
  { id: "master-items", label: "Master Products & Services" },
  { id: "product-categories", label: "Product Categories" },
  { id: "project-names", label: "Project Names" },
  { id: "parts", label: "Parts" },
  { id: "asset-owners", label: "Asset Owners" },
  { id: "hardware-categories", label: "Hardware Categories" },
  { id: "item-names", label: "Item Names" },
  { id: "inventory-categories", label: "Inventory Categories" },
  { id: "warehouse-columns", label: "Warehouse Columns" },
  { id: "incoming-part-statuses", label: "Incoming Part Status" },
  { id: "incoming-from-ir", label: "Incoming from IR" },
  { id: "incoming-material", label: "Incoming Material" },
  { id: "outgoing-customer-hardware", label: "Outgoing Customer Hardware" },
  { id: "shipment-details", label: "Shipment Details" },
  { id: "delivery-details", label: "Delivery Details" },
  { id: "accounts", label: "Accounts" },
  { id: "people", label: "People" },
] as const;

export type PermissionModuleId = (typeof PERMISSION_MODULES)[number]["id"];
export type PermissionAction = (typeof PERMISSION_ACTIONS)[number]["id"];
export type ModulePermissions = Record<PermissionAction, boolean>;
export type UserPermissions = Record<PermissionModuleId, ModulePermissions>;

export function createEmptyUserPermissions(): UserPermissions {
  return Object.fromEntries(PERMISSION_MODULES.map(({ id }) => [
    id,
    { view: false, add: false, edit: false, delete: false },
  ])) as UserPermissions;
}

export function createSuperAdminPermissions(): UserPermissions {
  return Object.fromEntries(PERMISSION_MODULES.map(({ id }) => [
    id,
    { view: true, add: true, edit: true, delete: true },
  ])) as UserPermissions;
}

export function normalizeUserPermissions(value: unknown): UserPermissions | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const permissions = createEmptyUserPermissions();
  for (const { id } of PERMISSION_MODULES) {
    const moduleValue = (value as Record<string, unknown>)[id];
    if (!moduleValue || typeof moduleValue !== "object" || Array.isArray(moduleValue)) return null;
    for (const { id: action } of PERMISSION_ACTIONS) {
      const allowed = (moduleValue as Record<string, unknown>)[action];
      if (typeof allowed !== "boolean") return null;
      permissions[id][action] = allowed;
    }
    if (!permissions[id].view && PERMISSION_ACTIONS.some(({ id: action }) =>
      action !== "view" && permissions[id][action],
    )) return null;
  }
  return permissions;
}

export function getUserPermissions(value: unknown, role: string): UserPermissions {
  if (role === "Super Admin") return createSuperAdminPermissions();
  return normalizeUserPermissions(value) ?? createEmptyUserPermissions();
}

export function hasUserPermission(
  role: string,
  permissions: unknown,
  module: PermissionModuleId,
  action: PermissionAction,
) {
  if (role === "Super Admin") return true;
  const normalized = normalizeUserPermissions(permissions);
  return normalized?.[module].view === true
    && (action === "view" || normalized[module][action] === true);
}

"use client";

import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { getCompanyLocationLabel, type CompanyLocation } from "@/constants/company-location";
import { hasUserPermission, type PermissionModuleId } from "@/constants/module-permissions";
import IncomingMaterialPage from "@/features/incoming-material/components/incoming-material-page";
import IncomingMaterialRecordsPage from "@/features/incoming-material/components/incoming-material-records-page";
import MastersPage, { MastersWorkspace } from "@/features/masters/components/masters-page";
import { PartOptionsMasterPage } from "@/features/masters/components/part-options-master-page";
import PartsPage from "@/features/masters/components/parts-page";
import ResourcesPage from "@/features/masters/components/resources-page";
import WarehouseColumnsPage from "@/features/masters/components/warehouse-columns-page";
import OutgoingCustomerHardwarePage from "@/features/outgoing-customer-hardware/components/outgoing-customer-hardware-page";
import DeliveryChallanListPage from "@/features/outgoing-customer-hardware/components/delivery-challan-list-page";
import AddUserForm from "@/components/forms/add-user-form";
import UserAccessPage from "@/components/forms/user-access-page";
import Dashboard from "@/components/dashboard/dashboard-page";
import { useErpUser } from "@/components/layout/erp-data-provider";

type ViewId =
  | "dashboard"
  | "masters"
  | "users"
  | "user-access"
  | "departments"
  | "designations"
  | "office-locations"
  | "resources"
  | "customers"
  | "parts"
  | "product-categories"
  | "project-names"
  | "part-numbers"
  | "order-part-numbers"
  | "asset-owners"
  | "hardware-categories"
  | "item-names"
  | "inventory-categories"
  | "warehouse-columns"
  | "warehouse-locations"
  | "incoming-part-statuses"
  | "incoming-from-ir"
  | "incoming-material"
  | "incoming-material-records"
  | "outgoing-customer-hardware"
  | "download-dc"
  | "shipment-details"
  | "delivery-details"
  | "accounts"
  | "people";

type NavigationGroup = "dashboard" | "master" | "inword" | "outword" | "mis";
type NavigationItem = { id: ViewId; label: string };

const navigationGroups: { id: NavigationGroup; label: string }[] = [
  { id: "dashboard", label: "Dashboard" },
  { id: "master", label: "Master" },
  { id: "inword", label: "Inword" },
  { id: "outword", label: "Outword" },
  { id: "mis", label: "MIS" },
];

const navigationItems: Record<NavigationGroup, NavigationItem[]> = {
  dashboard: [{ id: "dashboard", label: "Overview" }],
  master: [
    { id: "masters", label: "All masters" },
    { id: "users", label: "Add User" },
    { id: "user-access", label: "User Access" },
    { id: "departments", label: "Department" },
    { id: "designations", label: "Designation" },
    { id: "office-locations", label: "Office Location" },
    { id: "customers", label: "Add Customer" },
    { id: "parts", label: "Parts" },
    { id: "product-categories", label: "Product Category" },
    { id: "project-names", label: "Project Name" },
    { id: "part-numbers", label: "Part No." },
    { id: "order-part-numbers", label: "Order Part No." },
    { id: "asset-owners", label: "Asset Owner Name" },
    { id: "hardware-categories", label: "Hardware Category" },
    { id: "item-names", label: "Item Name" },
    { id: "inventory-categories", label: "Inventory Category" },
    { id: "warehouse-columns", label: "Warehouse Columns" },
    { id: "incoming-part-statuses", label: "Incoming Part Status" },
  ],
  inword: [
    { id: "incoming-material", label: "Add Incoming Material" },
  ],
  outword: [
    { id: "outgoing-customer-hardware", label: "Outgoing customer hardware" },
    { id: "download-dc", label: "Download DC" },
  ],
  mis: [
    { id: "incoming-material-records", label: "Report" },
  ],
};

const initialViewByPath: Record<string, ViewId> = {
  "/dashboard": "dashboard",
  "/masters": "masters",
  "/users/new": "users",
  "/super-admins/new": "users",
  "/masters/departments": "departments",
  "/masters/designations": "designations",
  "/masters/office-locations": "office-locations",
  "/masters/resources": "resources",
  "/masters/customers": "customers",
  "/masters/parts": "parts",
  "/masters/product-categories": "product-categories",
  "/masters/project-names": "project-names",
  "/masters/part-numbers": "part-numbers",
  "/masters/order-part-numbers": "order-part-numbers",
  "/masters/asset-owners": "asset-owners",
  "/masters/hardware-categories": "hardware-categories",
  "/masters/item-names": "item-names",
  "/masters/inventory-categories": "inventory-categories",
  "/masters/warehouse-columns": "warehouse-columns",
  "/masters/warehouse-locations": "warehouse-locations",
  "/masters/incoming-part-statuses": "incoming-part-statuses",
  "/incoming-from-ir": "incoming-from-ir",
  "/incoming-material": "incoming-material",
  "/reports": "incoming-material-records",
  "/incoming-material/records": "incoming-material-records",
  "/outgoing-customer-hardware/records": "incoming-material-records",
  "/outgoing-customer-hardware": "outgoing-customer-hardware",
  "/outgoing-customer-hardware/download-dc": "download-dc",
  "/shipment-details": "shipment-details",
  "/delivery-details": "delivery-details",
  "/accounts": "accounts",
  "/people": "people",
};

function getGroupForView(view: ViewId): NavigationGroup {
  if (view === "dashboard") return "dashboard";
  if (view === "incoming-from-ir" || view === "incoming-material") return "inword";
  if (view === "outgoing-customer-hardware" || view === "download-dc" || view === "shipment-details" || view === "delivery-details") return "outword";
  if (view === "incoming-material-records" || view === "accounts" || view === "people") return "mis";
  return "master";
}

function getInitialView(pathname: string): ViewId {
  return initialViewByPath[pathname] ?? "dashboard";
}

const masterModules: PermissionModuleId[] = ["customers", "master-items"];
const viewPermissionModules: Partial<Record<ViewId, PermissionModuleId>> = {
  dashboard: "dashboard",
  departments: "departments",
  designations: "designations",
  "office-locations": "office-locations",
  resources: "resources",
  customers: "customers",
  parts: "parts",
  "product-categories": "product-categories",
  "project-names": "project-names",
  "part-numbers": "parts",
  "order-part-numbers": "parts",
  "asset-owners": "asset-owners",
  "hardware-categories": "hardware-categories",
  "item-names": "item-names",
  "inventory-categories": "inventory-categories",
  "warehouse-columns": "warehouse-columns",
  "incoming-part-statuses": "incoming-part-statuses",
  "incoming-from-ir": "incoming-from-ir",
  "incoming-material": "incoming-material",
  "incoming-material-records": "incoming-material",
  "outgoing-customer-hardware": "outgoing-customer-hardware",
  "download-dc": "outgoing-customer-hardware",
  "shipment-details": "shipment-details",
  "delivery-details": "delivery-details",
  accounts: "accounts",
  people: "people",
};

function canViewView(view: ViewId, user: ReturnType<typeof useErpUser>) {
  if (!user) return false;
  if (view === "incoming-material-records") {
    return hasUserPermission(user.role, user.permissions, "incoming-material", "view")
      || hasUserPermission(user.role, user.permissions, "outgoing-customer-hardware", "view");
  }
  if (view === "users" || view === "user-access") return user.role === "Super Admin";
  if (view === "warehouse-locations") return user.role === "Super Admin";
  if (view === "masters") {
    return masterModules.some((moduleId) => hasUserPermission(user.role, user.permissions, moduleId, "view"));
  }
  const moduleId = viewPermissionModules[view];
  return moduleId ? hasUserPermission(user.role, user.permissions, moduleId, "view") : false;
}

function getInitials(name: string) {
  return name
    .split(/[\s._@-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("") || "U";
}

export default function DashboardWorkspace({
  userEmail,
  initialLocation,
  children,
}: {
  userEmail: string;
  initialLocation: CompanyLocation;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useErpUser();
  const [selection, setSelection] = useState(() => ({ pathname, view: getInitialView(pathname) }));
  const [submenu, setSubmenu] = useState<{ pathname: string; group: NavigationGroup | null }>({
    pathname,
    group: null,
  });
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const activeView = selection.pathname === pathname ? selection.view : getInitialView(pathname);
  const expandedGroup = submenu.pathname === pathname ? submenu.group : null;

  const profileName = user?.name || userEmail;
  const profileRole = user?.role || "Administrator";
  const locationLabel = getCompanyLocationLabel(initialLocation);
  const profilePosition = [profileRole, user?.designation, user?.department].filter(Boolean).join(" · ");
  const profileEmployeeId = user?.employeeId || "—";
  const profileLocation = user?.location || locationLabel;
  const profileEmail = user?.email ?? userEmail;

  function selectView(view: ViewId) {
    setSelection({ pathname, view });
    setSubmenu({ pathname, group: null });
  }

  function toggleGroup(group: NavigationGroup) {
    setSubmenu({
      pathname,
      group: expandedGroup === group ? null : group,
    });
  }

  async function handleSignOut() {
    setIsSigningOut(true);
    setSignOutError("");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
      if (!response.ok) throw new Error("Sign-out failed. Please try again.");
      router.replace("/");
      router.refresh();
    } catch (error) {
      setSignOutError(error instanceof Error ? error.message : "Sign-out failed. Please try again.");
      setIsSigningOut(false);
    }
  }

  let page: ReactNode = children;
  switch (activeView) {
    case "dashboard":
      page = <Dashboard userEmail={userEmail} initialLocation={initialLocation} />;
      break;
    case "masters":
      page = <MastersPage />;
      break;
    case "users":
      page = <AddUserForm />;
      break;
    case "user-access":
      page = <UserAccessPage />;
      break;
    case "departments":
      page = <PartOptionsMasterPage kind="department" />;
      break;
    case "designations":
      page = <PartOptionsMasterPage kind="designation" />;
      break;
    case "office-locations":
      page = <PartOptionsMasterPage kind="office-location" />;
      break;
    case "resources":
      page = <ResourcesPage />;
      break;
    case "customers":
      page = <MastersWorkspace customerFocus />;
      break;
    case "parts":
      page = <PartsPage />;
      break;
    case "product-categories":
      page = <PartOptionsMasterPage kind="product-category" />;
      break;
    case "project-names":
      page = <PartOptionsMasterPage kind="project-name" />;
      break;
    case "part-numbers":
      page = <PartOptionsMasterPage kind="part-number" />;
      break;
    case "order-part-numbers":
      page = <PartOptionsMasterPage kind="ordering-part-number" />;
      break;
    case "asset-owners":
      page = <PartOptionsMasterPage kind="asset-owner" />;
      break;
    case "hardware-categories":
      page = <PartOptionsMasterPage kind="hardware-category" />;
      break;
    case "item-names":
      page = <PartOptionsMasterPage kind="item-name" />;
      break;
    case "inventory-categories":
      page = <PartOptionsMasterPage kind="inventory-category" />;
      break;
    case "warehouse-columns":
      page = <WarehouseColumnsPage />;
      break;
    case "warehouse-locations":
      page = <PartOptionsMasterPage kind="warehouse-location" />;
      break;
    case "incoming-part-statuses":
      page = <PartOptionsMasterPage kind="incoming-part-status" />;
      break;
    case "incoming-from-ir":
      page = <IncomingFromIrPage />;
      break;
    case "incoming-material":
      page = <IncomingMaterialPage initialLocation={initialLocation} />;
      break;
    case "incoming-material-records":
      page = <IncomingMaterialRecordsPage />;
      break;
    case "outgoing-customer-hardware":
      page = <OutgoingCustomerHardwarePage initialLocation={initialLocation} />;
      break;
    case "download-dc":
      page = <DeliveryChallanListPage />;
      break;
    case "shipment-details":
      page = <ShipmentDetailsPage />;
      break;
    case "delivery-details":
      page = <DeliveryDetailsPage />;
      break;
    case "accounts":
      page = <AccountsPage />;
      break;
    case "people":
      page = <PeoplePage />;
      break;
  }
  if (!canViewView(activeView, user)) {
    page = (
      <main className="workspace-access-denied" role="alert">
        <span className="eyebrow">ACCESS RESTRICTED</span>
        <h1>You do not have access to this module</h1>
        <p>Ask a Super Admin to update your module permissions.</p>
      </main>
    );
  }

  return (
    <div className="dashboard-shell dashboard-workspace">
      <header className="workspace-header">
        <div className="workspace-header-main">
          <Image
            className="workspace-brand"
            src="/aspire-logo.png"
            alt="Aspire Infocom Technology"
            width={768}
            height={768}
            priority
          />
          <span className="workspace-header-divider" aria-hidden="true" />
          <nav className="workspace-module-navigation" aria-label="Workspace modules">
            {navigationGroups.map((group) => (
              <div
                className={`workspace-module-group${expandedGroup === group.id ? " expanded" : ""}`}
                key={group.id}
                onMouseEnter={() => setSubmenu({ pathname, group: group.id })}
                onMouseLeave={() => {
                  if (expandedGroup === group.id) setSubmenu({ pathname, group: null });
                }}
              >
                <button
                  className={`workspace-module-button${getGroupForView(activeView) === group.id ? " active" : ""}`}
                  type="button"
                  aria-expanded={expandedGroup === group.id}
                  aria-controls={`workspace-subnavigation-${group.id}`}
                  onClick={() => { if (expandedGroup !== group.id) toggleGroup(group.id); }}
                >
                  <span>{group.label}</span>
                </button>
                {expandedGroup === group.id && (
                  <div className="workspace-subnavigation" id={`workspace-subnavigation-${group.id}`} aria-label={`${group.label} pages`}>
                    {navigationItems[group.id]
                      .filter((item) => canViewView(item.id, user))
                      .map((item) => (
                        <button
                          className={`workspace-navigation-item${activeView === item.id ? " active" : ""}`}
                          key={item.id}
                          type="button"
                          aria-current={activeView === item.id ? "page" : undefined}
                          onClick={() => selectView(item.id)}
                        >
                          {item.label}
                        </button>
                      ))}
                  </div>
                )}
              </div>
            ))}
          </nav>
          <span className="workspace-header-divider" aria-hidden="true" />
          <div className="workspace-header-actions">
            <div className="workspace-user-profile" aria-label={`Signed in as ${profileName}`}>
              <span className="topbar-avatar" aria-hidden="true">{getInitials(profileName)}</span>
              <div className="workspace-user-details">
                <div className="workspace-user-column">
                  <b>{profileName}</b>
                  <small className="workspace-user-position">{profilePosition}</small>
                  <span className="workspace-user-field"><small>Employee ID</small><strong>{profileEmployeeId}</strong></span>
                </div>
                <div className="workspace-user-column">
                  <span className="workspace-user-field"><small>Location</small><strong>{profileLocation}</strong></span>
                  <span className="workspace-user-field workspace-user-email"><small>Email</small><strong>{profileEmail}</strong></span>
                </div>
              </div>
            </div>
            <span className="workspace-header-divider workspace-signout-divider" aria-hidden="true" />
            <button type="button" className="sign-out-button" onClick={handleSignOut} disabled={isSigningOut}>
              {isSigningOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        </div>
        {signOutError && <p className="workspace-sign-out-error" role="alert">{signOutError}</p>}
      </header>
      <section className="workspace-content">
        {page}
      </section>
    </div>
  );
}

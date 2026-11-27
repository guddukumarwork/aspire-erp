"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import { useErpPermission } from "@/components/layout/erp-data-provider";
import type { PermissionModuleId } from "@/constants/module-permissions";
import { getErpValue, setErpValue } from "@/lib/utils/erp-storage";
import {
  isMasterRecord,
  type CategoryMaster,
  type ContactMaster,
  type ItemKind,
  type MasterRecord,
  type MasterStatus,
} from "@/models/masters";

type MasterSection = "customers" | "suppliers" | "items" | "categories";
type MasterDraft = Record<string, string>;

const storageKey = "aspire-erp-master-records";
const storageUnavailable = "__aspire_erp_master_storage_unavailable__";
const storageChangedEvent = "aspire-erp-masters-updated";

const sections: { id: MasterSection; label: string; singular: string; icon: string }[] = [
  { id: "customers", label: "Customers", singular: "customer", icon: "♙" },
  { id: "suppliers", label: "Suppliers", singular: "supplier", icon: "▤" },
  { id: "items", label: "Products & services", singular: "item", icon: "▧" },
  { id: "categories", label: "Categories", singular: "category", icon: "▦" },
];
const sectionModules: Record<MasterSection, PermissionModuleId> = {
  customers: "customers",
  suppliers: "suppliers",
  items: "master-items",
  categories: "master-categories",
};

const navigation = [
  { icon: "▦", label: "Master", href: "/masters" },
  { icon: "▤", label: "Inword", href: "/dashboard#overview" },
  { icon: "▧", label: "Outword", href: "/dashboard#overview" },
  { icon: "▥", label: "MIS", href: "/dashboard#overview" },
];

const emptyDraft: MasterDraft = {
  name: "",
  code: "",
  contactPerson: "",
  email: "",
  phone: "",
  taxNumber: "",
  address: "",
  status: "Active",
  itemKind: "product",
  categoryId: "",
  unit: "Each",
  price: "0",
  openingStock: "0",
  appliesTo: "Both",
  description: "",
};

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

function subscribeToMasters(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(storageChangedEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(storageChangedEvent, onChange);
  };
}

function getMastersSnapshot() {
  try {
    return getErpValue(storageKey) ?? "[]";
  } catch {
    return storageUnavailable;
  }
}

function getServerMastersSnapshot() {
  return null;
}

function belongsToSection(record: MasterRecord, section: MasterSection) {
  if (section === "customers") return record.kind === "customer";
  if (section === "suppliers") return record.kind === "supplier";
  if (section === "items") return record.kind === "product" || record.kind === "service";
  return record.kind === "category";
}

function recordSubtitle(record: MasterRecord, categories: CategoryMaster[]) {
  if (record.kind === "customer" || record.kind === "supplier") {
    return record.contactPerson || record.email || record.phone || "No contact details";
  }
  if (record.kind === "product" || record.kind === "service") {
    const category = categories.find((item) => item.id === record.categoryId);
    return `${record.kind === "product" ? "Product" : "Service"}${category ? ` · ${category.name}` : ""}`;
  }
  if (record.kind === "category") return record.description || `For ${record.appliesTo.toLowerCase()}`;
  return "";
}

export function MastersWorkspace({ customerFocus = false }: { customerFocus?: boolean }) {
  const snapshot = useSyncExternalStore(subscribeToMasters, getMastersSnapshot, getServerMastersSnapshot);
  const [selectedSection, setSelectedSection] = useState<MasterSection>("customers");
  const canViewCustomers = useErpPermission("customers", "view");
  const canViewSuppliers = useErpPermission("suppliers", "view");
  const canViewItems = useErpPermission("master-items", "view");
  const canViewCategories = useErpPermission("master-categories", "view");
  const availableSections = sections.filter((item) => ({
    customers: canViewCustomers,
    suppliers: canViewSuppliers,
    items: canViewItems,
    categories: canViewCategories,
  })[item.id]);
  const section = customerFocus
    ? "customers"
    : availableSections.find((item) => item.id === selectedSection)?.id ?? availableSections[0]?.id ?? "customers";
  const canAdd = useErpPermission(sectionModules[section], "add");
  const canEdit = useErpPermission(sectionModules[section], "edit");
  const canDelete = useErpPermission(sectionModules[section], "delete");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | MasterStatus>("all");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewingCustomer, setViewingCustomer] = useState<ContactMaster | null>(null);
  const [draft, setDraft] = useState<MasterDraft>(emptyDraft);
  const [actionError, setActionError] = useState("");

  const loaded = useMemo(() => {
    if (snapshot === null) return { records: [] as MasterRecord[], error: "" };
    if (snapshot === storageUnavailable) return { records: [] as MasterRecord[], error: "Location data is unavailable. Refresh the page and try again." };
    try {
      const parsed: unknown = JSON.parse(snapshot);
      if (!Array.isArray(parsed) || !parsed.every(isMasterRecord)) throw new Error("Invalid master records");
      return { records: parsed, error: "" };
    } catch {
      return { records: [] as MasterRecord[], error: "Saved master data has an invalid format. Contact a Super Admin." };
    }
  }, [snapshot]);
  const records = loaded.records;
  const dataReady = snapshot !== null && !loaded.error;
  const storageError = actionError || loaded.error;

  const categories = records.filter((record): record is CategoryMaster => record.kind === "category");
  const sectionInfo = sections.find((item) => item.id === section) ?? sections[0];
  const sectionRecords = records.filter((record) => belongsToSection(record, section));
  const query = search.trim().toLowerCase();
  const visibleRecords = sectionRecords
    .filter((record) => statusFilter === "all" || !("status" in record) || record.status === statusFilter)
    .filter((record) => !query || [
      record.name,
      "code" in record ? record.code : "",
      recordSubtitle(record, categories),
      "email" in record ? record.email : "",
      "phone" in record ? record.phone : "",
      "taxNumber" in record ? record.taxNumber : "",
    ].some((value) => value.toLowerCase().includes(query)))
    .sort((left, right) => left.name.localeCompare(right.name));

  async function persistRecords(nextRecords: MasterRecord[]) {
    try {
      await setErpValue(storageKey, JSON.stringify(nextRecords));
      setActionError("");
      window.dispatchEvent(new Event(storageChangedEvent));
      return true;
    } catch {
      setActionError("Your changes could not be saved to this location. Check your connection and try again.");
      return false;
    }
  }

  function openNewRecord() {
    setActionError("");
    setEditingId(null);
    setDraft({ ...emptyDraft });
    setDialogOpen(true);
  }

  function openEditRecord(record: MasterRecord) {
    setActionError("");
    setEditingId(record.id);
    if (record.kind === "customer" || record.kind === "supplier") {
      setDraft({
        ...emptyDraft,
        name: record.name,
        code: record.code,
        contactPerson: record.contactPerson,
        email: record.email,
        phone: record.phone,
        taxNumber: record.taxNumber,
        address: record.address,
        status: record.status,
      });
    } else if (record.kind === "product" || record.kind === "service") {
      setDraft({
        ...emptyDraft,
        name: record.name,
        code: record.code,
        itemKind: record.kind,
        categoryId: record.categoryId,
        unit: record.unit,
        price: String(record.price),
        openingStock: String(record.openingStock),
        status: record.status,
      });
    } else if (record.kind === "category") {
      setDraft({
        ...emptyDraft,
        name: record.name,
        appliesTo: record.appliesTo,
        description: record.description,
      });
    }
    setDialogOpen(true);
  }

  function nextCustomerCode() {
    const existingCodes = new Set<string>();
    for (const record of sectionRecords) {
      if (record.kind === "customer") existingCodes.add(record.code.toLowerCase());
    }

    let sequence = 1;
    let code = `CUS-${String(sequence).padStart(4, "0")}`;
    while (existingCodes.has(code.toLowerCase())) {
      sequence += 1;
      code = `CUS-${String(sequence).padStart(4, "0")}`;
    }
    return code;
  }

  async function saveRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editingId ? !canEdit : !canAdd) return;
    const newCustomer = section === "customers" && !editingId;
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name")).trim();
    const existingRecord = sectionRecords.find((record) => record.id === editingId);
    const existingCode = existingRecord && "code" in existingRecord ? existingRecord.code : "";
    const code = section === "customers" && !editingId
      ? nextCustomerCode()
      : String(formData.get("code") ?? existingCode).trim();
    const duplicate = sectionRecords.some((record) =>
      record.id !== editingId
      && (section === "categories"
        ? record.name.toLowerCase() === name.toLowerCase()
        : "code" in record && record.code.toLowerCase() === code.toLowerCase()),
    );
    if (duplicate) {
      setActionError(section === "categories" ? "A category with this name already exists." : "A record with this code already exists in this section.");
      return;
    }

    const id = editingId ?? crypto.randomUUID();
    const status = String(formData.get("status")) === "Inactive" ? "Inactive" : "Active";
    let nextRecord: MasterRecord;
    if (section === "customers" || section === "suppliers") {
      nextRecord = {
        id,
        kind: section === "customers" ? "customer" : "supplier",
        name,
        code,
        contactPerson: String(formData.get("contactPerson")).trim(),
        email: String(formData.get("email")).trim(),
        phone: String(formData.get("phone")).trim(),
        taxNumber: String(formData.get("taxNumber")).trim(),
        address: String(formData.get("address")).trim(),
        status,
      };
    } else if (section === "items") {
      const itemKind: ItemKind = String(formData.get("itemKind")) === "service" ? "service" : "product";
      const price = Number(formData.get("price"));
      const openingStock = itemKind === "product" ? Number(formData.get("openingStock")) : 0;
      if (!Number.isFinite(price) || price < 0 || !Number.isFinite(openingStock) || openingStock < 0) {
        setActionError("Enter a valid non-negative selling price and opening stock.");
        return;
      }
      const categoryId = String(formData.get("categoryId"));
      const category = categories.find((item) => item.id === categoryId);
      if (category && category.appliesTo !== "Both" && category.appliesTo !== (itemKind === "product" ? "Products" : "Services")) {
        setActionError("Choose a category that applies to this product or service.");
        return;
      }
      nextRecord = {
        id,
        kind: itemKind,
        name,
        code,
        categoryId,
        unit: String(formData.get("unit")).trim(),
        price,
        openingStock,
        status,
      };
    } else {
      const appliesTo = String(formData.get("appliesTo"));
      if (editingId) {
        const linkedItems = records.filter((record) => (record.kind === "product" || record.kind === "service") && record.categoryId === editingId);
        const conflictsWithItems = linkedItems.some((record) =>
          appliesTo !== "Both" && appliesTo !== (record.kind === "product" ? "Products" : "Services"),
        );
        if (conflictsWithItems) {
          setActionError("This category is already used by an item of the other type. Move those items before changing its scope.");
          return;
        }
      }
      nextRecord = {
        id,
        kind: "category",
        name,
        appliesTo: appliesTo === "Products" || appliesTo === "Services" ? appliesTo : "Both",
        description: String(formData.get("description")).trim(),
      };
    }
    const saved = await persistRecords(editingId
      ? records.map((record) => record.id === editingId ? nextRecord : record)
      : [nextRecord, ...records]);
    if (saved) {
      setDialogOpen(false);
      if (newCustomer) {
        setDraft({ ...emptyDraft });
        setSearch("");
        setStatusFilter("all");
      }
    }
  }

  async function deleteRecord(record: MasterRecord) {
    if (!canDelete) return;
    if (record.kind === "category" && records.some((item) => (item.kind === "product" || item.kind === "service") && item.categoryId === record.id)) {
      setActionError("This category is used by products or services. Reassign those items before deleting it.");
      return;
    }
    if (window.confirm(`Delete ${record.name}? This cannot be undone.`)) {
      setActionError("");
      await persistRecords(records.filter((item) => item.id !== record.id));
    }
  }

  function renderMasterFields() {
    if (section === "customers" || section === "suppliers") {
      return (
        <>
          <div className="form-field-row">
            <label className={`form-field${section === "customers" ? " customer-name-field" : ""}`}><span>{sectionInfo.singular === "customer" ? "Customer" : "Supplier"} name <b>*</b></span><input name="name" defaultValue={draft.name} placeholder="Company or person name" maxLength={100} required /></label>
            {section === "suppliers" && <label className="form-field"><span>Unique code <b>*</b></span><input name="code" defaultValue={draft.code} placeholder="e.g. SUP-0001" maxLength={30} required /></label>}
          </div>
          <div className="form-field-row">
            <label className={`form-field${section === "customers" ? " customer-contact-field" : ""}`}><span>Contact person</span><input name="contactPerson" defaultValue={draft.contactPerson} placeholder="Primary contact" maxLength={100} /></label>
            <label className={`form-field${section === "customers" ? " customer-tax-field" : ""}`}><span>Tax ID / GSTIN</span><input name="taxNumber" defaultValue={draft.taxNumber} placeholder="Tax registration number" maxLength={30} /></label>
          </div>
          <div className="form-field-row">
            <label className={`form-field${section === "customers" ? " customer-email-field" : ""}`}><span>Email</span><input name="email" type="email" defaultValue={draft.email} placeholder="name@company.com" maxLength={150} /></label>
            <label className={`form-field${section === "customers" ? " customer-phone-field" : ""}`}><span>Phone</span><input name="phone" type="tel" defaultValue={draft.phone} placeholder="+91 00000 00000" maxLength={30} /></label>
          </div>
          <label className={`form-field${section === "customers" ? " customer-address-field" : ""}`}><span>Billing / business address</span><textarea name="address" defaultValue={draft.address} placeholder="Street, city, state, postal code" maxLength={300} rows={2} /></label>
          <label className={`form-field${section === "customers" ? " customer-status-field" : ""}`}><span>Status</span><select name="status" defaultValue={draft.status}><option>Active</option><option>Inactive</option></select></label>
        </>
      );
    }

    if (section === "items") {
      return (
        <>
          <div className="form-field-row">
            <label className="form-field"><span>Item name <b>*</b></span><input name="name" defaultValue={draft.name} placeholder="Name of product or service" maxLength={100} required /></label>
            <label className="form-field"><span>Item code / SKU <b>*</b></span><input name="code" defaultValue={draft.code} placeholder="e.g. SKU-0001" maxLength={30} required /></label>
          </div>
          <div className="form-field-row">
            <label className="form-field"><span>Type <b>*</b></span><select name="itemKind" value={draft.itemKind} onChange={(event) => setDraft({ ...draft, itemKind: event.target.value })}><option value="product">Product</option><option value="service">Service</option></select></label>
            <label className="form-field"><span>Category</span><select name="categoryId" defaultValue={draft.categoryId}><option value="">Uncategorized</option>{categories.filter((category) => category.appliesTo === "Both" || category.appliesTo === (draft.itemKind === "product" ? "Products" : "Services")).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
          </div>
          <div className="form-field-row">
            <label className="form-field"><span>Unit</span><select name="unit" defaultValue={draft.unit}><option>Each</option><option>Hour</option><option>Day</option><option>Kg</option><option>Gram</option><option>Litre</option><option>Metre</option><option>Box</option><option>Pack</option></select></label>
            <label className="form-field"><span>Selling price (₹)</span><input name="price" type="number" min="0" step="0.01" defaultValue={draft.price} /></label>
          </div>
          {draft.itemKind === "product" && <label className="form-field"><span>Opening stock quantity</span><input name="openingStock" type="number" min="0" step="0.01" defaultValue={draft.openingStock} /></label>}
          <label className="form-field"><span>Status</span><select name="status" defaultValue={draft.status}><option>Active</option><option>Inactive</option></select></label>
        </>
      );
    }

    return (
      <>
        <label className="form-field"><span>Category name <b>*</b></span><input name="name" defaultValue={draft.name} placeholder="e.g. Office supplies" maxLength={100} required /></label>
        <label className="form-field"><span>Applies to <b>*</b></span><select name="appliesTo" defaultValue={draft.appliesTo}><option>Both</option><option>Products</option><option>Services</option></select></label>
        <label className="form-field"><span>Description</span><textarea name="description" defaultValue={draft.description} placeholder="What belongs in this category?" maxLength={200} rows={3} /></label>
      </>
    );
  }

  return (
    <main className="dashboard-shell">
      <aside className="sidebar">
        <Link href="/" className="sidebar-brand" aria-label="Aspire ERP home">
          <Image src="/aspire-logo.png" alt="Aspire Infocom Technology" width={768} height={768} className="sidebar-logo" priority />
        </Link>
        <div className="workspace-switcher">
          <span className="workspace-avatar">A</span>
          <span className="workspace-name"><b>Aspire Infocom</b><small>Enterprise workspace</small></span>
          <span className="workspace-chevron">⌄</span>
        </div>
        <span className="sidebar-section-label">WORKSPACE</span>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {navigation.map((item) => item.label === "Master" ? (
            <details className="sidebar-nav-group" key={item.label}>
              <summary className="nav-item active" data-label={item.label} aria-current="page">
                <span className="nav-icon" aria-hidden="true">{item.icon}</span>
                {item.label}
                <span className="nav-group-chevron" aria-hidden="true">⌄</span>
              </summary>
              <div className="sidebar-subnav" aria-label="Master submenu">
                <Link className="nav-subitem" href="/masters/resources" data-label="Add Resource"><span aria-hidden="true">＋</span>Add Resource</Link>
                <Link className="nav-subitem" href="/masters/customers" data-label="Add Customer"><span aria-hidden="true">＋</span>Add Customer</Link>
                <Link className="nav-subitem" href="/masters/parts" data-label="Parts"><span aria-hidden="true">▤</span>Parts</Link>
                <Link className="nav-subitem" href="/masters/part-numbers" data-label="Part No."><span aria-hidden="true">#</span>Part No.</Link>
                <Link className="nav-subitem" href="/masters/order-part-numbers" data-label="Order Part No."><span aria-hidden="true">≡</span>Order Part No.</Link>
                <Link className="nav-subitem" href="/masters/asset-owners" data-label="Asset Owner Name"><span aria-hidden="true">♙</span>Asset Owner Name</Link>
                <Link className="nav-subitem" href="/masters/hardware-categories" data-label="Hardware Category"><span aria-hidden="true">▦</span>Hardware Category</Link>
                <Link className="nav-subitem" href="/masters/item-names" data-label="Item Name"><span aria-hidden="true">▧</span>Item Name</Link>
                <Link className="nav-subitem" href="/masters/inventory-categories" data-label="Inventory Category"><span aria-hidden="true">▦</span>Inventory Category</Link>
                <Link className="nav-subitem" href="/masters/warehouse-columns" data-label="Warehouse Columns"><span aria-hidden="true">▤</span>Warehouse Columns</Link>
                <Link className="nav-subitem" href="/masters/incoming-part-statuses" data-label="Incoming Part Status"><span aria-hidden="true">✓</span>Incoming Part Status</Link>
                <Link className="nav-subitem" href="/masters/item-names" data-label="Item Name"><span aria-hidden="true">▧</span>Item Name</Link>
              </div>
            </details>
          ) : item.label === "Inword" ? (
            <details className="sidebar-nav-group" key={item.label}>
              <summary className="nav-item" data-label={item.label}>
                <span className="nav-icon" aria-hidden="true">{item.icon}</span>
                {item.label}
                <span className="nav-group-chevron" aria-hidden="true">⌄</span>
              </summary>
              <div className="sidebar-subnav" aria-label="Inword submenu">
                <Link className="nav-subitem" href="/incoming-from-ir" data-label="Incoming from IR">
                  <span aria-hidden="true">↘</span>
                  Incoming from IR
                </Link>
                <Link className="nav-subitem" href="/incoming-material" data-label="Incoming Material"><span aria-hidden="true">▣</span>Incoming Material</Link>
              </div>
            </details>
          ) : item.label === "Outword" ? (
            <details className="sidebar-nav-group" key={item.label}>
              <summary className="nav-item" data-label={item.label}>
                <span className="nav-icon" aria-hidden="true">{item.icon}</span>
                {item.label}
                <span className="nav-group-chevron" aria-hidden="true">⌄</span>
              </summary>
              <div className="sidebar-subnav" aria-label="Outword submenu">
                <Link className="nav-subitem" href="/outgoing-customer-hardware" data-label="Outgoing customer hardware"><span aria-hidden="true">↗</span>Outgoing customer hardware</Link>
                <Link className="nav-subitem" href="/shipment-details" data-label="Shipment details"><span aria-hidden="true">▤</span>Shipment details</Link>
                <Link className="nav-subitem" href="/delivery-details" data-label="Delivery details"><span aria-hidden="true">▣</span>Delivery details</Link>
              </div>
            </details>
          ) : (
            <Link className="nav-item" href={item.href} key={item.label} data-label={item.label}>
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </nav>
      </aside>

      <section className="dashboard-main">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span>/</span><b>Masters</b></div>
          <div className="topbar-actions">
            <div className="search-box">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3" /><path d="m16 16 4 4" /></svg>
              <input aria-label="Search masters" placeholder="Search anything..." />
              <kbd>⌘ K</kbd>
            </div>
            <button className="icon-button notification-button" aria-label="Notifications"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></svg><i /></button>
            <span className="topbar-avatar">AK</span>
          </div>
        </header>

        <div className={`dashboard-content masters-content${customerFocus ? " master-directory-content" : ""}`}>
          {!customerFocus && (
            <div className="masters-heading">
              <div>
                <span className="eyebrow">COMPANY DATA</span>
                <h1>Masters</h1>
                <p>Manage the core records your business uses every day.</p>
              </div>
              {canAdd && <button className="account-action income-action" onClick={openNewRecord}><span>＋</span> Add {sectionInfo.singular}</button>}
            </div>
          )}

          {storageError && <div className="storage-notice" role="alert">{storageError}</div>}

          {!customerFocus && (
            <section className="master-summary-grid" aria-label="Master record counts">
              {availableSections.map((item) => (
                <button className={`master-summary-card${section === item.id ? " selected" : ""}`} key={item.id} onClick={() => { setSelectedSection(item.id); setSearch(""); setStatusFilter("all"); setActionError(""); }}>
                  <span className="master-summary-icon">{item.icon}</span>
                  <span className="master-summary-label">{item.label}</span>
                  <strong>{dataReady ? records.filter((record) => belongsToSection(record, item.id)).length : "—"}</strong>
                  <span className="master-summary-arrow">→</span>
                </button>
              ))}
            </section>
          )}

          <section className={`panel master-list-panel${customerFocus ? " customer-focus-panel master-directory-customer" : ""}`}>
            {!customerFocus && (
              <div className="master-tabs" aria-label="Master data type">
                {availableSections.map((item) => (
                  <button className={section === item.id ? "selected" : ""} key={item.id} onClick={() => { setSelectedSection(item.id); setSearch(""); setStatusFilter("all"); setActionError(""); }}>
                    {item.icon}<span>{item.label}</span><small>{dataReady ? records.filter((record) => belongsToSection(record, item.id)).length : 0}</small>
                  </button>
                ))}
              </div>
            )}
            <div className={`master-list-heading${customerFocus ? " master-directory-list-heading" : ""}`}>
              {customerFocus ? (
                <>
                  <div className="customer-directory-list-title"><h2>Customer list</h2><p>Browse, search, and manage your customer records.</p></div>
                  <div className="master-directory-actions">
                    <span className="master-directory-count">{sectionRecords.length} {sectionRecords.length === 1 ? "customer" : "customers"}</span>
                    {canAdd && <button className="account-action income-action master-directory-add" onClick={openNewRecord}><span>＋</span> Add Customer</button>}
                  </div>
                </>
              ) : (
                <>
                  <div><h2>{sectionInfo.label}</h2><p>{`Maintain the ${sectionInfo.label.toLowerCase()} used across your workspace.`}</p></div>
                  {canAdd && <button className="account-action income-action" onClick={openNewRecord}><span>＋</span> Add {sectionInfo.singular}</button>}
                </>
              )}
            </div>
            <div className="master-toolbar">
              <label className={`transaction-search${customerFocus ? " master-directory-search" : ""}`}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3" /><path d="m16 16 4 4" /></svg>
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${sectionInfo.label.toLowerCase()}...`} aria-label={`Search ${sectionInfo.label.toLowerCase()}`} />
              </label>
              {section !== "categories" && <label className="master-status-filter"><span>Status</span><select aria-label="Filter by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as "all" | MasterStatus)}><option value="all">All statuses</option><option value="Active">Active</option><option value="Inactive">Inactive</option></select></label>}
              <span className="master-count">{visibleRecords.length} {visibleRecords.length === 1 ? "record" : "records"}</span>
            </div>
            <div className="orders-table-wrap master-table-wrap">
              <table className={`orders-table master-table${customerFocus ? " customer-directory-table" : ""}`}>
                <thead>
                  {section === "customers" || section === "suppliers"
                    ? <tr><th>NAME / CODE</th><th>CONTACT PERSON</th><th>EMAIL / PHONE</th><th>TAX ID</th><th>STATUS</th><th><span className="visually-hidden">Actions</span></th></tr>
                    : section === "items"
                      ? <tr><th>ITEM / CODE</th><th>TYPE / CATEGORY</th><th>UNIT</th><th>SELLING PRICE</th><th>STOCK</th><th>STATUS</th><th><span className="visually-hidden">Actions</span></th></tr>
                      : <tr><th>CATEGORY</th><th>APPLIES TO</th><th>DESCRIPTION</th><th>ITEMS</th><th><span className="visually-hidden">Actions</span></th></tr>}
                </thead>
                <tbody>
                  {visibleRecords.map((record) => (
                    <tr key={record.id}>
                      {(record.kind === "customer" || record.kind === "supplier") && (
                        <>
                          <td><span className={`master-record-avatar ${record.kind}`}>{record.name.slice(0, 1).toUpperCase()}</span><span className="master-record-name">{record.name}</span><small className="master-record-code">{record.code}</small></td>
                          <td>{record.contactPerson || <span className="master-muted">—</span>}</td>
                          <td><span className="master-contact">{record.email || "—"}</span><small className="master-record-code">{record.phone || "No phone"}</small></td>
                          <td>{record.taxNumber || <span className="master-muted">—</span>}</td>
                          <td><span className={`status-pill ${record.status.toLowerCase()}`}><i />{record.status}</span></td>
                          <td className="entry-actions">{canEdit && <button className="customer-action-edit" onClick={() => openEditRecord(record)}>Edit</button>}{canDelete && <button className="customer-action-delete" onClick={() => deleteRecord(record)}>Delete</button>}{record.kind === "customer" && <button className="customer-action-view" onClick={() => setViewingCustomer(record)} aria-label={`View details for ${record.name}`}>View</button>}</td>
                        </>
                      )}
                      {(record.kind === "product" || record.kind === "service") && (
                        <>
                          <td><span className="master-record-avatar item">{record.name.slice(0, 1).toUpperCase()}</span><span className="master-record-name">{record.name}</span><small className="master-record-code">{record.code}</small></td>
                          <td><span className="master-record-name">{record.kind === "product" ? "Product" : "Service"}</span><small className="master-record-code">{categories.find((category) => category.id === record.categoryId)?.name ?? "Uncategorized"}</small></td>
                          <td>{record.unit}</td>
                          <td className="master-price">{currency.format(record.price)}</td>
                          <td>{record.kind === "product" ? record.openingStock : <span className="master-muted">—</span>}</td>
                          <td><span className={`status-pill ${record.status.toLowerCase()}`}><i />{record.status}</span></td>
                          <td className="entry-actions">{canEdit && <button onClick={() => openEditRecord(record)}>Edit</button>}{canDelete && <button onClick={() => deleteRecord(record)}>Delete</button>}</td>
                        </>
                      )}
                      {record.kind === "category" && (
                        <>
                          <td><span className="master-record-avatar category">{record.name.slice(0, 1).toUpperCase()}</span><span className="master-record-name">{record.name}</span></td>
                          <td><span className={`category-scope ${record.appliesTo === "Products" ? "product-scope" : record.appliesTo === "Services" ? "service-scope" : "both-scope"}`}>{record.appliesTo}</span></td>
                          <td>{record.description || <span className="master-muted">—</span>}</td>
                          <td>{records.filter((item) => (item.kind === "product" || item.kind === "service") && item.categoryId === record.id).length} items</td>
                          <td className="entry-actions">{canEdit && <button onClick={() => openEditRecord(record)}>Edit</button>}{canDelete && <button onClick={() => deleteRecord(record)}>Delete</button>}</td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
              {visibleRecords.length === 0 && (
                <div className="transactions-empty">
                  <span className="empty-ledger-icon">{sectionInfo.icon}</span>
                  <strong>{sectionRecords.length === 0 ? `No ${sectionInfo.label.toLowerCase()} yet` : "No matching records"}</strong>
                  <p>{sectionRecords.length === 0 ? `Add your first ${sectionInfo.singular} to start building your company master data.` : "Try a different search or status filter."}</p>
                  {sectionRecords.length === 0 && !customerFocus && canAdd && <button className="empty-add-income" onClick={openNewRecord}>Add {sectionInfo.singular}</button>}
                </div>
              )}
            </div>
            <div className="transactions-footer"><span>Showing {visibleRecords.length} of {sectionRecords.length} {sectionRecords.length === 1 ? "record" : "records"}</span><span>Master data is saved to this location</span></div>
          </section>
          <footer className="dashboard-footer"><span>© 2026 Aspire Infocom Technology</span><span>All systems operational <i /></span></footer>
        </div>
      </section>

      {viewingCustomer && (
        <div className="entry-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setViewingCustomer(null); }}>
          <section className="entry-modal customer-details-modal" role="dialog" aria-modal="true" aria-labelledby="customer-details-title">
            <div className="entry-modal-heading">
              <div><span className="eyebrow">CUSTOMER PROFILE</span><h2 id="customer-details-title">{viewingCustomer.name}</h2></div>
              <button className="modal-close" onClick={() => setViewingCustomer(null)} aria-label="Close customer details">×</button>
            </div>
            <dl className="customer-detail-grid">
              <div><dt>Customer code</dt><dd>{viewingCustomer.code || "Not provided"}</dd></div>
              <div><dt>Status</dt><dd><span className={`status-pill ${viewingCustomer.status.toLowerCase()}`}><i />{viewingCustomer.status}</span></dd></div>
              <div><dt>Contact person</dt><dd>{viewingCustomer.contactPerson || "Not provided"}</dd></div>
              <div><dt>Email</dt><dd>{viewingCustomer.email || "Not provided"}</dd></div>
              <div><dt>Phone</dt><dd>{viewingCustomer.phone || "Not provided"}</dd></div>
              <div><dt>Tax ID / GSTIN</dt><dd>{viewingCustomer.taxNumber || "Not provided"}</dd></div>
              <div className="customer-detail-address"><dt>Billing / business address</dt><dd>{viewingCustomer.address || "Not provided"}</dd></div>
            </dl>
            <div className="entry-form-actions">
              <button type="button" className="cancel-entry" onClick={() => setViewingCustomer(null)}>Close</button>
              {canEdit && <button type="button" className="save-entry" onClick={() => { setViewingCustomer(null); openEditRecord(viewingCustomer); }}>Edit customer</button>}
            </div>
          </section>
        </div>
      )}

      {dialogOpen && (
        <div className="entry-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialogOpen(false); }}>
          <section className={`entry-modal master-modal${section === "customers" ? " customer-master-modal" : ""}`} role="dialog" aria-modal="true" aria-labelledby="master-modal-title">
            <div className={`entry-modal-heading${section === "customers" ? " customer-master-modal-heading" : ""}`}>
              {section === "customers" ? (
                <div className="customer-master-heading">
                  <span className="customer-master-heading-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="8" r="3.2" /><path d="M5 20v-1.4A4.6 4.6 0 0 1 9.6 14h4.8a4.6 4.6 0 0 1 4.6 4.6V20" /></svg>
                  </span>
                  <div className="customer-master-heading-copy">
                    <span className="eyebrow">{editingId ? "CUSTOMER PROFILE" : "CUSTOMER RECORD"}</span>
                    <h2 id="master-modal-title">{editingId ? "Edit customer" : "Add customer"}</h2>
                    <p>{editingId ? "Update contact and billing details." : "Create a customer with contact and billing details."}</p>
                  </div>
                </div>
              ) : (
                <div><span className="eyebrow">{editingId ? "UPDATE COMPANY DATA" : "MASTER DATA"}</span><h2 id="master-modal-title">{editingId ? "Edit" : "Add"} {sectionInfo.singular}</h2></div>
              )}
              <button className="modal-close" onClick={() => setDialogOpen(false)} aria-label="Close dialog">×</button>
            </div>
            {storageError && <div className="storage-notice master-form-error" role="alert">{storageError}</div>}
            <form className={`entry-form master-form${section === "customers" ? " customer-master-form" : ""}`} onSubmit={saveRecord}>
              {renderMasterFields()}
              <div className="entry-form-actions"><button type="button" className="cancel-entry" onClick={() => setDialogOpen(false)}>Cancel</button><button type="submit" className="save-entry">{editingId ? "Save changes" : `Save ${sectionInfo.singular}`}</button></div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}

export default function MastersPage() {
  return <MastersWorkspace />;
}

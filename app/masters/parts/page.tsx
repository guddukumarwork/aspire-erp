"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";

type Part = {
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

type SearchOption = {
  value: string;
  label: string;
};

function SearchableSelect({
  name,
  label,
  options,
  defaultValue = "",
  disabled = false,
  hint,
}: {
  name: string;
  label: string;
  options: SearchOption[];
  defaultValue?: string;
  disabled?: boolean;
  hint?: ReactNode;
}) {
  const selectedOption = options.find((option) => option.value === defaultValue);
  const [selectedValue, setSelectedValue] = useState(selectedOption?.value ?? "");
  const [query, setQuery] = useState(selectedOption?.label ?? "");
  const [open, setOpen] = useState(false);
  const currentOption = options.find((option) => option.value === selectedValue);
  const filteredOptions = options.filter((option) => option.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));

  function updateQuery(value: string) {
    setQuery(value);
  }

  return (
    <label className="form-field searchable-select-field">
      <span>{label} <b>*</b></span>
      <div className="searchable-select-control">
        <input type="hidden" name={name} value={selectedValue} />
        <button
          type="button"
          className="searchable-select-trigger"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={`${name}-options`}
          aria-label={`${label}: ${currentOption?.label ?? "Select an option"}`}
          disabled={disabled}
          onClick={() => { setQuery(""); setOpen(!open); }}
        >
          <span>{currentOption?.label ?? "Select an option"}</span><span className="searchable-select-chevron" aria-hidden="true">⌄</span>
        </button>
        {open && !disabled && (
          <div className="searchable-select-menu">
            <input
              type="search"
              className="searchable-select-search"
              aria-label={`Search ${label}`}
              placeholder={`Search ${label.toLowerCase()}...`}
              autoComplete="off"
              autoFocus
              value={query}
              onChange={(event) => updateQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") setOpen(false);
                if (event.key === "Enter" && filteredOptions.length > 0) {
                  event.preventDefault();
                  setSelectedValue(filteredOptions[0].value);
                  setOpen(false);
                }
              }}
            />
            <ul className="searchable-select-options" id={`${name}-options`} role="listbox" aria-label={`${label} options`}>
              {filteredOptions.map((option) => (
                <li key={option.value}>
                  <button
                    type="button"
                    role="option"
                    aria-selected={selectedValue === option.value}
                    onClick={() => {
                      setSelectedValue(option.value);
                      setQuery("");
                      setOpen(false);
                    }}
                  >
                    {option.label}
                  </button>
                </li>
              ))}
              {filteredOptions.length === 0 && <li className="searchable-select-empty">No matching options</li>}
            </ul>
          </div>
        )}
      </div>
      {hint && <small className="incoming-field-hint">{hint}</small>}
    </label>
  );
}

const storageKey = "aspire-erp-parts";
const storageUnavailable = "__aspire_erp_parts_storage_unavailable__";
const storageChangedEvent = "aspire-erp-parts-updated";
const customersStorageKey = "aspire-erp-master-records";
const customersStorageUnavailable = "__aspire_erp_master_storage_unavailable__";
const customersChangedEvent = "aspire-erp-masters-updated";
const assetOwnersStorageKey = "aspire-erp-part-asset-owners";
const assetOwnersStorageUnavailable = "__aspire_erp_part_options_storage_unavailable__";
const assetOwnersChangedEvent = "aspire-erp-part-asset-owners-updated";
const categoriesStorageKey = "aspire-erp-part-hardware-categories";
const categoriesChangedEvent = "aspire-erp-part-hardware-categories-updated";
const itemNamesStorageKey = "aspire-erp-part-item-names";
const itemNamesChangedEvent = "aspire-erp-part-item-names-updated";
const inventoryCategoriesStorageKey = "aspire-erp-part-inventory-categories";
const inventoryCategoriesChangedEvent = "aspire-erp-part-inventory-categories-updated";

function subscribeToParts(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(storageChangedEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(storageChangedEvent, onChange);
  };
}

function getPartsSnapshot() {
  try {
    return window.localStorage.getItem(storageKey) ?? "[]";
  } catch {
    return storageUnavailable;
  }
}

function getServerPartsSnapshot() {
  return null;
}

function subscribeToMasterData(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(customersChangedEvent, onChange);
  window.addEventListener(assetOwnersChangedEvent, onChange);
  window.addEventListener(categoriesChangedEvent, onChange);
  window.addEventListener(itemNamesChangedEvent, onChange);
  window.addEventListener(inventoryCategoriesChangedEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(customersChangedEvent, onChange);
    window.removeEventListener(assetOwnersChangedEvent, onChange);
    window.removeEventListener(categoriesChangedEvent, onChange);
    window.removeEventListener(itemNamesChangedEvent, onChange);
    window.removeEventListener(inventoryCategoriesChangedEvent, onChange);
  };
}

function getCustomersSnapshot() {
  try {
    return window.localStorage.getItem(customersStorageKey) ?? "[]";
  } catch {
    return customersStorageUnavailable;
  }
}

function getAssetOwnersSnapshot() {
  try {
    return window.localStorage.getItem(assetOwnersStorageKey) ?? "[]";
  } catch {
    return assetOwnersStorageUnavailable;
  }
}

function getCategoriesSnapshot() {
  try {
    return window.localStorage.getItem(categoriesStorageKey) ?? "[]";
  } catch {
    return assetOwnersStorageUnavailable;
  }
}

function getItemNamesSnapshot() {
  try {
    return window.localStorage.getItem(itemNamesStorageKey);
  } catch {
    return assetOwnersStorageUnavailable;
  }
}

function getInventoryCategoriesSnapshot() {
  try {
    return window.localStorage.getItem(inventoryCategoriesStorageKey);
  } catch {
    return assetOwnersStorageUnavailable;
  }
}

function readOptionList(value: string | null, unavailableSentinel: string, label: string) {
  if (value === unavailableSentinel) return { options: [] as string[], error: `${label} data is unavailable. Check browser storage and try again.` };
  try {
    const parsed: unknown = JSON.parse(value ?? "[]");
    if (!Array.isArray(parsed) || !parsed.every((item) => typeof item === "string" && item.trim().length > 0)) {
      throw new Error(`Invalid ${label}`);
    }
    return { options: parsed as string[], error: "" };
  } catch {
    return { options: [] as string[], error: `Saved ${label} data has an invalid format. Fix the master list before adding parts.` };
  }
}

function isPart(value: unknown): value is Part {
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

export default function PartsPage() {
  const snapshot = useSyncExternalStore(subscribeToParts, getPartsSnapshot, getServerPartsSnapshot);
  const masterDataSnapshot = useSyncExternalStore(subscribeToMasterData, getCustomersSnapshot, getServerPartsSnapshot);
  const assetOwnersSnapshot = useSyncExternalStore(subscribeToMasterData, getAssetOwnersSnapshot, getServerPartsSnapshot);
  const categoriesSnapshot = useSyncExternalStore(subscribeToMasterData, getCategoriesSnapshot, getServerPartsSnapshot);
  const itemNamesSnapshot = useSyncExternalStore(subscribeToMasterData, getItemNamesSnapshot, getServerPartsSnapshot);
  const inventoryCategoriesSnapshot = useSyncExternalStore(subscribeToMasterData, getInventoryCategoriesSnapshot, getServerPartsSnapshot);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingPart, setEditingPart] = useState<Part | null>(null);
  const [actionError, setActionError] = useState("");

  const loaded = useMemo(() => {
    if (snapshot === null) return { parts: [] as Part[], error: "" };
    if (snapshot === storageUnavailable) {
      return { parts: [] as Part[], error: "Browser storage is unavailable. Enable storage to use the Parts workspace." };
    }
    try {
      const parsed: unknown = JSON.parse(snapshot);
      if (!Array.isArray(parsed) || !parsed.every(isPart)) throw new Error("Invalid part records");
      return { parts: parsed, error: "" };
    } catch {
      return { parts: [] as Part[], error: "Saved parts data has an invalid format. Clear this browser's saved parts data to continue." };
    }
  }, [snapshot]);

  const customers = useMemo(() => {
    if (masterDataSnapshot === customersStorageUnavailable) return { records: [] as { id: string; name: string; status: string }[], error: "Customer data is unavailable. Check browser storage and try again." };
    try {
      const parsed: unknown = JSON.parse(masterDataSnapshot ?? "[]");
      if (!Array.isArray(parsed)) throw new Error("Invalid customer records");
      const customerRecords = parsed.filter((record): record is Record<string, unknown> => Boolean(record) && typeof record === "object" && (record as Record<string, unknown>).kind === "customer");
      if (!customerRecords.every((record) => typeof record.id === "string" && typeof record.name === "string" && (record.status === "Active" || record.status === "Inactive"))) {
        throw new Error("Invalid customer records");
      }
      return {
        records: customerRecords.map((record) => ({ id: record.id as string, name: record.name as string, status: record.status as string })),
        error: "",
      };
    } catch {
      return { records: [] as { id: string; name: string; status: string }[], error: "Saved customer data has an invalid format. Fix the customer records before adding parts." };
    }
  }, [masterDataSnapshot]);

  const assetOwners = useMemo(
    () => readOptionList(assetOwnersSnapshot, assetOwnersStorageUnavailable, "asset owner"),
    [assetOwnersSnapshot],
  );
  const hardwareCategories = useMemo(
    () => readOptionList(categoriesSnapshot, assetOwnersStorageUnavailable, "hardware category"),
    [categoriesSnapshot],
  );
  const itemNames = useMemo(
    () => readOptionList(itemNamesSnapshot, assetOwnersStorageUnavailable, "item name"),
    [itemNamesSnapshot],
  );
  const inventoryCategories = useMemo(
    () => readOptionList(inventoryCategoriesSnapshot, assetOwnersStorageUnavailable, "inventory category"),
    [inventoryCategoriesSnapshot],
  );

  const categories = useMemo(
    () => [...new Set([...hardwareCategories.options, ...loaded.parts.map((part) => part.hardwareCategory)])].sort((left, right) => left.localeCompare(right)),
    [hardwareCategories.options, loaded.parts],
  );
  const query = search.trim().toLowerCase();
  const visibleParts = loaded.parts
    .filter((part) => !categoryFilter || part.hardwareCategory === categoryFilter)
    .filter((part) => !query || [
      part.customerName,
      part.assetOwnerName,
      part.hardwareCategory,
      part.inventoryCategory ?? "",
      part.itemName,
      part.itemDescription,
      part.partNo,
      part.orderingPartNo ?? "",
    ].some((value) => value.toLowerCase().includes(query)))
    .sort((left, right) => left.itemName.localeCompare(right.itemName));

  function openNewPart() {
    setActionError("");
    setEditingPart(null);
    setDialogOpen(true);
  }

  function savePart(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const requiredFields = [
      "customerId",
      "assetOwnerName",
      "hardwareCategory",
      "inventoryCategory",
      "itemName",
      "partNo",
      "orderingPartNo",
      "itemDescription",
    ];
    if (requiredFields.some((field) => !String(formData.get(field) ?? "").trim())) {
      setActionError("Complete every required field before saving the part.");
      return;
    }
    const customerId = String(formData.get("customerId"));
    const selectedCustomer = customers.records.find((customer) => customer.id === customerId);
    const isLegacyCustomer = Boolean(editingPart && !editingPart.customerId && customerId === editingPart.customerName);
    if ((!selectedCustomer && !isLegacyCustomer) || (selectedCustomer && selectedCustomer.status !== "Active" && customerId !== editingPart?.customerId)) {
      setActionError("Select a customer from the Customer Master list.");
      return;
    }
    const assetOwnerName = String(formData.get("assetOwnerName")).trim();
    if (!assetOwners.options.includes(assetOwnerName) && assetOwnerName !== editingPart?.assetOwnerName) {
      setActionError("Select an asset owner from the Asset Owner Name master list.");
      return;
    }
    const hardwareCategory = String(formData.get("hardwareCategory")).trim();
    if (!hardwareCategories.options.includes(hardwareCategory) && hardwareCategory !== editingPart?.hardwareCategory) {
      setActionError("Select a hardware category from the Hardware Category master list.");
      return;
    }
    const inventoryCategory = String(formData.get("inventoryCategory")).trim();
    if (!inventoryCategories.options.includes(inventoryCategory) && inventoryCategory !== editingPart?.inventoryCategory) {
      setActionError("Select an inventory category from the Inventory Category master list.");
      return;
    }
    const itemName = String(formData.get("itemName")).trim();
    if (!itemNames.options.includes(itemName) && itemName !== editingPart?.itemName) {
      setActionError("Select an item name from the Item Name master list.");
      return;
    }
    const part: Part = {
      id: editingPart?.id ?? crypto.randomUUID(),
      ...(selectedCustomer ? { customerId: selectedCustomer.id } : {}),
      customerName: selectedCustomer?.name ?? editingPart?.customerName ?? "",
      assetOwnerName,
      hardwareCategory,
      inventoryCategory,
      itemName,
      itemDescription: String(formData.get("itemDescription")).trim(),
      partNo: String(formData.get("partNo")).trim(),
      orderingPartNo: String(formData.get("orderingPartNo")).trim(),
    };
    const nextParts = editingPart
      ? loaded.parts.map((item) => item.id === editingPart.id ? part : item)
      : [part, ...loaded.parts];

    try {
      window.localStorage.setItem(storageKey, JSON.stringify(nextParts));
      setActionError("");
      setDialogOpen(false);
      window.dispatchEvent(new Event(storageChangedEvent));
    } catch {
      setActionError("Your part could not be saved in this browser. Check available storage and try again.");
    }
  }

  function deletePart(part: Part) {
    if (!window.confirm(`Delete part ${part.partNo}? This cannot be undone.`)) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(loaded.parts.filter((item) => item.id !== part.id)));
      setActionError("");
      window.dispatchEvent(new Event(storageChangedEvent));
    } catch {
      setActionError("This part could not be deleted from this browser. Check available storage and try again.");
    }
  }

  const storageError = actionError || loaded.error || customers.error || assetOwners.error || hardwareCategories.error || itemNames.error || inventoryCategories.error;
  const activeCustomers = customers.records.filter((customer) => customer.status === "Active");
  const customerOptions = [
    ...activeCustomers.map((customer) => ({ value: customer.id, label: customer.name })),
    ...(editingPart?.customerId
      && !activeCustomers.some((customer) => customer.id === editingPart.customerId)
      && customers.records.find((customer) => customer.id === editingPart.customerId)
      ? [{ value: editingPart.customerId, label: `${customers.records.find((customer) => customer.id === editingPart.customerId)?.name ?? editingPart.customerName} (inactive)` }]
      : []),
    ...(!editingPart?.customerId && editingPart && !customers.records.some((customer) => customer.name === editingPart.customerName)
      ? [{ value: editingPart.customerName, label: `${editingPart.customerName} (saved value)` }]
      : []),
  ];
  const assetOwnerOptions = [
    ...assetOwners.options.map((owner) => ({ value: owner, label: owner })),
    ...(editingPart?.assetOwnerName && !assetOwners.options.includes(editingPart.assetOwnerName)
      ? [{ value: editingPart.assetOwnerName, label: `${editingPart.assetOwnerName} (saved value)` }]
      : []),
  ];
  const hardwareCategoryOptions = [
    ...hardwareCategories.options.map((category) => ({ value: category, label: category })),
    ...(editingPart?.hardwareCategory && !hardwareCategories.options.includes(editingPart.hardwareCategory)
      ? [{ value: editingPart.hardwareCategory, label: `${editingPart.hardwareCategory} (saved value)` }]
      : []),
  ];
  const itemNameOptions = [
    ...itemNames.options.map((itemName) => ({ value: itemName, label: itemName })),
    ...(editingPart?.itemName && !itemNames.options.includes(editingPart.itemName)
      ? [{ value: editingPart.itemName, label: `${editingPart.itemName} (saved value)` }]
      : []),
  ];
  const inventoryCategoryOptions = [
    ...inventoryCategories.options.map((category) => ({ value: category, label: category })),
    ...(editingPart?.inventoryCategory && !inventoryCategories.options.includes(editingPart.inventoryCategory)
      ? [{ value: editingPart.inventoryCategory, label: `${editingPart.inventoryCategory} (saved value)` }]
      : []),
  ];

  return (
    <main className="dashboard-shell">
      <aside className="sidebar">
        <Link href="/" className="sidebar-brand" aria-label="Aspire ERP home">
          <Image src="/aspire-logo.png" alt="Aspire Infocom Technology" width={768} height={768} className="sidebar-logo" priority />
        </Link>
        <div className="workspace-switcher">
          <span className="workspace-avatar">A</span>
          <span className="workspace-name"><b>Aspire Infocom</b><small>Enterprise workspace</small></span>
          <span className="workspace-chevron" aria-hidden="true">⌄</span>
        </div>
        <span className="sidebar-section-label">WORKSPACE</span>
        <nav className="sidebar-nav" aria-label="Main navigation">
          <details className="sidebar-nav-group" open>
            <summary className="nav-item active" data-label="Master" aria-current="page">
              <span className="nav-icon" aria-hidden="true">▦</span>Master<span className="nav-group-chevron" aria-hidden="true">⌄</span>
            </summary>
            <div className="sidebar-subnav" aria-label="Master submenu">
              <Link className="nav-subitem" href="/masters/resources" data-label="Add Resource"><span aria-hidden="true">＋</span>Add Resource</Link>
              <Link className="nav-subitem" href="/masters/customers" data-label="Add Customer"><span aria-hidden="true">＋</span>Add Customer</Link>
              <Link className="nav-subitem active" href="/masters/parts" data-label="Parts" aria-current="page"><span aria-hidden="true">▤</span>Parts</Link>
              <Link className="nav-subitem" href="/masters/asset-owners" data-label="Asset Owner Name"><span aria-hidden="true">♙</span>Asset Owner Name</Link>
              <Link className="nav-subitem" href="/masters/hardware-categories" data-label="Hardware Category"><span aria-hidden="true">▦</span>Hardware Category</Link>
              <Link className="nav-subitem" href="/masters/item-names" data-label="Item Name"><span aria-hidden="true">▧</span>Item Name</Link>
              <Link className="nav-subitem" href="/masters/inventory-categories" data-label="Inventory Category"><span aria-hidden="true">▦</span>Inventory Category</Link>
              <Link className="nav-subitem" href="/masters/warehouse-columns" data-label="Warehouse Columns"><span aria-hidden="true">▤</span>Warehouse Columns</Link>
              <Link className="nav-subitem" href="/masters/warehouse-locations" data-label="Warehouse Location"><span aria-hidden="true">⌖</span>Warehouse Location</Link>
              <Link className="nav-subitem" href="/masters/incoming-part-statuses" data-label="Incoming Part Status"><span aria-hidden="true">✓</span>Incoming Part Status</Link>
            </div>
          </details>
          <Link className="nav-item" href="/dashboard#overview" data-label="Inword"><span className="nav-icon" aria-hidden="true">▤</span>Inword</Link>
          <Link className="nav-item" href="/dashboard#overview" data-label="Outword"><span className="nav-icon" aria-hidden="true">▧</span>Outword</Link>
          <Link className="nav-item" href="/dashboard#overview" data-label="MIS"><span className="nav-icon" aria-hidden="true">▥</span>MIS</Link>
        </nav>
      </aside>

      <section className="dashboard-main">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span>/</span><span>Master</span><span>/</span><b>Parts</b></div>
          <div className="topbar-actions"><span className="topbar-avatar">AK</span></div>
        </header>

        <div className="dashboard-content parts-content">
          <div className="parts-heading">
            <div><span className="eyebrow">MASTER DATA</span><h1>Parts</h1><p>View, search, and manage your hardware parts.</p></div>
            <button className="account-action income-action" onClick={openNewPart}><span>＋</span> Add part</button>
          </div>

          {storageError && <div className="storage-notice" role="alert">{storageError}</div>}

          <section className="panel parts-panel" aria-label="Parts list">
            <div className="parts-panel-heading">
              <div><h2>Parts list</h2><p>{loaded.parts.length} {loaded.parts.length === 1 ? "part" : "parts"} in your workspace.</p></div>
            </div>
            <div className="parts-toolbar">
              <label className="transaction-search">
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3" /><path d="m16 16 4 4" /></svg>
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search parts..." aria-label="Search parts" />
              </label>
              <label className="parts-category-filter"><span>Hardware category</span>
                <select aria-label="Filter by hardware category" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
                  <option value="">All categories</option>
                  {categories.map((category) => <option key={category} value={category}>{category}</option>)}
                </select>
              </label>
              <span className="master-count">{visibleParts.length} {visibleParts.length === 1 ? "part" : "parts"}</span>
            </div>
            <div className="orders-table-wrap parts-table-wrap">
              <table className="orders-table parts-table">
                <thead><tr><th>CUSTOMER</th><th>ASSET OWNER</th><th>HARDWARE CATEGORY</th><th>INVENTORY CATEGORY</th><th>ITEM / DESCRIPTION</th><th>PART NO.</th><th>ORDER PART NO.</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
                <tbody>
                  {visibleParts.map((part) => (
                    <tr key={part.id}>
                      <td>{customers.records.find((customer) => customer.id === part.customerId)?.name ?? part.customerName}</td>
                      <td>{part.assetOwnerName}</td>
                      <td><span className="part-category-pill">{part.hardwareCategory}</span></td>
                      <td><span className="part-category-pill inventory-category-pill">{part.inventoryCategory || "—"}</span></td>
                      <td><span className="part-item-name">{part.itemName}</span><small className="part-item-description">{part.itemDescription || "No description"}</small></td>
                      <td className="part-number">{part.partNo}</td>
                      <td className="part-ordering-number">{part.orderingPartNo || "—"}</td>
                      <td className="entry-actions"><button onClick={() => { setActionError(""); setEditingPart(part); setDialogOpen(true); }}>Edit</button><button onClick={() => deletePart(part)}>Delete</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {visibleParts.length === 0 && (
                <div className="transactions-empty">
                  <span className="empty-ledger-icon">▤</span>
                  <strong>{loaded.parts.length === 0 ? "No parts yet" : "No matching parts"}</strong>
                  <p>{loaded.parts.length === 0 ? "Add a part to start building your parts list." : "Try a different search or hardware category."}</p>
                  {loaded.parts.length === 0 && <button className="empty-add-income" onClick={openNewPart}>Add part</button>}
                </div>
              )}
            </div>
            <div className="transactions-footer"><span>Showing {visibleParts.length} of {loaded.parts.length} parts</span><span>Parts are saved in this browser</span></div>
          </section>
          <footer className="dashboard-footer"><span>© 2026 Aspire Infocom Technology</span><span>All systems operational <i /></span></footer>
        </div>
      </section>

      {dialogOpen && (
        <div className="entry-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialogOpen(false); }}>
          <section className="entry-modal part-modal" role="dialog" aria-modal="true" aria-labelledby="part-modal-title">
            <div className="entry-modal-heading">
              <div><span className="eyebrow">MASTER DATA</span><h2 id="part-modal-title">{editingPart ? "Edit part" : "Add part"}</h2></div>
              <button className="modal-close" onClick={() => setDialogOpen(false)} aria-label="Close dialog">×</button>
            </div>
            {storageError && <div className="storage-notice master-form-error" role="alert">{storageError}</div>}
            <form className="entry-form part-form" onSubmit={savePart}>
              <div className="form-field-row">
                <SearchableSelect
                  name="customerId"
                  label="Customer name"
                  options={customerOptions}
                  defaultValue={editingPart?.customerId ?? customers.records.find((customer) => customer.name === editingPart?.customerName)?.id ?? (editingPart && !customers.records.some((customer) => customer.name === editingPart.customerName) ? editingPart.customerName : "")}
                  disabled={customers.error !== "" || customerOptions.length === 0}
                  hint={activeCustomers.length === 0 && !customers.error ? <>Add an active customer in <Link href="/masters/customers">Customer Master</Link> to continue.</> : undefined}
                />
                <SearchableSelect
                  name="assetOwnerName"
                  label="Asset owner name"
                  options={assetOwnerOptions}
                  defaultValue={editingPart?.assetOwnerName ?? ""}
                  disabled={assetOwners.error !== "" || assetOwnerOptions.length === 0}
                  hint={assetOwners.options.length === 0 && !assetOwners.error ? <>Add an asset owner in <Link href="/masters/asset-owners">Asset Owner Name Master</Link>.</> : undefined}
                />
              </div>
              <div className="form-field-row">
                <SearchableSelect
                  name="hardwareCategory"
                  label="Hardware category"
                  options={hardwareCategoryOptions}
                  defaultValue={editingPart?.hardwareCategory ?? ""}
                  disabled={hardwareCategories.error !== "" || hardwareCategoryOptions.length === 0}
                  hint={hardwareCategories.options.length === 0 && !hardwareCategories.error ? <>Add a category in <Link href="/masters/hardware-categories">Hardware Category Master</Link>.</> : undefined}
                />
                <SearchableSelect
                  name="inventoryCategory"
                  label="Inventory category"
                  options={inventoryCategoryOptions}
                  defaultValue={editingPart?.inventoryCategory ?? ""}
                  disabled={inventoryCategories.error !== "" || inventoryCategoryOptions.length === 0}
                  hint={inventoryCategories.options.length === 0 && !inventoryCategories.error ? <>Add a category in <Link href="/masters/inventory-categories">Inventory Category Master</Link>.</> : undefined}
                />
              </div>
              <div className="form-field-row">
                <SearchableSelect
                  name="itemName"
                  label="Item name"
                  options={itemNameOptions}
                  defaultValue={editingPart?.itemName ?? ""}
                  disabled={itemNames.error !== "" || itemNameOptions.length === 0}
                  hint={itemNames.options.length === 0 && !itemNames.error ? <>Add an item name in <Link href="/masters/item-names">Item Name Master</Link>.</> : undefined}
                />
                <label className="form-field"><span>Part no. <b>*</b></span><input name="partNo" defaultValue={editingPart?.partNo ?? ""} maxLength={60} required /></label>
              </div>
              <label className="form-field"><span>Order part no. <b>*</b></span><input name="orderingPartNo" defaultValue={editingPart?.orderingPartNo ?? ""} maxLength={60} required /></label>
              <label className="form-field"><span>Item description <b>*</b></span><textarea name="itemDescription" defaultValue={editingPart?.itemDescription ?? ""} maxLength={500} rows={3} required /></label>
              <div className="entry-form-actions"><button type="button" className="cancel-entry" onClick={() => setDialogOpen(false)}>Cancel</button><button type="submit" className="save-entry">{editingPart ? "Save changes" : "Save part"}</button></div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}

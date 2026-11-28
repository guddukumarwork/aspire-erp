"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import {
  USER_MASTER_OPTIONS,
  USER_MASTER_OPTIONS_STORAGE_UNAVAILABLE,
  type UserMasterOptionKind,
} from "@/constants/user-master-options";
import { getErpValue, setErpValue } from "@/lib/utils/erp-storage";
import { getUserMasterOptions, setUserMasterOptions } from "@/lib/utils/user-master-options";
import { useErpPermission, useErpUser } from "@/components/layout/erp-data-provider";
import type { PermissionModuleId } from "@/constants/module-permissions";

type PartOptionKind = "asset-owner" | "product-category" | "project-name" | "hardware-category" | "item-name" | "inventory-category" | "warehouse-location" | "incoming-part-status" | "part-number" | "ordering-part-number" | UserMasterOptionKind;

const optionSettings: Record<PartOptionKind, { label: string; singular: string; storageKey: string; eventName: string }> = {
  "asset-owner": {
    label: "Asset Owner Name",
    singular: "asset owner",
    storageKey: "aspire-erp-part-asset-owners",
    eventName: "aspire-erp-part-asset-owners-updated",
  },
  "product-category": {
    label: "Product Category",
    singular: "product category",
    storageKey: "aspire-erp-product-categories",
    eventName: "aspire-erp-product-categories-updated",
  },
  "project-name": {
    label: "Project Name",
    singular: "project name",
    storageKey: "aspire-erp-project-names",
    eventName: "aspire-erp-project-names-updated",
  },
  "hardware-category": {
    label: "Hardware Category",
    singular: "hardware category",
    storageKey: "aspire-erp-part-hardware-categories",
    eventName: "aspire-erp-part-hardware-categories-updated",
  },
  "item-name": {
    label: "Item Name",
    singular: "item name",
    storageKey: "aspire-erp-part-item-names",
    eventName: "aspire-erp-part-item-names-updated",
  },
  "inventory-category": {
    label: "Inventory Category",
    singular: "inventory category",
    storageKey: "aspire-erp-part-inventory-categories",
    eventName: "aspire-erp-part-inventory-categories-updated",
  },
  "warehouse-location": {
    label: "Warehouse Location",
    singular: "warehouse location",
    storageKey: "aspire-erp-incoming-warehouse-locations",
    eventName: "aspire-erp-incoming-warehouse-locations-updated",
  },
  "incoming-part-status": {
    label: "Incoming Part Status",
    singular: "incoming part status",
    storageKey: "aspire-erp-incoming-part-statuses",
    eventName: "aspire-erp-incoming-part-statuses-updated",
  },
  "part-number": {
    label: "Part No.",
    singular: "part number",
    storageKey: "aspire-erp-part-part-numbers",
    eventName: "aspire-erp-part-part-numbers-updated",
  },
  "ordering-part-number": {
    label: "Order Part No.",
    singular: "order part number",
    storageKey: "aspire-erp-part-ordering-part-numbers",
    eventName: "aspire-erp-part-ordering-part-numbers-updated",
  },
  department: {
    ...USER_MASTER_OPTIONS.department,
  },
  designation: {
    ...USER_MASTER_OPTIONS.designation,
  },
  "office-location": {
    ...USER_MASTER_OPTIONS["office-location"],
  },
};
const optionPermissionModules: Record<Exclude<PartOptionKind, "warehouse-location">, PermissionModuleId> = {
  "asset-owner": "asset-owners",
  "product-category": "product-categories",
  "project-name": "project-names",
  "hardware-category": "hardware-categories",
  "item-name": "item-names",
  "inventory-category": "inventory-categories",
  "incoming-part-status": "incoming-part-statuses",
  "part-number": "parts",
  "ordering-part-number": "parts",
  department: "departments",
  designation: "designations",
  "office-location": "office-locations",
};

function subscribeToOptions(eventName: string, onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(eventName, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(eventName, onChange);
  };
}

function getServerOptionsSnapshot() {
  return null;
}

function isUserMasterOption(kind: PartOptionKind): kind is UserMasterOptionKind {
  return Object.prototype.hasOwnProperty.call(USER_MASTER_OPTIONS, kind);
}

function getOptionUsage(kind: PartOptionKind) {
  if (kind === "department" || kind === "designation" || kind === "office-location") {
    return "Available for user profiles";
  }
  if (kind === "warehouse-location" || kind === "incoming-part-status") {
    return "Available for incoming material";
  }
  if (kind === "product-category") return "Available for products and parts";
  if (kind === "project-name") return "Available in project forms";
  return "Available for part records";
}

function OptionTypeIcon({ kind }: { kind: PartOptionKind }) {
  if (kind === "department") {
    return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 20V7.5L12 4l8 3.5V20M8 10h1m6 0h1m-8 4h1m6 0h1M10 20v-3h4v3" /></svg>;
  }
  if (kind === "designation") {
    return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="4.5" y="5.5" width="15" height="13" rx="2" /><circle cx="9.5" cy="10" r="2" /><path d="M6.8 16a3.1 3.1 0 0 1 5.4 0m1.3-6h3m-3 3h3m-3 3h2" /></svg>;
  }
  if (kind === "office-location") {
    return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></svg>;
  }
  if (kind === "asset-owner") {
    return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="8" r="3" /><path d="M5 20v-1.2A4.8 4.8 0 0 1 9.8 14h4.4a4.8 4.8 0 0 1 4.8 4.8V20" /></svg>;
  }
  if (kind === "product-category") {
    return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 5h16v14H4z" /><path d="M8 9h8m-8 4h5" /><circle cx="17" cy="15" r="2" /></svg>;
  }
  if (kind === "project-name") {
    return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 7h16v13H4zM8 7V4h8v3" /><path d="M4 12h16m-10 0v2h4v-2" /></svg>;
  }
  if (kind === "hardware-category") {
    return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" /><path d="M9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4" /><path d="M10 10h4v4h-4z" /></svg>;
  }
  if (kind === "item-name") {
    return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m20 13-7 7-9-9V4h7l9 9Z" /><circle cx="8.5" cy="8.5" r="1.2" /></svg>;
  }
  if (kind === "inventory-category") {
    return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m12 3 8 4-8 4-8-4 8-4Z" /><path d="m4 12 8 4 8-4M4 17l8 4 8-4M12 11v5" /></svg>;
  }
  if (kind === "incoming-part-status") {
    return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16.5 9" /></svg>;
  }
  if (kind === "warehouse-location") {
    return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 20V8l9-5 9 5v12H3Z" /><path d="M7 20v-6h10v6m-7-6v6m4-6v6M7 9h2m6 0h2" /></svg>;
  }
  if (kind === "part-number") {
    return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 4h14v16H5z" /><path d="M9 9h6m-6 4h6m-5-7-2 12m8-12-2 12" /></svg>;
  }
  if (kind === "ordering-part-number") {
    return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 6h2m-2 6h2m-2 6h2m4-12h8m-8 6h8m-8 6h8" /><path d="m3.5 6 .8-.8V7m-.8 4.5.8-.8V13m-.8 4.5.8-.8V19" /></svg>;
  }
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 6h14M5 12h14M5 18h14" /><circle cx="3" cy="6" r=".7" /><circle cx="3" cy="12" r=".7" /><circle cx="3" cy="18" r=".7" /></svg>;
}

export function PartOptionsMasterPage({ kind }: { kind: PartOptionKind }) {
  const settings = optionSettings[kind];
  const supportsBulkInput = kind === "part-number" || kind === "ordering-part-number";
  const isDepartmentPage = kind === "department";
  const pageDescription = isDepartmentPage
    ? "Organize departments available on user profiles."
    : kind === "designation"
      ? "Manage job titles and roles available on user profiles."
      : supportsBulkInput
        ? `Add multiple ${settings.singular} values to this list before saving them together.`
      : `${getOptionUsage(kind)}. Maintain the options available in related forms.`;
  const user = useErpUser();
  const permissionModule = kind === "warehouse-location" ? "incoming-material" : optionPermissionModules[kind];
  const hasAddPermission = useErpPermission(permissionModule, "add");
  const hasDeletePermission = useErpPermission(permissionModule, "delete");
  const canManageWarehouseLocations = user?.role === "Super Admin";
  const canAdd = kind === "warehouse-location" ? canManageWarehouseLocations : hasAddPermission;
  const canDelete = kind === "warehouse-location" ? canManageWarehouseLocations : hasDeletePermission;
  const snapshot = useSyncExternalStore(
    (onChange) => subscribeToOptions(settings.eventName, onChange),
    () => {
      try {
        return isUserMasterOption(kind) ? getUserMasterOptions(kind) : getErpValue(settings.storageKey);
      } catch {
        return isUserMasterOption(kind)
          ? USER_MASTER_OPTIONS_STORAGE_UNAVAILABLE
          : "__aspire_erp_part_options_storage_unavailable__";
      }
    },
    getServerOptionsSnapshot,
  );
  const [optionName, setOptionName] = useState("");
  const [pendingOptionNames, setPendingOptionNames] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [actionError, setActionError] = useState("");
  const [isAdding, setIsAdding] = useState(false);

  useEffect(() => {
    if (!isAdding) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsAdding(false);
        setOptionName("");
        setPendingOptionNames([]);
        setActionError("");
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isAdding]);

  const loaded = useMemo(() => {
    if (snapshot === null) return { options: [] as string[], error: "" };
    if (snapshot === "__aspire_erp_part_options_storage_unavailable__"
      || snapshot === USER_MASTER_OPTIONS_STORAGE_UNAVAILABLE) {
      return { options: [] as string[], error: "Location data is unavailable. Refresh the page and try again." };
    }
    try {
      const parsed: unknown = JSON.parse(snapshot);
      if (!Array.isArray(parsed) || !parsed.every((item) => typeof item === "string" && item.trim().length > 0)) {
        throw new Error("Invalid master options");
      }
      return { options: parsed as string[], error: "" };
    } catch {
      return { options: [] as string[], error: "Saved master options have an invalid format. Contact a Super Admin." };
    }
  }, [snapshot]);

  const visibleOptions = loaded.options.filter((option) => option.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const error = actionError || loaded.error;

  async function persistOptions(options: string[]) {
    try {
      if (isUserMasterOption(kind)) await setUserMasterOptions(kind, JSON.stringify(options));
      else await setErpValue(settings.storageKey, JSON.stringify(options));
      setActionError("");
      window.dispatchEvent(new Event(settings.eventName));
      return true;
    } catch (caught) {
      const detail = caught instanceof Error ? caught.message : "An unexpected error occurred.";
      setActionError(`${settings.label} could not be saved: ${detail}`);
      return false;
    }
  }

  async function addOption(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canAdd) return;
    const name = optionName.trim();
    if (!name) {
      setActionError(`Enter a ${settings.singular} before adding it.`);
      return;
    }
    if (name.length > 100) {
      setActionError(`${settings.label} must be 100 characters or fewer.`);
      return;
    }
    const normalizedName = name.toLocaleLowerCase();
    const duplicate = loaded.options.some((option) => option.toLocaleLowerCase() === normalizedName)
      || pendingOptionNames.some((option) => option.toLocaleLowerCase() === normalizedName);
    if (duplicate) {
      setActionError(`"${name}" already exists in ${settings.label} or the pending list.`);
      return;
    }

    if (supportsBulkInput) {
      setPendingOptionNames((names) => [...names, name]);
      setOptionName("");
      setActionError("");
      return;
    }

    if (await persistOptions([...loaded.options, name].sort((left, right) => left.localeCompare(right)))) {
      setOptionName("");
      setIsAdding(false);
    }
  }

  async function savePendingOptions() {
    if (!canAdd) return;
    if (optionName.trim()) {
      setActionError("Click Add to include the entered value before saving the list.");
      return;
    }
    if (pendingOptionNames.length === 0) {
      setActionError(`Add at least one ${settings.singular} before saving.`);
      return;
    }
    const existing = new Set(loaded.options.map((option) => option.toLocaleLowerCase()));
    for (const name of pendingOptionNames) {
      const normalizedName = name.toLocaleLowerCase();
      if (existing.has(normalizedName)) {
        setActionError(`"${name}" already exists in ${settings.label}. Remove it from the pending list and try again.`);
        return;
      }
      existing.add(normalizedName);
    }
    const nextOptions = [...loaded.options, ...pendingOptionNames].sort((left, right) => left.localeCompare(right));
    if (await persistOptions(nextOptions)) {
      setPendingOptionNames([]);
      setOptionName("");
      setIsAdding(false);
    }
  }

  async function deleteOption(option: string) {
    if (!canDelete) return;
    if (!window.confirm(`Remove ${option} from ${settings.label}? Existing records will keep their saved value.`)) return;
    await persistOptions(loaded.options.filter((item) => item !== option));
  }

  function closeOptionDialog() {
    setIsAdding(false);
    setOptionName("");
    setPendingOptionNames([]);
    setActionError("");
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
          <span className="workspace-chevron" aria-hidden="true">⌄</span>
        </div>
        <span className="sidebar-section-label">WORKSPACE</span>
        <nav className="sidebar-nav" aria-label="Main navigation">
          <details className="sidebar-nav-group" open>
            <summary className="nav-item active" data-label="Master" aria-current="page">
              <span className="nav-icon" aria-hidden="true">▦</span>Master<span className="nav-group-chevron" aria-hidden="true">⌄</span>
            </summary>
            <div className="sidebar-subnav" aria-label="Master submenu">
              <Link className={`nav-subitem${kind === "product-category" ? " active" : ""}`} href="/masters/product-categories" data-label="Product Category">Product Category</Link>
              <Link className={`nav-subitem${kind === "project-name" ? " active" : ""}`} href="/masters/project-names" data-label="Project Name">Project Name</Link>
              <Link className="nav-subitem" href="/masters/resources" data-label="Add Resource"><span aria-hidden="true">＋</span>Add Resource</Link>
              <Link className="nav-subitem" href="/masters/customers" data-label="Add Customer"><span aria-hidden="true">＋</span>Add Customer</Link>
              <Link className="nav-subitem" href="/masters/parts" data-label="Parts"><span aria-hidden="true">▤</span>Parts</Link>
              <Link className={`nav-subitem${kind === "part-number" ? " active" : ""}`} href="/masters/part-numbers" data-label="Part No."><span aria-hidden="true">#</span>Part No.</Link>
              <Link className={`nav-subitem${kind === "ordering-part-number" ? " active" : ""}`} href="/masters/order-part-numbers" data-label="Order Part No."><span aria-hidden="true">≡</span>Order Part No.</Link>
              <Link className={`nav-subitem${kind === "asset-owner" ? " active" : ""}`} href="/masters/asset-owners" data-label="Asset Owner Name"><span aria-hidden="true">♙</span>Asset Owner Name</Link>
              <Link className={`nav-subitem${kind === "hardware-category" ? " active" : ""}`} href="/masters/hardware-categories" data-label="Hardware Category"><span aria-hidden="true">▦</span>Hardware Category</Link>
              <Link className={`nav-subitem${kind === "item-name" ? " active" : ""}`} href="/masters/item-names" data-label="Item Name"><span aria-hidden="true">▧</span>Item Name</Link>
              <Link className={`nav-subitem${kind === "inventory-category" ? " active" : ""}`} href="/masters/inventory-categories" data-label="Inventory Category"><span aria-hidden="true">▦</span>Inventory Category</Link>
              <Link className="nav-subitem" href="/masters/warehouse-columns" data-label="Warehouse Columns"><span aria-hidden="true">▤</span>Warehouse Columns</Link>
              <Link className={`nav-subitem${kind === "incoming-part-status" ? " active" : ""}`} href="/masters/incoming-part-statuses" data-label="Incoming Part Status"><span aria-hidden="true">✓</span>Incoming Part Status</Link>
            </div>
          </details>
          <Link className="nav-item" href="/dashboard#overview" data-label="Inword"><span className="nav-icon" aria-hidden="true">▤</span>Inword</Link>
          <Link className="nav-item" href="/dashboard#overview" data-label="Outword"><span className="nav-icon" aria-hidden="true">▧</span>Outword</Link>
          <Link className="nav-item" href="/dashboard#overview" data-label="MIS"><span className="nav-icon" aria-hidden="true">▥</span>MIS</Link>
        </nav>
      </aside>

      <section className="dashboard-main">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span>/</span><span>Master</span><span>/</span><b>{settings.label}</b></div>
          <div className="topbar-actions"><span className="topbar-avatar">AK</span></div>
        </header>
        <div className="dashboard-content resources-content master-options-content">
          {error && !isAdding && <div className="storage-notice" role="alert">{error}</div>}
          <section className={`master-options-section master-directory-list master-options-directory${isDepartmentPage ? " department-master-directory" : kind === "designation" ? " designation-master-directory" : ""}`} aria-label={`${settings.label} list`}>
            <div className="master-options-list-heading">
              <h2>
                <span className="master-directory-title">
                    <span className="master-directory-icon" aria-hidden="true"><OptionTypeIcon kind={kind} /></span>
                  <span>{isDepartmentPage ? "Departments" : settings.label}</span>
                </span>
              </h2>
              <div className="master-options-heading-actions">
                {canAdd && <button
                  className="account-action income-action master-directory-add"
                  type="button"
                  onClick={() => {
                    setActionError("");
                    setOptionName("");
                    setPendingOptionNames([]);
                    setIsAdding(true);
                  }}
                  disabled={isAdding || Boolean(loaded.error)}
                >
                  <span>＋</span>Add {settings.singular}
                </button>}
              </div>
            </div>
            <div className="master-options-toolbar">
              <label className="transaction-search master-directory-search">
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3" /><path d="m16 16 4 4" /></svg>
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${settings.label.toLowerCase()}...`} aria-label={`Search ${settings.label.toLowerCase()}`} />
              </label>
              <span className="master-count">{visibleOptions.length} shown</span>
            </div>
            <ul className="master-option-list master-directory-options">
              {visibleOptions.map((option) => (
                <li className="master-option-item master-directory-option" key={option}>
                  <span className="master-directory-option-content">
                    <span className="master-directory-option-icon" aria-hidden="true">
                      <OptionTypeIcon kind={kind} />
                    </span>
                    <span className="master-directory-option-details">
                      <span className="master-directory-option-name">{option}</span>
                      <small><i />{getOptionUsage(kind)}</small>
                    </span>
                  </span>
                  {canDelete && <button className="master-option-remove master-directory-remove" type="button" onClick={() => { void deleteOption(option); }} aria-label={`Remove ${option}`}>
                    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4.5 6h11m-9.5 0 .6 9h7.8l.6-9M8 6V4.5h4V6m-3 2.5v4m2-4v4" /></svg>
                    <span>Remove</span>
                  </button>}
                </li>
              ))}
            </ul>
            {visibleOptions.length === 0 && (
              <div className="master-options-empty master-directory-empty">
                <span className="master-directory-empty-icon" aria-hidden="true">
                  <OptionTypeIcon kind={kind} />
                </span>
                <strong>{loaded.options.length === 0 ? `No ${settings.label.toLowerCase()} yet` : "No matching entries"}</strong>
                <small>{loaded.options.length === 0 ? `Add your first ${settings.singular} to make it available.` : "Try another search."}</small>
              </div>
            )}
            <div className="transactions-footer"><span>Showing {visibleOptions.length} of {loaded.options.length} entries</span><span>Saved to the current location</span></div>
          </section>
          {isAdding && (
            <div className="entry-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeOptionDialog(); }}>
              <section className="entry-modal master-option-entry-modal" role="dialog" aria-modal="true" aria-labelledby="master-option-modal-title">
                <div className="entry-modal-heading">
                  <div>
                    <span className="eyebrow">MASTER DATA</span>
                    <h2 id="master-option-modal-title">Add {settings.singular}</h2>
                    <p>{pageDescription}</p>
                  </div>
                  <button type="button" className="modal-close" onClick={closeOptionDialog} aria-label="Close dialog">×</button>
                </div>
                {error && <div className="storage-notice master-option-dialog-error" role="alert">{error}</div>}
                <form className="master-options-add-form master-option-entry-form" onSubmit={addOption}>
                  {supportsBulkInput && (
                    <div className="master-options-add-form">
                      <label className="form-field" htmlFor="part-master-option">
                        <span>{settings.label} <b>*</b></span>
                        <input id="part-master-option" value={optionName} onChange={(event) => setOptionName(event.target.value)} placeholder={`Enter ${settings.singular.toLowerCase()}`} maxLength={100} required autoFocus disabled={loaded.error !== ""} />
                      </label>
                      <button className="account-action income-action" type="submit" disabled={loaded.error !== ""}>Add</button>
                    </div>
                  )}
                  {supportsBulkInput && <ul className="master-option-list">
                    {pendingOptionNames.map((name) => (
                      <li className="master-option-item" key={name}>
                        <span>{name}</span>
                        <button className="master-option-remove" type="button" onClick={() => { setPendingOptionNames((names) => names.filter((option) => option !== name)); setActionError(""); }}>Remove</button>
                      </li>
                    ))}
                    {pendingOptionNames.length === 0 && <li className="master-option-item">Added values will appear here.</li>}
                  </ul>}
                  {!supportsBulkInput && <label className="form-field" htmlFor="part-master-option">
                    <span>{settings.label} <b>*</b></span>
                    <input id="part-master-option" value={optionName} onChange={(event) => setOptionName(event.target.value)} placeholder={`Enter ${settings.singular.toLowerCase()}`} maxLength={100} required autoFocus disabled={loaded.error !== ""} />
                  </label>}
                  <div className="master-options-form-actions">
                    <button className="cancel-entry" type="button" onClick={closeOptionDialog}>Cancel</button>
                    {supportsBulkInput
                      ? <button className="account-action income-action" type="button" onClick={() => { void savePendingOptions(); }} disabled={loaded.error !== ""}>Save {pendingOptionNames.length} {pendingOptionNames.length === 1 ? "value" : "values"}</button>
                      : <button className="account-action income-action" type="submit" disabled={loaded.error !== ""}>Save {settings.singular}</button>}
                  </div>
                </form>
              </section>
            </div>
          )}
          <footer className="dashboard-footer"><span>© 2026 Aspire Infocom Technology</span><span>All systems operational <i /></span></footer>
        </div>
      </section>
    </main>
  );
}

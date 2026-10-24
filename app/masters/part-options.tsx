"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, useSyncExternalStore, type FormEvent } from "react";

type PartOptionKind = "asset-owner" | "hardware-category" | "item-name" | "inventory-category" | "warehouse-location" | "incoming-part-status";

const optionSettings: Record<PartOptionKind, { label: string; singular: string; storageKey: string; eventName: string; usage: string }> = {
  "asset-owner": {
    label: "Asset Owner Name",
    singular: "asset owner",
    storageKey: "aspire-erp-part-asset-owners",
    eventName: "aspire-erp-part-asset-owners-updated",
    usage: "when adding parts",
  },
  "hardware-category": {
    label: "Hardware Category",
    singular: "hardware category",
    storageKey: "aspire-erp-part-hardware-categories",
    eventName: "aspire-erp-part-hardware-categories-updated",
    usage: "when adding parts",
  },
  "item-name": {
    label: "Item Name",
    singular: "item name",
    storageKey: "aspire-erp-part-item-names",
    eventName: "aspire-erp-part-item-names-updated",
    usage: "when adding parts",
  },
  "inventory-category": {
    label: "Inventory Category",
    singular: "inventory category",
    storageKey: "aspire-erp-part-inventory-categories",
    eventName: "aspire-erp-part-inventory-categories-updated",
    usage: "when adding parts",
  },
  "warehouse-location": {
    label: "Warehouse Location",
    singular: "warehouse location",
    storageKey: "aspire-erp-incoming-warehouse-locations",
    eventName: "aspire-erp-incoming-warehouse-locations-updated",
    usage: "when recording incoming material",
  },
  "incoming-part-status": {
    label: "Incoming Part Status",
    singular: "incoming part status",
    storageKey: "aspire-erp-incoming-part-statuses",
    eventName: "aspire-erp-incoming-part-statuses-updated",
    usage: "when recording incoming material",
  },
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

export function PartOptionsMasterPage({ kind }: { kind: PartOptionKind }) {
  const settings = optionSettings[kind];
  const snapshot = useSyncExternalStore(
    (onChange) => subscribeToOptions(settings.eventName, onChange),
    () => {
      try {
        return window.localStorage.getItem(settings.storageKey);
      } catch {
        return "__aspire_erp_part_options_storage_unavailable__";
      }
    },
    getServerOptionsSnapshot,
  );
  const [optionName, setOptionName] = useState("");
  const [search, setSearch] = useState("");
  const [actionError, setActionError] = useState("");

  const loaded = useMemo(() => {
    if (snapshot === null) return { options: [] as string[], error: "" };
    if (snapshot === "__aspire_erp_part_options_storage_unavailable__") {
      return { options: [] as string[], error: "Browser storage is unavailable. Enable storage to manage this list." };
    }
    try {
      const parsed: unknown = JSON.parse(snapshot);
      if (!Array.isArray(parsed) || !parsed.every((item) => typeof item === "string" && item.trim().length > 0)) {
        throw new Error("Invalid master options");
      }
      return { options: parsed as string[], error: "" };
    } catch {
      return { options: [] as string[], error: "Saved master options have an invalid format. Clear this browser's saved data to continue." };
    }
  }, [snapshot]);

  const visibleOptions = loaded.options.filter((option) => option.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const error = actionError || loaded.error;

  function persistOptions(options: string[]) {
    try {
      window.localStorage.setItem(settings.storageKey, JSON.stringify(options));
      setActionError("");
      window.dispatchEvent(new Event(settings.eventName));
    } catch {
      setActionError(`Your ${settings.singular} list could not be saved in this browser. Check available storage and try again.`);
    }
  }

  function addOption(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = optionName.trim();
    if (!name) return;
    if (loaded.options.some((option) => option.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      setActionError(`This ${settings.singular} already exists.`);
      return;
    }
    persistOptions([...loaded.options, name].sort((left, right) => left.localeCompare(right)));
    setOptionName("");
  }

  function deleteOption(option: string) {
    if (!window.confirm(`Remove ${option} from ${settings.label}? Existing records will keep their saved value.`)) return;
    persistOptions(loaded.options.filter((item) => item !== option));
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
              <Link className="nav-subitem" href="/masters/resources" data-label="Add Resource"><span aria-hidden="true">＋</span>Add Resource</Link>
              <Link className="nav-subitem" href="/masters/customers" data-label="Add Customer"><span aria-hidden="true">＋</span>Add Customer</Link>
              <Link className="nav-subitem" href="/masters/parts" data-label="Parts"><span aria-hidden="true">▤</span>Parts</Link>
              <Link className={`nav-subitem${kind === "asset-owner" ? " active" : ""}`} href="/masters/asset-owners" data-label="Asset Owner Name"><span aria-hidden="true">♙</span>Asset Owner Name</Link>
              <Link className={`nav-subitem${kind === "hardware-category" ? " active" : ""}`} href="/masters/hardware-categories" data-label="Hardware Category"><span aria-hidden="true">▦</span>Hardware Category</Link>
              <Link className={`nav-subitem${kind === "item-name" ? " active" : ""}`} href="/masters/item-names" data-label="Item Name"><span aria-hidden="true">▧</span>Item Name</Link>
              <Link className={`nav-subitem${kind === "inventory-category" ? " active" : ""}`} href="/masters/inventory-categories" data-label="Inventory Category"><span aria-hidden="true">▦</span>Inventory Category</Link>
              <Link className="nav-subitem" href="/masters/warehouse-columns" data-label="Warehouse Columns"><span aria-hidden="true">▤</span>Warehouse Columns</Link>
              <Link className={`nav-subitem${kind === "warehouse-location" ? " active" : ""}`} href="/masters/warehouse-locations" data-label="Warehouse Location"><span aria-hidden="true">⌖</span>Warehouse Location</Link>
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
        <div className="dashboard-content resources-content">
          <div className="resources-heading">
            <div><span className="eyebrow">MASTER DATA</span><h1>{settings.label}</h1><p>Manage the {settings.singular} options available {settings.usage}.</p></div>
          </div>
          {error && <div className="storage-notice" role="alert">{error}</div>}
          <section className="panel resources-panel" aria-label={`${settings.label} list`}>
            <div className="resources-panel-heading">
              <div><h2>{settings.label}</h2><p>Options in this list appear {settings.usage}.</p></div>
              <span className="resources-count">{loaded.options.length} {loaded.options.length === 1 ? "entry" : "entries"}</span>
            </div>
            <form className="resource-add-form" onSubmit={addOption}>
              <label className="form-field" htmlFor="part-master-option"><span>{settings.label} <b>*</b></span><input id="part-master-option" value={optionName} onChange={(event) => setOptionName(event.target.value)} placeholder={`Enter ${settings.singular.toLowerCase()}`} maxLength={100} required disabled={loaded.error !== ""} /></label>
              <button className="account-action income-action" type="submit" disabled={loaded.error !== ""}><span>＋</span>Add {settings.singular}</button>
            </form>
            <div className="parts-toolbar">
              <label className="transaction-search">
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3" /><path d="m16 16 4 4" /></svg>
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${settings.label.toLowerCase()}...`} aria-label={`Search ${settings.label.toLowerCase()}`} />
              </label>
              <span className="master-count">{visibleOptions.length} {visibleOptions.length === 1 ? "entry" : "entries"}</span>
            </div>
            <ul className="resource-list">
              {visibleOptions.map((option) => (
                <li className="resource-list-item" key={option}>
                  <span className="resource-list-icon" aria-hidden="true">✓</span>
                  <span className="resource-list-name">{option}</span>
                  <span className="resource-active-label"><i />Available in {settings.usage === "when adding parts" ? "Parts" : "Incoming Material"}</span>
                  <button className="resource-remove-button" onClick={() => deleteOption(option)}>Remove</button>
                </li>
              ))}
            </ul>
            {visibleOptions.length === 0 && <div className="transactions-empty"><strong>{loaded.options.length === 0 ? `No ${settings.label.toLowerCase()} entries yet` : "No matching entries"}</strong><p>{loaded.options.length === 0 ? `Add a ${settings.singular} to make it available ${settings.usage}.` : "Try another search."}</p></div>}
            <div className="transactions-footer"><span>Showing {visibleOptions.length} of {loaded.options.length} entries</span><span>Master data is saved in this browser</span></div>
          </section>
          <footer className="dashboard-footer"><span>© 2026 Aspire Infocom Technology</span><span>All systems operational <i /></span></footer>
        </div>
      </section>
    </main>
  );
}

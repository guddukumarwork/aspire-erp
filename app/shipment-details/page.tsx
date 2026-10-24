"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";

type Customer = {
  id: string;
  name: string;
  kind: "customer";
  status: "Active" | "Inactive";
};

const storageKey = "aspire-erp-master-records";
const storageUnavailable = "__aspire_erp_master_storage_unavailable__";
const storageChangedEvent = "aspire-erp-masters-updated";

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
    return window.localStorage.getItem(storageKey) ?? "[]";
  } catch {
    return storageUnavailable;
  }
}

function getServerMastersSnapshot() {
  return "[]";
}

function isCustomer(value: unknown): value is Customer {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.id === "string"
    && typeof record.name === "string"
    && record.kind === "customer"
    && (record.status === "Active" || record.status === "Inactive");
}

export default function ShipmentDetailsPage() {
  const snapshot = useSyncExternalStore(subscribeToMasters, getMastersSnapshot, getServerMastersSnapshot);
  const loaded = useMemo(() => {
    if (snapshot === storageUnavailable) {
      return { customers: [] as Customer[], error: "Browser storage is unavailable. Enable storage to load customer options." };
    }
    try {
      const parsed: unknown = JSON.parse(snapshot);
      if (!Array.isArray(parsed)) throw new Error("Invalid master records");
      const customerRecords = parsed.filter((record) =>
        Boolean(record) && typeof record === "object" && (record as Record<string, unknown>).kind === "customer");
      if (!customerRecords.every(isCustomer)) throw new Error("Invalid customer records");
      return { customers: customerRecords.filter(isCustomer), error: "" };
    } catch {
      return { customers: [] as Customer[], error: "Saved master data has an invalid format. Clear this browser's saved master data to continue." };
    }
  }, [snapshot]);
  const customers = loaded.customers.filter((customer) => customer.status === "Active");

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
          <details className="sidebar-nav-group">
            <summary className="nav-item" data-label="Master"><span className="nav-icon" aria-hidden="true">▦</span>Master<span className="nav-group-chevron" aria-hidden="true">⌄</span></summary>
            <div className="sidebar-subnav" aria-label="Master submenu">
              <Link className="nav-subitem" href="/masters/resources" data-label="Add Resource"><span aria-hidden="true">＋</span>Add Resource</Link>
              <Link className="nav-subitem" href="/masters/customers" data-label="Add Customer"><span aria-hidden="true">＋</span>Add Customer</Link>
              <Link className="nav-subitem" href="/masters/parts" data-label="Parts"><span aria-hidden="true">▤</span>Parts</Link>
              <Link className="nav-subitem" href="/masters/asset-owners" data-label="Asset Owner Name"><span aria-hidden="true">♙</span>Asset Owner Name</Link>
              <Link className="nav-subitem" href="/masters/hardware-categories" data-label="Hardware Category"><span aria-hidden="true">▦</span>Hardware Category</Link>
              <Link className="nav-subitem" href="/masters/item-names" data-label="Item Name"><span aria-hidden="true">▧</span>Item Name</Link>
              <Link className="nav-subitem" href="/masters/inventory-categories" data-label="Inventory Category"><span aria-hidden="true">▦</span>Inventory Category</Link>
              <Link className="nav-subitem" href="/masters/warehouse-columns" data-label="Warehouse Columns"><span aria-hidden="true">▤</span>Warehouse Columns</Link>
              <Link className="nav-subitem" href="/masters/warehouse-locations" data-label="Warehouse Location"><span aria-hidden="true">⌖</span>Warehouse Location</Link>
              <Link className="nav-subitem" href="/masters/incoming-part-statuses" data-label="Incoming Part Status"><span aria-hidden="true">✓</span>Incoming Part Status</Link>
              <Link className="nav-subitem" href="/masters/item-names" data-label="Item Name"><span aria-hidden="true">▧</span>Item Name</Link>
            </div>
          </details>
          <details className="sidebar-nav-group">
            <summary className="nav-item" data-label="Inword"><span className="nav-icon" aria-hidden="true">▤</span>Inword<span className="nav-group-chevron" aria-hidden="true">⌄</span></summary>
            <div className="sidebar-subnav" aria-label="Inword submenu">
              <Link className="nav-subitem" href="/incoming-from-ir" data-label="Incoming from IR"><span aria-hidden="true">↘</span>Incoming from IR</Link>
              <Link className="nav-subitem" href="/incoming-material" data-label="Incoming Material"><span aria-hidden="true">▣</span>Incoming Material</Link>
            </div>
          </details>
          <details className="sidebar-nav-group" open>
            <summary className="nav-item active" data-label="Outword" aria-current="page"><span className="nav-icon" aria-hidden="true">▧</span>Outword<span className="nav-group-chevron" aria-hidden="true">⌄</span></summary>
            <div className="sidebar-subnav" aria-label="Outword submenu">
              <Link className="nav-subitem" href="/outgoing-customer-hardware" data-label="Outgoing customer hardware"><span aria-hidden="true">↗</span>Outgoing customer hardware</Link>
              <Link className="nav-subitem active" href="/shipment-details" data-label="Shipment details" aria-current="page"><span aria-hidden="true">▤</span>Shipment details</Link>
              <Link className="nav-subitem" href="/delivery-details" data-label="Delivery details"><span aria-hidden="true">▣</span>Delivery details</Link>
            </div>
          </details>
          <Link className="nav-item" href="/dashboard#overview" data-label="MIS"><span className="nav-icon" aria-hidden="true">▥</span>MIS</Link>
        </nav>
      </aside>

      <section className="dashboard-main">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span>/</span><span>Outword</span><span>/</span><b>Shipment details</b></div>
          <div className="topbar-actions"><span className="topbar-avatar">AK</span></div>
        </header>

        <div className="dashboard-content outgoing-content">
          <div className="incoming-heading">
            <div><span className="eyebrow">OUTWORD</span><h1>Shipment details</h1><p>Record the customer and delivery challan number for this shipment.</p></div>
          </div>
          {loaded.error && <div className="storage-notice" role="alert">{loaded.error}</div>}
          <section className="panel incoming-panel outgoing-panel" aria-labelledby="shipment-details-title">
            <div className="incoming-panel-heading">
              <span className="incoming-panel-icon" aria-hidden="true">▤</span>
              <div><h2 id="shipment-details-title">Shipment details</h2><p>Select a customer and enter the delivery challan number.</p></div>
            </div>
            <div className="incoming-fields outgoing-fields">
              <label className="form-field" htmlFor="shipment-customer">
                <span>Customer <b>*</b></span>
                <select id="shipment-customer" name="customer" defaultValue="" required disabled={loaded.error !== "" || customers.length === 0}>
                  <option value="" disabled>Select a customer</option>
                  {customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}
                </select>
                {customers.length === 0 && !loaded.error && <small className="incoming-field-hint">No active customers — <Link href="/masters/customers">add a customer in Masters</Link>.</small>}
              </label>
              <label className="form-field" htmlFor="shipment-dc-number">
                <span>DC No. <b>*</b></span>
                <input id="shipment-dc-number" name="dcNumber" placeholder="Enter delivery challan number" maxLength={50} required />
              </label>
            </div>
          </section>
          <footer className="dashboard-footer"><span>© 2026 Aspire Infocom Technology</span><span>All systems operational <i /></span></footer>
        </div>
      </section>
    </main>
  );
}

"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";

type Customer = {
  id: string;
  kind: "customer";
  name: string;
  status: "Active" | "Inactive";
};

const masterStorageKey = "aspire-erp-master-records";
const masterStorageUnavailable = "__aspire_erp_master_storage_unavailable__";
const masterRecordsChangedEvent = "aspire-erp-masters-updated";
const resourceStorageKey = "aspire-erp-resources";
const resourceStorageUnavailable = "__aspire_erp_resources_storage_unavailable__";
const resourceChangedEvent = "aspire-erp-resources-updated";
const defaultResources = ["Warehouse", "Supplier", "Project site"];

function subscribeToMasterRecords(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(masterRecordsChangedEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(masterRecordsChangedEvent, onChange);
  };
}

function getMasterRecordsSnapshot() {
  try {
    return window.localStorage.getItem(masterStorageKey) ?? "[]";
  } catch {
    return masterStorageUnavailable;
  }
}

function getServerMasterRecordsSnapshot() {
  return "[]";
}

function subscribeToResources(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(resourceChangedEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(resourceChangedEvent, onChange);
  };
}

function getResourcesSnapshot() {
  try {
    return window.localStorage.getItem(resourceStorageKey);
  } catch {
    return resourceStorageUnavailable;
  }
}

function getServerResourcesSnapshot() {
  return null;
}

function isCustomer(value: unknown): value is Customer {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return record.kind === "customer"
    && typeof record.id === "string"
    && typeof record.name === "string"
    && (record.status === "Active" || record.status === "Inactive");
}

function isMasterRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.id === "string"
    && typeof record.kind === "string"
    && typeof record.name === "string";
}

function Logo() {
  return <Image src="/aspire-logo.png" alt="Aspire Infocom Technology" width={768} height={768} className="sidebar-logo" priority />;
}

export default function IncomingFromIrPage() {
  const snapshot = useSyncExternalStore(
    subscribeToMasterRecords,
    getMasterRecordsSnapshot,
    getServerMasterRecordsSnapshot,
  );
  const resourceSnapshot = useSyncExternalStore(subscribeToResources, getResourcesSnapshot, getServerResourcesSnapshot);
  const [resource, setResource] = useState("");
  const [customerId, setCustomerId] = useState("");

  const loaded = useMemo(() => {
    if (snapshot === masterStorageUnavailable) {
      return {
        customers: [] as Customer[],
        error: "Browser storage is unavailable. Enable storage to select saved customers.",
      };
    }

    try {
      const records: unknown = JSON.parse(snapshot);
      if (!Array.isArray(records) || !records.every(isMasterRecord)) {
        throw new Error("Invalid master records");
      }
      return {
        customers: records.filter((record): record is Customer => isCustomer(record) && record.status === "Active")
          .sort((left, right) => left.name.localeCompare(right.name)),
        error: "",
      };
    } catch {
      return {
        customers: [] as Customer[],
        error: "Saved master data has an invalid format. Review your customer records in Masters.",
      };
    }
  }, [snapshot]);

  const loadedResources = useMemo(() => {
    if (resourceSnapshot === null) return { resources: defaultResources, error: "" };
    if (resourceSnapshot === resourceStorageUnavailable) {
      return { resources: [] as string[], error: "Browser storage is unavailable. Enable storage to select saved resources." };
    }
    try {
      const parsed: unknown = JSON.parse(resourceSnapshot);
      if (!Array.isArray(parsed) || !parsed.every((item) => typeof item === "string" && item.trim().length > 0)) {
        throw new Error("Invalid resources");
      }
      return { resources: parsed as string[], error: "" };
    } catch {
      return { resources: [] as string[], error: "Saved resources have an invalid format. Review the resources in Masters." };
    }
  }, [resourceSnapshot]);

  return (
    <main className="dashboard-shell">
      <aside className="sidebar">
        <Link href="/" className="sidebar-brand" aria-label="Aspire ERP home"><Logo /></Link>
        <div className="workspace-switcher">
          <span className="workspace-avatar">A</span>
          <span className="workspace-name"><b>Aspire Infocom</b><small>Enterprise workspace</small></span>
          <span className="workspace-chevron" aria-hidden="true">⌄</span>
        </div>
        <span className="sidebar-section-label">WORKSPACE</span>
        <nav className="sidebar-nav" aria-label="Main navigation">
          <details className="sidebar-nav-group">
            <summary className="nav-item" data-label="Master">
              <span className="nav-icon" aria-hidden="true">▦</span>
              Master
              <span className="nav-group-chevron" aria-hidden="true">⌄</span>
            </summary>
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
          <details className="sidebar-nav-group" open>
            <summary className="nav-item" data-label="Inword">
              <span className="nav-icon" aria-hidden="true">▤</span>
              Inword
              <span className="nav-group-chevron" aria-hidden="true">⌄</span>
            </summary>
            <div className="sidebar-subnav" aria-label="Inword submenu">
              <Link className="nav-subitem active" href="/incoming-from-ir" data-label="Incoming from IR" aria-current="page">
                <span aria-hidden="true">↘</span>
                Incoming from IR
              </Link>
              <Link className="nav-subitem" href="/incoming-material" data-label="Incoming Material"><span aria-hidden="true">▣</span>Incoming Material</Link>
            </div>
          </details>
          <details className="sidebar-nav-group">
            <summary className="nav-item" data-label="Outword"><span className="nav-icon" aria-hidden="true">▧</span>Outword<span className="nav-group-chevron" aria-hidden="true">⌄</span></summary>
            <div className="sidebar-subnav" aria-label="Outword submenu">
              <Link className="nav-subitem" href="/outgoing-customer-hardware" data-label="Outgoing customer hardware"><span aria-hidden="true">↗</span>Outgoing customer hardware</Link>
              <Link className="nav-subitem" href="/shipment-details" data-label="Shipment details"><span aria-hidden="true">▤</span>Shipment details</Link>
              <Link className="nav-subitem" href="/delivery-details" data-label="Delivery details"><span aria-hidden="true">▣</span>Delivery details</Link>
            </div>
          </details>
          <Link className="nav-item" href="/dashboard#overview" data-label="MIS"><span className="nav-icon" aria-hidden="true">▥</span>MIS</Link>
        </nav>
      </aside>

      <section className="dashboard-main">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span>/</span><span>Inword</span><span>/</span><b>Incoming from IR</b></div>
          <div className="topbar-actions">
            <span className="topbar-avatar">AK</span>
          </div>
        </header>

        <div className="dashboard-content incoming-content">
          <div className="incoming-heading">
            <div>
              <span className="eyebrow">INWORD</span>
              <h1>Incoming from IR</h1>
              <p>Select the resource and customer for this incoming record.</p>
            </div>
          </div>

          {(loaded.error || loadedResources.error) && <div className="storage-notice" role="alert">{loaded.error || loadedResources.error}</div>}

          <section className="panel incoming-panel" aria-labelledby="incoming-details-title">
            <div className="incoming-panel-heading">
              <span className="incoming-panel-icon" aria-hidden="true">↙</span>
              <div>
                <h2 id="incoming-details-title">Incoming details</h2>
                <p>Choose where the incoming item came from and its customer.</p>
              </div>
            </div>
            <div className="incoming-fields">
              <label className="form-field">
                <span>Received from resource <b>*</b></span>
                <select name="resource" value={resource} onChange={(event) => setResource(event.target.value)} required disabled={loadedResources.error !== ""}>
                  <option value="">Select a resource</option>
                  {loadedResources.resources.map((item) => <option key={item} value={item}>{item}</option>)}
                  {loadedResources.resources.length === 0 && !loadedResources.error && <option value="" disabled>No resources — add one in Masters</option>}
                </select>
                {loadedResources.resources.length === 0 && !loadedResources.error && <small className="incoming-field-hint">Add a resource in <Link href="/masters/resources">Masters</Link> to populate this list.</small>}
              </label>
              <label className="form-field">
                <span>Customer name <b>*</b></span>
                <select name="customer" value={customerId} onChange={(event) => setCustomerId(event.target.value)} required disabled={loaded.error !== ""}>
                  <option value="">Select a customer</option>
                  {loaded.customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}
                  {loaded.customers.length === 0 && !loaded.error && <option value="" disabled>No active customers — add one in Masters</option>}
                </select>
                {loaded.customers.length === 0 && !loaded.error && <small className="incoming-field-hint">Add an active customer in <Link href="/masters">Masters</Link> to populate this list.</small>}
              </label>
            </div>
          </section>
          <footer className="dashboard-footer"><span>© 2026 Aspire Infocom Technology</span><span>All systems operational <i /></span></footer>
        </div>
      </section>
    </main>
  );
}

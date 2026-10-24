"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, useSyncExternalStore, type FormEvent } from "react";

type ItemOption = {
  id: string;
  name: string;
  code?: string;
  kind: "product" | "service";
  status: "Active" | "Inactive";
};

type DeliveryRecord = {
  id: string;
  itemId: string;
  itemName: string;
  courier: string;
  awbNumber: string;
  senderName: string;
  shippedDate: string;
  deliveryDate: string;
};

const masterStorageKey = "aspire-erp-master-records";
const masterStorageUnavailable = "__aspire_erp_master_storage_unavailable__";
const masterChangedEvent = "aspire-erp-masters-updated";
const deliveryStorageKey = "aspire-erp-delivery-details";
const deliveryStorageUnavailable = "__aspire_erp_delivery_storage_unavailable__";
const deliveryChangedEvent = "aspire-erp-delivery-updated";

function subscribeToMasters(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(masterChangedEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(masterChangedEvent, onChange);
  };
}

function getMastersSnapshot() {
  try {
    return window.localStorage.getItem(masterStorageKey) ?? "[]";
  } catch {
    return masterStorageUnavailable;
  }
}

function getServerMastersSnapshot() {
  return "[]";
}

function subscribeToDeliveries(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(deliveryChangedEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(deliveryChangedEvent, onChange);
  };
}

function getDeliveriesSnapshot() {
  try {
    return window.localStorage.getItem(deliveryStorageKey);
  } catch {
    return deliveryStorageUnavailable;
  }
}

function getServerDeliveriesSnapshot() {
  return null;
}

function isItemOption(value: unknown): value is ItemOption {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.id === "string"
    && typeof record.name === "string"
    && (record.kind === "product" || record.kind === "service")
    && (record.status === "Active" || record.status === "Inactive")
    && (record.code === undefined || typeof record.code === "string");
}

function isDeliveryRecord(value: unknown): value is DeliveryRecord {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.id === "string"
    && typeof record.itemId === "string"
    && typeof record.itemName === "string"
    && typeof record.courier === "string"
    && typeof record.awbNumber === "string"
    && typeof record.senderName === "string"
    && typeof record.shippedDate === "string"
    && typeof record.deliveryDate === "string";
}

function formatDate(value: string) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" })
    .format(new Date(`${value}T00:00:00`));
}

export default function DeliveryDetailsPage() {
  const masterSnapshot = useSyncExternalStore(subscribeToMasters, getMastersSnapshot, getServerMastersSnapshot);
  const deliverySnapshot = useSyncExternalStore(subscribeToDeliveries, getDeliveriesSnapshot, getServerDeliveriesSnapshot);
  const [formError, setFormError] = useState("");
  const [pageError, setPageError] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);

  const masters = useMemo(() => {
    if (masterSnapshot === masterStorageUnavailable) {
      return { items: [] as ItemOption[], error: "Browser storage is unavailable. Enable storage to load delivery items." };
    }
    try {
      const parsed: unknown = JSON.parse(masterSnapshot);
      if (!Array.isArray(parsed)) throw new Error("Invalid master records");
      const itemRecords = parsed.filter((record) =>
        Boolean(record)
        && typeof record === "object"
        && ((record as Record<string, unknown>).kind === "product" || (record as Record<string, unknown>).kind === "service"));
      if (!itemRecords.every(isItemOption)) throw new Error("Invalid master items");
      return { items: itemRecords.filter(isItemOption), error: "" };
    } catch {
      return { items: [] as ItemOption[], error: "Saved master data has an invalid format. Clear this browser's saved master data to continue." };
    }
  }, [masterSnapshot]);

  const deliveries = useMemo(() => {
    if (deliverySnapshot === null) return { records: [] as DeliveryRecord[], error: "" };
    if (deliverySnapshot === deliveryStorageUnavailable) {
      return { records: [] as DeliveryRecord[], error: "Browser storage is unavailable. Enable storage to view and save delivery details." };
    }
    try {
      const parsed: unknown = JSON.parse(deliverySnapshot);
      if (!Array.isArray(parsed) || !parsed.every(isDeliveryRecord)) throw new Error("Invalid delivery records");
      return { records: parsed, error: "" };
    } catch {
      return { records: [] as DeliveryRecord[], error: "Saved delivery data has an invalid format. Clear this browser's saved delivery details to continue." };
    }
  }, [deliverySnapshot]);

  const items = masters.items.filter((item) => item.status === "Active");
  const storageError = masters.error || deliveries.error;

  function saveDelivery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    const form = event.currentTarget;
    const formData = new FormData(form);
    const itemId = String(formData.get("item"));
    const item = items.find((candidate) => candidate.id === itemId);
    const shippedDate = String(formData.get("shippedDate"));
    const deliveryDate = String(formData.get("deliveryDate"));
    if (!item) {
      setFormError("Select an active delivery item from the list.");
      return;
    }
    if (deliveryDate && deliveryDate < shippedDate) {
      setFormError("Delivery date cannot be earlier than the shipped date.");
      return;
    }
    const nextRecord: DeliveryRecord = {
      id: globalThis.crypto.randomUUID(),
      itemId: item.id,
      itemName: item.name,
      courier: String(formData.get("courier")).trim(),
      awbNumber: String(formData.get("awbNumber")).trim(),
      senderName: String(formData.get("senderName")).trim(),
      shippedDate,
      deliveryDate,
    };
    try {
      window.localStorage.setItem(deliveryStorageKey, JSON.stringify([nextRecord, ...deliveries.records]));
      window.dispatchEvent(new Event(deliveryChangedEvent));
      form.reset();
      setDialogOpen(false);
    } catch {
      setFormError("Delivery details could not be saved in this browser. Check available storage and try again.");
    }
  }

  function deleteDelivery(id: string) {
    setPageError("");
    if (!window.confirm("Remove this delivery record?")) return;
    try {
      window.localStorage.setItem(deliveryStorageKey, JSON.stringify(deliveries.records.filter((record) => record.id !== id)));
      window.dispatchEvent(new Event(deliveryChangedEvent));
    } catch {
      setPageError("Delivery details could not be removed. Check available storage and try again.");
    }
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
              <Link className="nav-subitem" href="/shipment-details" data-label="Shipment details"><span aria-hidden="true">▤</span>Shipment details</Link>
              <Link className="nav-subitem active" href="/delivery-details" data-label="Delivery details" aria-current="page"><span aria-hidden="true">▣</span>Delivery details</Link>
            </div>
          </details>
          <Link className="nav-item" href="/dashboard#overview" data-label="MIS"><span className="nav-icon" aria-hidden="true">▥</span>MIS</Link>
        </nav>
      </aside>

      <section className="dashboard-main">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span>/</span><span>Outword</span><span>/</span><b>Delivery details</b></div>
          <div className="topbar-actions"><span className="topbar-avatar">AK</span></div>
        </header>

        <div className="dashboard-content outgoing-content delivery-content">
          <div className="incoming-heading">
            <div><span className="eyebrow">OUTWORD</span><h1>Delivery details</h1><p>Track delivery items, courier, AWB, and delivery dates.</p></div>
            <button className="account-action income-action" type="button" onClick={() => { setFormError(""); setDialogOpen(true); }}><span>＋</span>Add delivery</button>
          </div>
          {(storageError || pageError) && <div className="storage-notice" role="alert">{pageError || storageError}</div>}

          <section className="panel delivery-list-panel" aria-labelledby="delivery-list-title">
            <div className="delivery-list-heading"><div><h2 id="delivery-list-title">Delivery items</h2><p>{deliveries.records.length} {deliveries.records.length === 1 ? "delivery" : "deliveries"} recorded</p></div></div>
            {deliveries.records.length > 0 ? (
              <div className="orders-table-wrap">
                <table className="orders-table delivery-table">
                  <thead><tr><th>DELIVERY ITEM</th><th>COURIER</th><th>AWB NO.</th><th>SENDER</th><th>SHIPPED DATE</th><th>DELIVERY DATE</th><th><span className="visually-hidden">Actions</span></th></tr></thead>
                  <tbody>{deliveries.records.map((record) => (
                    <tr key={record.id}>
                      <td><span className="master-record-name">{record.itemName}</span></td>
                      <td>{record.courier}</td>
                      <td>{record.awbNumber}</td>
                      <td>{record.senderName}</td>
                      <td>{formatDate(record.shippedDate)}</td>
                      <td>{formatDate(record.deliveryDate)}</td>
                      <td className="entry-actions"><button type="button" onClick={() => deleteDelivery(record.id)}>Remove</button></td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            ) : (
              <div className="transactions-empty"><span className="empty-ledger-icon">▣</span><strong>No delivery items yet</strong><p>Saved delivery details will appear here.</p></div>
            )}
            <div className="transactions-footer"><span>Delivery details are saved in this browser</span></div>
          </section>
          <footer className="dashboard-footer"><span>© 2026 Aspire Infocom Technology</span><span>All systems operational <i /></span></footer>
        </div>
      </section>
      {dialogOpen && (
        <div className="entry-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialogOpen(false); }}>
          <section className="entry-modal delivery-modal" role="dialog" aria-modal="true" aria-labelledby="delivery-form-title">
            <div className="entry-modal-heading">
              <div><span className="eyebrow">OUTWORD</span><h2 id="delivery-form-title">Add delivery details</h2></div>
              <button className="modal-close" type="button" onClick={() => setDialogOpen(false)} aria-label="Close dialog">×</button>
            </div>
            <p className="delivery-dialog-description">Enter the shipping information for a delivery item.</p>
            {(formError || storageError) && <div className="storage-notice delivery-form-error" role="alert">{formError || storageError}</div>}
            {items.length === 0 && !masters.error && <p className="delivery-items-hint">No active products or services available. <Link href="/masters">Add an item in Masters</Link> before recording a delivery.</p>}
            <form className="incoming-fields outgoing-fields delivery-form" onSubmit={saveDelivery}>
              <label className="form-field" htmlFor="delivery-item">
                <span>Delivery item <b>*</b></span>
                <select id="delivery-item" name="item" defaultValue="" required disabled={masters.error !== "" || items.length === 0}>
                  <option value="" disabled>Select an item</option>
                  {items.map((item) => <option key={item.id} value={item.id}>{item.name}{item.code ? ` (${item.code})` : ""}</option>)}
                </select>
              </label>
              <label className="form-field" htmlFor="delivery-courier"><span>Courier <b>*</b></span><input id="delivery-courier" name="courier" placeholder="Courier or carrier name" maxLength={100} required /></label>
              <label className="form-field" htmlFor="delivery-awb"><span>AWB No. <b>*</b></span><input id="delivery-awb" name="awbNumber" placeholder="Air waybill / tracking number" maxLength={80} required /></label>
              <label className="form-field" htmlFor="delivery-sender"><span>Sender name <b>*</b></span><input id="delivery-sender" name="senderName" placeholder="Name of sender" maxLength={100} required /></label>
              <label className="form-field" htmlFor="delivery-shipped-date"><span>Shipped date <b>*</b></span><input id="delivery-shipped-date" name="shippedDate" type="date" required /></label>
              <label className="form-field" htmlFor="delivery-delivered-date"><span>Delivery date</span><input id="delivery-delivered-date" name="deliveryDate" type="date" /></label>
              <div className="delivery-form-actions"><button type="button" className="cancel-entry" onClick={() => setDialogOpen(false)}>Cancel</button><button className="save-entry" type="submit" disabled={items.length === 0 || Boolean(storageError)}>Save delivery</button></div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}

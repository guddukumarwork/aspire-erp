"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";

type MasterOption = {
  id: string;
  name: string;
  code?: string;
  kind: "customer" | "product" | "service";
  status: "Active" | "Inactive";
  contactPerson?: string;
  email?: string;
  phone?: string;
  address?: string;
};

type Part = {
  id: string;
  customerName: string;
  itemName: string;
  partNo: string;
};

type StockReceipt = {
  id: string;
  partId: string;
  partNo: string;
  itemName: string;
  recvDate: string;
  binLoc: string;
  serialNumbers?: string[];
};

type OutgoingShipment = {
  id: string;
  customerId: string;
  customerName: string;
  partId: string;
  partNo: string;
  itemName: string;
  quantity: number;
  serialNumbers: string[];
  ticketOrProject: string;
  contactPerson: string;
  contactPhone: string;
  contactEmail: string;
  address: string;
  shippedDate: string;
};

type SearchOption = {
  value: string;
  label: string;
};

function SearchableSelect({
  name,
  label,
  options,
  value,
  onValueChange,
  disabled = false,
  hint,
}: {
  name: string;
  label: string;
  options: SearchOption[];
  value: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
  hint?: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const selectedOption = options.find((option) => option.value === value);
  const filteredOptions = options.filter((option) => option.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));

  function selectOption(option: SearchOption) {
    onValueChange(option.value);
    setQuery("");
    setOpen(false);
  }

  return (
    <label className="form-field searchable-select-field">
      <span>{label} <b>*</b></span>
      <div className="searchable-select-control">
        <input type="hidden" name={name} value={value} />
        <button
          type="button"
          className="searchable-select-trigger"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={`${name}-options`}
          aria-label={`${label}: ${selectedOption?.label ?? "Select an option"}`}
          disabled={disabled}
          onClick={() => { setQuery(""); setOpen(!open); }}
        >
          <span>{selectedOption?.label ?? `Select ${label.toLowerCase()}`}</span>
          <span className="searchable-select-chevron" aria-hidden="true">⌄</span>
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
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") setOpen(false);
                if (event.key === "Enter" && filteredOptions.length > 0) {
                  event.preventDefault();
                  selectOption(filteredOptions[0]);
                }
              }}
            />
            <ul className="searchable-select-options" id={`${name}-options`} role="listbox" aria-label={`${label} options`}>
              {filteredOptions.map((option) => (
                <li key={option.value}>
                  <button type="button" role="option" aria-selected={value === option.value} onClick={() => selectOption(option)}>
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

const storageKey = "aspire-erp-master-records";
const storageUnavailable = "__aspire_erp_master_storage_unavailable__";
const storageChangedEvent = "aspire-erp-masters-updated";
const partsStorageKey = "aspire-erp-parts";
const partsStorageUnavailable = "__aspire_erp_parts_storage_unavailable__";
const partsChangedEvent = "aspire-erp-parts-updated";
const incomingStorageKey = "aspire-erp-incoming-material";
const incomingStorageUnavailable = "__aspire_erp_incoming_material_storage_unavailable__";
const incomingChangedEvent = "aspire-erp-incoming-material-updated";
const outgoingStorageKey = "aspire-erp-outgoing-customer-hardware";
const outgoingStorageUnavailable = "__aspire_erp_outgoing_storage_unavailable__";
const outgoingChangedEvent = "aspire-erp-outgoing-customer-hardware-updated";

function subscribeToMasters(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(storageChangedEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(storageChangedEvent, onChange);
  };
}

function subscribeToParts(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(partsChangedEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(partsChangedEvent, onChange);
  };
}

function subscribeToStock(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(incomingChangedEvent, onChange);
  window.addEventListener(outgoingChangedEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(incomingChangedEvent, onChange);
    window.removeEventListener(outgoingChangedEvent, onChange);
  };
}

function getMastersSnapshot() {
  try {
    return window.localStorage.getItem(storageKey) ?? "[]";
  } catch {
    return storageUnavailable;
  }
}

function getPartsSnapshot() {
  try {
    return window.localStorage.getItem(partsStorageKey) ?? "[]";
  } catch {
    return partsStorageUnavailable;
  }
}

function getIncomingSnapshot() {
  try {
    return window.localStorage.getItem(incomingStorageKey) ?? "[]";
  } catch {
    return incomingStorageUnavailable;
  }
}

function getOutgoingSnapshot() {
  try {
    return window.localStorage.getItem(outgoingStorageKey) ?? "[]";
  } catch {
    return outgoingStorageUnavailable;
  }
}

function getServerMastersSnapshot() {
  return "[]";
}

function getServerPartsSnapshot() {
  return "[]";
}

function getServerStockSnapshot() {
  return "[]";
}

function isMasterOption(value: unknown): value is MasterOption {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.id === "string"
    && typeof record.name === "string"
    && (record.kind === "customer" || record.kind === "product" || record.kind === "service")
    && (record.status === "Active" || record.status === "Inactive")
    && (record.code === undefined || typeof record.code === "string")
    && (record.contactPerson === undefined || typeof record.contactPerson === "string")
    && (record.email === undefined || typeof record.email === "string")
    && (record.phone === undefined || typeof record.phone === "string")
    && (record.address === undefined || typeof record.address === "string");
}

function isPart(value: unknown): value is Part {
  if (!value || typeof value !== "object") return false;
  const part = value as Record<string, unknown>;
  return typeof part.id === "string"
    && typeof part.customerName === "string"
    && typeof part.itemName === "string"
    && typeof part.partNo === "string";
}

function isStockReceipt(value: unknown): value is StockReceipt {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.id === "string"
    && typeof record.partId === "string"
    && typeof record.partNo === "string"
    && typeof record.itemName === "string"
    && typeof record.recvDate === "string"
    && typeof record.binLoc === "string"
    && (record.serialNumbers === undefined || (Array.isArray(record.serialNumbers) && record.serialNumbers.every((serial) => typeof serial === "string")));
}

function isOutgoingShipment(value: unknown): value is OutgoingShipment {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.id === "string"
    && typeof record.customerId === "string"
    && typeof record.customerName === "string"
    && typeof record.partId === "string"
    && typeof record.partNo === "string"
    && typeof record.itemName === "string"
    && typeof record.quantity === "number"
    && Number.isSafeInteger(record.quantity)
    && Array.isArray(record.serialNumbers)
    && record.serialNumbers.every((serial) => typeof serial === "string")
    && typeof record.ticketOrProject === "string"
    && typeof record.contactPerson === "string"
    && typeof record.contactPhone === "string"
    && typeof record.contactEmail === "string"
    && typeof record.address === "string"
    && typeof record.shippedDate === "string";
}

function getTodayDate() {
  const today = new Date();
  return new Date(today.getTime() - today.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

export default function OutgoingCustomerHardwarePage() {
  const snapshot = useSyncExternalStore(subscribeToMasters, getMastersSnapshot, getServerMastersSnapshot);
  const partsSnapshot = useSyncExternalStore(subscribeToParts, getPartsSnapshot, getServerPartsSnapshot);
  const stockSnapshot = useSyncExternalStore(subscribeToStock, getIncomingSnapshot, getServerStockSnapshot);
  const outgoingSnapshot = useSyncExternalStore(subscribeToStock, getOutgoingSnapshot, getServerStockSnapshot);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [selectedPartId, setSelectedPartId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [selectedSerials, setSelectedSerials] = useState<string[]>([]);
  const [actionError, setActionError] = useState("");
  const loaded = useMemo(() => {
    if (snapshot === storageUnavailable) {
      return { records: [] as MasterOption[], error: "Browser storage is unavailable. Enable storage to load customer and item options." };
    }
    try {
      const parsed: unknown = JSON.parse(snapshot);
      if (!Array.isArray(parsed)) throw new Error("Invalid master records");
      const relevantRecords = parsed.filter((record): record is Record<string, unknown> =>
        Boolean(record)
        && typeof record === "object"
        && (record.kind === "customer" || record.kind === "product" || record.kind === "service"));
      if (!relevantRecords.every(isMasterOption)) throw new Error("Invalid master records");
      return { records: relevantRecords.filter(isMasterOption), error: "" };
    } catch {
      return { records: [] as MasterOption[], error: "Saved master data has an invalid format. Clear this browser's saved master data to continue." };
    }
  }, [snapshot]);

  const loadedParts = useMemo(() => {
    if (partsSnapshot === partsStorageUnavailable) {
      return { records: [] as Part[], error: "Browser storage is unavailable. Enable storage to load saved part numbers." };
    }
    try {
      const parsed: unknown = JSON.parse(partsSnapshot);
      if (!Array.isArray(parsed) || !parsed.every(isPart)) throw new Error("Invalid parts");
      return { records: parsed, error: "" };
    } catch {
      return { records: [] as Part[], error: "Saved Parts data has an invalid format. Review the Parts list in Master." };
    }
  }, [partsSnapshot]);

  const loadedStock = useMemo(() => {
    if (stockSnapshot === incomingStorageUnavailable) {
      return { records: [] as StockReceipt[], error: "Incoming stock data is unavailable. Check browser storage and try again." };
    }
    try {
      const parsed: unknown = JSON.parse(stockSnapshot);
      if (!Array.isArray(parsed) || !parsed.every(isStockReceipt)) throw new Error("Invalid incoming stock");
      return { records: parsed, error: "" };
    } catch {
      return { records: [] as StockReceipt[], error: "Saved incoming stock has an invalid format. Review Incoming Material data." };
    }
  }, [stockSnapshot]);

  const loadedOutgoing = useMemo(() => {
    if (outgoingSnapshot === outgoingStorageUnavailable) {
      return { records: [] as OutgoingShipment[], error: "Outgoing shipment data is unavailable. Check browser storage and try again." };
    }
    try {
      const parsed: unknown = JSON.parse(outgoingSnapshot);
      if (!Array.isArray(parsed) || !parsed.every(isOutgoingShipment)) throw new Error("Invalid outgoing shipments");
      return { records: parsed, error: "" };
    } catch {
      return { records: [] as OutgoingShipment[], error: "Saved outgoing shipment data has an invalid format." };
    }
  }, [outgoingSnapshot]);

  const customers = loaded.records.filter((record) => record.kind === "customer" && record.status === "Active");
  const parts = loadedParts.records;
  const selectedPart = parts.find((part) => part.id === selectedPartId);
  const issuedSerials = new Set(loadedOutgoing.records.flatMap((shipment) => shipment.serialNumbers.map((serial) => serial.toLocaleLowerCase())));
  const availableSerials = loadedStock.records.flatMap((receipt) =>
    (receipt.serialNumbers ?? [])
      .filter((serial) => !issuedSerials.has(serial.toLocaleLowerCase()))
      .map((serial) => ({
        serial,
        partId: receipt.partId,
        partNo: receipt.partNo,
        itemName: receipt.itemName,
        receivedDate: receipt.recvDate,
        binLoc: receipt.binLoc,
      })),
  );
  const selectedPartAvailableSerials = availableSerials.filter((unit) => unit.partId === selectedPartId);

  function saveOutgoing(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const customer = customers.find((record) => record.id === selectedCustomerId);
    if (!customer || !selectedPart) {
      setActionError("Select a customer and Part No. before saving the outgoing shipment.");
      return;
    }
    const formData = new FormData(event.currentTarget);
    const qty = Number(formData.get("quantity"));
    if (!Number.isSafeInteger(qty) || qty < 1) {
      setActionError("Quantity must be a whole number greater than zero.");
      return;
    }
    if (selectedSerials.length !== qty) {
      setActionError(`Select exactly ${qty} available serial number${qty === 1 ? "" : "s"} to ship.`);
      return;
    }

    let latestReceipts: StockReceipt[];
    let latestShipments: OutgoingShipment[];
    try {
      const parsedReceipts: unknown = JSON.parse(window.localStorage.getItem(incomingStorageKey) ?? "[]");
      const parsedShipments: unknown = JSON.parse(window.localStorage.getItem(outgoingStorageKey) ?? "[]");
      if (!Array.isArray(parsedReceipts) || !parsedReceipts.every(isStockReceipt)
        || !Array.isArray(parsedShipments) || !parsedShipments.every(isOutgoingShipment)) {
        throw new Error("Invalid stock data");
      }
      latestReceipts = parsedReceipts;
      latestShipments = parsedShipments;
    } catch {
      setActionError("Could not verify available serial numbers. Review saved stock data and try again.");
      return;
    }
    const latestIssued = new Set(latestShipments.flatMap((shipment) => shipment.serialNumbers.map((serial) => serial.toLocaleLowerCase())));
    const latestAvailable = new Set(latestReceipts
      .filter((receipt) => receipt.partId === selectedPart.id)
      .flatMap((receipt) => receipt.serialNumbers ?? [])
      .filter((serial) => !latestIssued.has(serial.toLocaleLowerCase()))
      .map((serial) => serial.toLocaleLowerCase()));
    if (selectedSerials.some((serial) => !latestAvailable.has(serial.toLocaleLowerCase()))) {
      setActionError("One or more selected components are no longer available. Refresh the selection and try again.");
      return;
    }

    const shipment: OutgoingShipment = {
      id: crypto.randomUUID(),
      customerId: customer.id,
      customerName: customer.name,
      partId: selectedPart.id,
      partNo: selectedPart.partNo,
      itemName: selectedPart.itemName,
      quantity: qty,
      serialNumbers: selectedSerials,
      ticketOrProject: String(formData.get("rmaNumber")).trim(),
      contactPerson: String(formData.get("contactPerson")).trim(),
      contactPhone: String(formData.get("contactPhone")).trim(),
      contactEmail: String(formData.get("contactEmail")).trim(),
      address: String(formData.get("address")).trim(),
      shippedDate: getTodayDate(),
    };
    try {
      window.localStorage.setItem(outgoingStorageKey, JSON.stringify([shipment, ...latestShipments]));
      window.dispatchEvent(new Event(outgoingChangedEvent));
      setSelectedCustomerId("");
      setSelectedPartId("");
      setQuantity("");
      setSelectedSerials([]);
      setActionError("");
      event.currentTarget.reset();
    } catch {
      setActionError("Outgoing shipment could not be saved in this browser. Check available storage and try again.");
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
              <Link className="nav-subitem active" href="/outgoing-customer-hardware" data-label="Outgoing customer hardware" aria-current="page"><span aria-hidden="true">↗</span>Outgoing customer hardware</Link>
              <Link className="nav-subitem" href="/shipment-details" data-label="Shipment details"><span aria-hidden="true">▤</span>Shipment details</Link>
              <Link className="nav-subitem" href="/delivery-details" data-label="Delivery details"><span aria-hidden="true">▣</span>Delivery details</Link>
            </div>
          </details>
          <Link className="nav-item" href="/dashboard#overview" data-label="MIS"><span className="nav-icon" aria-hidden="true">▥</span>MIS</Link>
        </nav>
      </aside>

      <section className="dashboard-main">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span>/</span><span>Outword</span><span>/</span><b>Outgoing customer hardware</b></div>
          <div className="topbar-actions"><span className="topbar-avatar">AK</span></div>
        </header>

        <div className="dashboard-content outgoing-content">
          <div className="incoming-heading">
            <div><span className="eyebrow">OUTWORD</span><h1>Outgoing customer hardware</h1><p>Record customer, part number, quantity, and contact details for outgoing hardware.</p></div>
          </div>
          {(loaded.error || loadedParts.error || loadedStock.error || loadedOutgoing.error || actionError) && (
            <div className="storage-notice" role="alert">{actionError || loaded.error || loadedParts.error || loadedStock.error || loadedOutgoing.error}</div>
          )}
          <section className="panel incoming-panel outgoing-panel" aria-labelledby="outgoing-details-title">
            <div className="incoming-panel-heading">
              <span className="incoming-panel-icon" aria-hidden="true">↗</span>
              <div><h2 id="outgoing-details-title">Outgoing details</h2><p>Select a customer, part, and the specific available serial numbers to ship.</p></div>
            </div>
            <form className="outgoing-form" onSubmit={saveOutgoing}>
              <div className="incoming-fields outgoing-fields">
              <SearchableSelect
                name="customer"
                label="Customer"
                options={customers.map((customer) => ({ value: customer.id, label: customer.name }))}
                value={selectedCustomerId}
                onValueChange={(value) => { setSelectedCustomerId(value); setActionError(""); }}
                disabled={loaded.error !== "" || customers.length === 0}
                hint={customers.length === 0 && !loaded.error ? <>No active customers — <Link href="/masters/customers">add a customer in Masters</Link>.</> : undefined}
              />
              <SearchableSelect
                name="partNo"
                label="Part No."
                options={parts.map((part) => ({ value: part.id, label: `${part.partNo} — ${part.itemName}` }))}
                value={selectedPartId}
                onValueChange={(value) => { setSelectedPartId(value); setSelectedSerials([]); setQuantity(""); setActionError(""); }}
                disabled={loadedParts.error !== "" || parts.length === 0}
                hint={parts.length === 0 && !loadedParts.error ? <>No saved parts — <Link href="/masters/parts">add a part in Masters</Link>.</> : undefined}
              />
              <label className="form-field" htmlFor="outgoing-quantity">
                <span>Quantity <b>*</b></span>
                <input id="outgoing-quantity" name="quantity" type="number" min="1" max={selectedPartAvailableSerials.length || undefined} step="1" value={quantity} onChange={(event) => {
                  setQuantity(event.target.value);
                  setSelectedSerials([]);
                  setActionError("");
                }} placeholder="Enter quantity" required />
              </label>
              <label className="form-field" htmlFor="outgoing-rma">
                <span>Ticket No / Project Name. <b>*</b></span>
                <input id="outgoing-rma" name="rmaNumber" placeholder="Enter RMA number" maxLength={50} required />
              </label>
              <label className="form-field" htmlFor="outgoing-contact-person">
                <span>Contact person</span>
                <input id="outgoing-contact-person" name="contactPerson" placeholder="Enter contact person" maxLength={100} />
              </label>
              <label className="form-field" htmlFor="outgoing-contact-phone">
                <span>Contact phone</span>
                <input id="outgoing-contact-phone" name="contactPhone" type="tel" placeholder="Enter contact phone" maxLength={30} />
              </label>
              <label className="form-field" htmlFor="outgoing-contact-email">
                <span>Contact email</span>
                <input id="outgoing-contact-email" name="contactEmail" type="email" placeholder="Enter contact email" maxLength={150} />
              </label>
              <label className="form-field outgoing-address-field" htmlFor="outgoing-address">
                <span>Address</span>
                <textarea id="outgoing-address" name="address" placeholder="Enter address" maxLength={300} rows={3} />
              </label>
              </div>
              {selectedPartId && (
                <section className="outgoing-serial-picker" aria-label="Available component serial numbers">
                  <div className="outgoing-serial-picker-heading">
                    <strong>Available components{selectedPart ? ` — ${selectedPart.partNo}` : ""}</strong>
                    <span>{selectedSerials.length}{quantity ? ` / ${quantity}` : ""} selected · {selectedPartAvailableSerials.length} available</span>
                  </div>
                  {selectedPartAvailableSerials.length === 0
                    ? <p className="outgoing-no-serials">No serial-tracked components are available for this part. Receive and register component serial numbers in Incoming Material first.</p>
                    : <div className="outgoing-serial-list">
                      {selectedPartAvailableSerials.map((unit) => {
                        const checked = selectedSerials.includes(unit.serial);
                        const requestedQuantity = Number(quantity);
                        const selectionLimitReached = Number.isSafeInteger(requestedQuantity)
                          && requestedQuantity > 0
                          && selectedSerials.length >= requestedQuantity
                          && !checked;
                        return (
                          <label className={`outgoing-serial-option${checked ? " selected" : ""}`} key={unit.serial}>
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={selectionLimitReached}
                              onChange={(event) => {
                                setSelectedSerials((current) => event.target.checked
                                  ? [...current, unit.serial]
                                  : current.filter((serial) => serial !== unit.serial));
                                setActionError("");
                              }}
                            />
                            <span><strong>{unit.serial}</strong><small>{unit.itemName} · Received {unit.receivedDate} · Bin {unit.binLoc}</small></span>
                          </label>
                        );
                      })}
                    </div>}
                </section>
              )}
              <div className="outgoing-form-actions">
                <button className="save-entry" type="submit" disabled={Boolean(loaded.error || loadedParts.error || loadedStock.error || loadedOutgoing.error)}>
                  Ship selected components
                </button>
              </div>
            </form>
          </section>
          <section className="panel outgoing-shipment-panel" aria-labelledby="outgoing-shipment-list-title">
            <div className="incoming-panel-heading">
              <span className="incoming-panel-icon" aria-hidden="true">▤</span>
              <div><h2 id="outgoing-shipment-list-title">Shipped components</h2><p>{loadedOutgoing.records.length} shipment records. Shipped serials are no longer available for selection.</p></div>
            </div>
            <div className="orders-table-wrap">
              <table className="orders-table outgoing-shipment-table">
                <thead><tr><th>SHIP DATE</th><th>CUSTOMER</th><th>PART NO.</th><th>ITEM</th><th>SERIAL NUMBERS</th><th>QTY</th><th>TICKET / PROJECT</th></tr></thead>
                <tbody>{loadedOutgoing.records.map((shipment) => (
                  <tr key={shipment.id}>
                    <td>{shipment.shippedDate}</td>
                    <td>{shipment.customerName}</td>
                    <td className="part-number">{shipment.partNo}</td>
                    <td>{shipment.itemName}</td>
                    <td>{shipment.serialNumbers.join(", ")}</td>
                    <td>{shipment.quantity}</td>
                    <td>{shipment.ticketOrProject}</td>
                  </tr>
                ))}</tbody>
              </table>
              {loadedOutgoing.records.length === 0 && <div className="transactions-empty"><strong>No components shipped yet</strong><p>Saved shipments will appear here with their unique serial numbers.</p></div>}
            </div>
          </section>
          <footer className="dashboard-footer"><span>© 2026 Aspire Infocom Technology</span><span>All systems operational <i /></span></footer>
        </div>
      </section>
    </main>
  );
}

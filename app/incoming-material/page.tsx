"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, useSyncExternalStore, type FormEvent } from "react";

type Part = {
  id: string;
  customerName: string;
  assetOwnerName: string;
  hardwareCategory: string;
  inventoryCategory?: string;
  itemName: string;
  itemDescription: string;
  partNo: string;
  orderingPartNo?: string;
};

type IncomingMaterial = {
  id: string;
  partId: string;
  partNo: string;
  customerName: string;
  assetOwnerName: string;
  hardwareCategory: string;
  inventoryCategory: string;
  itemName: string;
  itemDescription: string;
  orderingPartNo: string;
  recvFrom: string;
  recvDate: string;
  inwDcNo: string;
  inwDcDate: string;
  inwCourier: string;
  inwAwbNo: string;
  inwPartStatus: string;
  inwTicketNo: string;
  project: string;
  whLoc: string;
  qty: number;
  binLoc: string;
  rate: number;
  serialNumbers?: string[];
  binColumn?: string;
  binRow?: number;
};

type WarehouseColumn = {
  id: string;
  column: string;
  rows: number;
  maxCapacity: number;
};

type OutgoingShipment = {
  serialNumbers: string[];
};

const partsStorageKey = "aspire-erp-parts";
const partsStorageUnavailable = "__aspire_erp_parts_storage_unavailable__";
const partsChangedEvent = "aspire-erp-parts-updated";
const incomingStorageKey = "aspire-erp-incoming-material";
const incomingStorageUnavailable = "__aspire_erp_incoming_material_storage_unavailable__";
const incomingChangedEvent = "aspire-erp-incoming-material-updated";
const warehouseStorageKey = "aspire-erp-warehouse-columns";
const warehouseStorageUnavailable = "__aspire_erp_warehouse_storage_unavailable__";
const warehouseChangedEvent = "aspire-erp-warehouse-columns-updated";
const warehouseLocationsStorageKey = "aspire-erp-incoming-warehouse-locations";
const warehouseLocationsChangedEvent = "aspire-erp-incoming-warehouse-locations-updated";
const partStatusesStorageKey = "aspire-erp-incoming-part-statuses";
const partStatusesChangedEvent = "aspire-erp-incoming-part-statuses-updated";
const masterOptionsUnavailable = "__aspire_erp_incoming_master_options_unavailable__";
const outgoingStorageKey = "aspire-erp-outgoing-customer-hardware";
const outgoingStorageUnavailable = "__aspire_erp_outgoing_storage_unavailable__";
const outgoingChangedEvent = "aspire-erp-outgoing-customer-hardware-updated";

function subscribeToParts(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(partsChangedEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(partsChangedEvent, onChange);
  };
}

function subscribeToIncoming(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(incomingChangedEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(incomingChangedEvent, onChange);
  };
}

function subscribeToWarehouse(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(warehouseChangedEvent, onChange);
  window.addEventListener(incomingChangedEvent, onChange);
  window.addEventListener(outgoingChangedEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(warehouseChangedEvent, onChange);
    window.removeEventListener(incomingChangedEvent, onChange);
    window.removeEventListener(outgoingChangedEvent, onChange);
  };
}

function subscribeToMasterOptions(eventName: string, onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(eventName, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(eventName, onChange);
  };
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

function getWarehouseSnapshot() {
  try {
    return window.localStorage.getItem(warehouseStorageKey) ?? "[]";
  } catch {
    return warehouseStorageUnavailable;
  }
}

function getMasterOptionsSnapshot(storageKey: string) {
  try {
    return window.localStorage.getItem(storageKey) ?? "[]";
  } catch {
    return masterOptionsUnavailable;
  }
}

function getOutgoingSnapshot() {
  try {
    return window.localStorage.getItem(outgoingStorageKey) ?? "[]";
  } catch {
    return outgoingStorageUnavailable;
  }
}

function isMasterOptionList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string" && item.trim().length > 0);
}

function parseMasterOptions(snapshot: string | null, label: string) {
  if (snapshot === null) return { options: [] as string[], error: "" };
  if (snapshot === masterOptionsUnavailable) {
    return { options: [] as string[], error: `${label} master data is unavailable. Check browser storage and try again.` };
  }
  try {
    const parsed: unknown = JSON.parse(snapshot);
    if (!isMasterOptionList(parsed)) throw new Error("Invalid master option list");
    return { options: parsed, error: "" };
  } catch {
    return { options: [] as string[], error: `Saved ${label.toLowerCase()} master data has an invalid format. Review its Master list.` };
  }
}

function getServerSnapshot() {
  return null;
}

function isPart(value: unknown): value is Part {
  if (!value || typeof value !== "object") return false;
  const part = value as Record<string, unknown>;
  return typeof part.id === "string"
    && typeof part.customerName === "string"
    && typeof part.assetOwnerName === "string"
    && typeof part.hardwareCategory === "string"
    && typeof part.itemName === "string"
    && typeof part.itemDescription === "string"
    && typeof part.partNo === "string";
}

function isIncomingMaterial(value: unknown): value is IncomingMaterial {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return typeof item.id === "string"
    && typeof item.partId === "string"
    && typeof item.partNo === "string"
    && typeof item.customerName === "string"
    && typeof item.assetOwnerName === "string"
    && typeof item.hardwareCategory === "string"
    && typeof item.inventoryCategory === "string"
    && typeof item.itemName === "string"
    && typeof item.itemDescription === "string"
    && typeof item.orderingPartNo === "string"
    && typeof item.recvFrom === "string"
    && typeof item.recvDate === "string"
    && typeof item.inwDcNo === "string"
    && typeof item.inwDcDate === "string"
    && typeof item.inwCourier === "string"
    && typeof item.inwAwbNo === "string"
    && typeof item.inwPartStatus === "string"
    && typeof item.inwTicketNo === "string"
    && typeof item.project === "string"
    && typeof item.whLoc === "string"
    && typeof item.qty === "number"
    && Number.isFinite(item.qty)
    && typeof item.binLoc === "string"
    && typeof item.rate === "number"
    && Number.isFinite(item.rate)
    && (item.serialNumbers === undefined || (Array.isArray(item.serialNumbers) && item.serialNumbers.every((serial) => typeof serial === "string")))
    && (item.binColumn === undefined || typeof item.binColumn === "string")
    && (item.binRow === undefined || (typeof item.binRow === "number" && Number.isSafeInteger(item.binRow)));
}

function isWarehouseColumn(value: unknown): value is WarehouseColumn {
  if (!value || typeof value !== "object") return false;
  const column = value as Record<string, unknown>;
  return typeof column.id === "string"
    && typeof column.column === "string"
    && typeof column.rows === "number"
    && Number.isSafeInteger(column.rows)
    && column.rows > 0
    && typeof column.maxCapacity === "number"
    && Number.isSafeInteger(column.maxCapacity)
    && column.maxCapacity > 0;
}

function isOutgoingShipment(value: unknown): value is OutgoingShipment {
  if (!value || typeof value !== "object") return false;
  const shipment = value as Record<string, unknown>;
  return Array.isArray(shipment.serialNumbers) && shipment.serialNumbers.every((serial) => typeof serial === "string");
}

function getTodayDate() {
  const today = new Date();
  const localDate = new Date(today.getTime() - today.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 10);
}

function generateSerialNumbers(partNo: string, quantity: number, records: IncomingMaterial[]) {
  const trimmedPartNo = partNo.trim();
  const prefix = `${trimmedPartNo}-`;
  const normalizedPrefix = prefix.toLocaleLowerCase();
  const normalizedPartNo = trimmedPartNo.toLocaleLowerCase();
  const reservedSerials = new Set(
    records.flatMap((record) => record.serialNumbers ?? []).map((serial) => serial.trim().toLocaleLowerCase()),
  );
  let lastSequence = 0;

  for (const record of records) {
    if (record.partNo.trim().toLocaleLowerCase() !== normalizedPartNo) continue;
    for (const serial of record.serialNumbers ?? []) {
      if (!serial.toLocaleLowerCase().startsWith(normalizedPrefix)) continue;
      const suffix = serial.slice(prefix.length);
      if (!/^\d+$/.test(suffix)) continue;
      const sequence = Number(suffix);
      if (Number.isSafeInteger(sequence)) lastSequence = Math.max(lastSequence, sequence);
    }
  }

  const generated: string[] = [];
  while (generated.length < quantity) {
    lastSequence += 1;
    if (!Number.isSafeInteger(lastSequence)) {
      throw new Error("The serial number sequence is too large. Contact an administrator.");
    }
    const serial = `${prefix}${String(lastSequence).padStart(6, "0")}`;
    const normalized = serial.toLocaleLowerCase();
    if (reservedSerials.has(normalized)) continue;
    reservedSerials.add(normalized);
    generated.push(serial);
  }
  return generated;
}

export default function IncomingMaterialPage() {
  const partsSnapshot = useSyncExternalStore(subscribeToParts, getPartsSnapshot, getServerSnapshot);
  const incomingSnapshot = useSyncExternalStore(subscribeToIncoming, getIncomingSnapshot, getServerSnapshot);
  const warehouseSnapshot = useSyncExternalStore(subscribeToWarehouse, getWarehouseSnapshot, getServerSnapshot);
  const outgoingSnapshot = useSyncExternalStore(subscribeToWarehouse, getOutgoingSnapshot, getServerSnapshot);
  const warehouseLocationsSnapshot = useSyncExternalStore(
    (onChange) => subscribeToMasterOptions(warehouseLocationsChangedEvent, onChange),
    () => getMasterOptionsSnapshot(warehouseLocationsStorageKey),
    getServerSnapshot,
  );
  const partStatusesSnapshot = useSyncExternalStore(
    (onChange) => subscribeToMasterOptions(partStatusesChangedEvent, onChange),
    () => getMasterOptionsSnapshot(partStatusesStorageKey),
    getServerSnapshot,
  );
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [partQuery, setPartQuery] = useState("");
  const [selectedPart, setSelectedPart] = useState<Part | null>(null);
  const [selectedBinColumn, setSelectedBinColumn] = useState("");
  const [selectedBinRow, setSelectedBinRow] = useState("");
  const [recvDate, setRecvDate] = useState("");
  const [quantity, setQuantity] = useState("");
  const [actionError, setActionError] = useState("");

  const parts = useMemo(() => {
    if (partsSnapshot === partsStorageUnavailable) return { records: [] as Part[], error: "Parts data is unavailable. Check browser storage and try again." };
    try {
      const parsed: unknown = JSON.parse(partsSnapshot ?? "[]");
      if (!Array.isArray(parsed) || !parsed.every(isPart)) throw new Error("Invalid parts");
      return { records: parsed, error: "" };
    } catch {
      return { records: [] as Part[], error: "Saved parts data has an invalid format. Review the Parts list in Master." };
    }
  }, [partsSnapshot]);

  const incoming = useMemo(() => {
    if (incomingSnapshot === incomingStorageUnavailable) return { records: [] as IncomingMaterial[], error: "Incoming material data is unavailable. Check browser storage and try again." };
    try {
      const parsed: unknown = JSON.parse(incomingSnapshot ?? "[]");
      if (!Array.isArray(parsed) || !parsed.every(isIncomingMaterial)) throw new Error("Invalid incoming material");
      return { records: parsed, error: "" };
    } catch {
      return { records: [] as IncomingMaterial[], error: "Saved incoming material data has an invalid format. Clear this browser's saved incoming material data to continue." };
    }
  }, [incomingSnapshot]);

  const warehouse = useMemo(() => {
    if (warehouseSnapshot === warehouseStorageUnavailable) {
      return { records: [] as WarehouseColumn[], error: "Warehouse column data is unavailable. Check browser storage and try again." };
    }
    try {
      const parsed: unknown = JSON.parse(warehouseSnapshot ?? "[]");
      if (!Array.isArray(parsed) || !parsed.every(isWarehouseColumn)) throw new Error("Invalid warehouse columns");
      return { records: parsed, error: "" };
    } catch {
      return { records: [] as WarehouseColumn[], error: "Saved warehouse column data has an invalid format. Review Warehouse Columns in Master." };
    }
  }, [warehouseSnapshot]);

  const outgoing = useMemo(() => {
    if (outgoingSnapshot === outgoingStorageUnavailable) {
      return { records: [] as OutgoingShipment[], error: "Outgoing shipment data is unavailable. Check browser storage and try again." };
    }
    try {
      const parsed: unknown = JSON.parse(outgoingSnapshot ?? "[]");
      if (!Array.isArray(parsed) || !parsed.every(isOutgoingShipment)) throw new Error("Invalid outgoing shipments");
      return { records: parsed, error: "" };
    } catch {
      return { records: [] as OutgoingShipment[], error: "Saved outgoing shipment data has an invalid format." };
    }
  }, [outgoingSnapshot]);

  const warehouseLocations = useMemo(
    () => parseMasterOptions(warehouseLocationsSnapshot, "Warehouse Location"),
    [warehouseLocationsSnapshot],
  );
  const partStatuses = useMemo(
    () => parseMasterOptions(partStatusesSnapshot, "Incoming Part Status"),
    [partStatusesSnapshot],
  );

  const selectedColumn = warehouse.records.find((column) => column.column === selectedBinColumn);
  function getColumnOccupancy(column: string, receipts: IncomingMaterial[] = incoming.records, shipments: OutgoingShipment[] = outgoing.records) {
    const issued = new Set(shipments.flatMap((shipment) => shipment.serialNumbers.map((serial) => serial.toLocaleLowerCase())));
    return receipts.reduce((total, receipt) => {
      const legacyColumn = receipt.binLoc.match(/^(.+)-\d+$/)?.[1];
      const receiptColumn = receipt.binColumn ?? legacyColumn;
      if (receiptColumn?.toLocaleLowerCase() !== column.toLocaleLowerCase()) return total;
      if (receipt.serialNumbers) {
        return total + receipt.serialNumbers.filter((serial) => !issued.has(serial.toLocaleLowerCase())).length;
      }
      return total + receipt.qty;
    }, 0);
  }

  const selectedColumnOccupancy = selectedColumn
    ? getColumnOccupancy(selectedColumn.column)
    : 0;
  const selectedColumnCapacity = selectedColumn?.maxCapacity ?? 0;

  const statuses = useMemo(
    () => [...new Set([...partStatuses.options, ...incoming.records.map((item) => item.inwPartStatus)])]
      .sort((left, right) => left.localeCompare(right)),
    [incoming.records, partStatuses.options],
  );
  const availableParts = useMemo(() => {
    const query = partQuery.trim().toLocaleLowerCase();
    return parts.records.filter((part) => !query || part.partNo.toLocaleLowerCase().includes(query));
  }, [partQuery, parts.records]);
  const query = search.trim().toLocaleLowerCase();
  const visibleMaterials = incoming.records
    .filter((item) => !statusFilter || item.inwPartStatus === statusFilter)
    .filter((item) => !query || [
      item.partNo,
      item.customerName,
      item.assetOwnerName,
      item.hardwareCategory,
      item.inventoryCategory,
      item.itemName,
      item.recvFrom,
      item.inwDcNo,
      item.inwCourier,
      item.inwAwbNo,
      item.inwPartStatus,
      item.inwTicketNo,
      item.project,
      item.whLoc,
      item.binLoc,
      item.recvDate,
      item.inwDcDate,
    ].some((value) => value.toLocaleLowerCase().includes(query)))
    .sort((left, right) => right.recvDate.localeCompare(left.recvDate));

  function openNewMaterial() {
    setActionError("");
    setSelectedPart(null);
    setPartQuery("");
    setSelectedBinColumn("");
    setSelectedBinRow("");
    setRecvDate(getTodayDate());
    setQuantity("");
    setDialogOpen(true);
  }

  function updateQuantity(value: string) {
    setQuantity(value);
    const nextQuantity = Number(value);
    setActionError(nextQuantity > 1000 ? "Quantity cannot exceed 1,000 components per receipt." : "");
  }

  function selectPart(value: string) {
    setPartQuery(value);
    const matches = parts.records.filter((part) => part.partNo.toLocaleLowerCase() === value.trim().toLocaleLowerCase());
    setSelectedPart(matches.length === 1 ? matches[0] : null);
    setActionError("");
  }

  function saveMaterial(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedPart) {
      setActionError("Select a saved part by Part No. before saving the incoming material.");
      return;
    }
    const formData = new FormData(event.currentTarget);
    const qty = Number(formData.get("qty"));
    const rate = Number(formData.get("rate"));
    const inwDcDate = String(formData.get("inwDcDate"));
    const inwPartStatus = String(formData.get("inwPartStatus")).trim();
    const whLoc = String(formData.get("whLoc")).trim();
    if (inwDcDate > getTodayDate()) {
      setActionError("INW_DC_DATE cannot be later than today.");
      return;
    }
    if (!Number.isSafeInteger(qty) || qty <= 0 || qty > 1000 || !Number.isFinite(rate) || rate < 0) {
      setActionError("Quantity must be a whole number between 1 and 1,000, and rate must be non-negative.");
      return;
    }
    if (!selectedColumn || !Number.isSafeInteger(Number(selectedBinRow))
      || Number(selectedBinRow) < 1 || Number(selectedBinRow) > selectedColumn.rows) {
      setActionError("Select a configured warehouse column and row for BIN_LOC.");
      return;
    }
    let latestWarehouseLocations: string[];
    let latestPartStatuses: string[];
    let latestIncoming: IncomingMaterial[];
    let latestWarehouse: WarehouseColumn[];
    let latestOutgoing: OutgoingShipment[];
    try {
      const saved = window.localStorage.getItem(incomingStorageKey) ?? "[]";
      const savedColumns = window.localStorage.getItem(warehouseStorageKey) ?? "[]";
      const savedShipments = window.localStorage.getItem(outgoingStorageKey) ?? "[]";
      const savedWarehouseLocations = window.localStorage.getItem(warehouseLocationsStorageKey) ?? "[]";
      const savedPartStatuses = window.localStorage.getItem(partStatusesStorageKey) ?? "[]";
      const parsedIncoming: unknown = JSON.parse(saved);
      const parsedColumns: unknown = JSON.parse(savedColumns);
      const parsedShipments: unknown = JSON.parse(savedShipments);
      const parsedWarehouseLocations: unknown = JSON.parse(savedWarehouseLocations);
      const parsedPartStatuses: unknown = JSON.parse(savedPartStatuses);
      if (!Array.isArray(parsedIncoming) || !parsedIncoming.every(isIncomingMaterial)
        || !Array.isArray(parsedColumns) || !parsedColumns.every(isWarehouseColumn)
        || !Array.isArray(parsedShipments) || !parsedShipments.every(isOutgoingShipment)
        || !isMasterOptionList(parsedWarehouseLocations) || !isMasterOptionList(parsedPartStatuses)) {
        throw new Error("Invalid inventory data");
      }
      latestIncoming = parsedIncoming;
      latestWarehouse = parsedColumns;
      latestOutgoing = parsedShipments;
      latestWarehouseLocations = parsedWarehouseLocations;
      latestPartStatuses = parsedPartStatuses;
    } catch {
      setActionError("Could not verify master lists, warehouse capacity, or serial numbers. Review the saved data and try again.");
      return;
    }
    if (!latestPartStatuses.includes(inwPartStatus)) {
      setActionError("Select an INW_PART_STATUS from the current Incoming Part Status master list.");
      return;
    }
    if (!latestWarehouseLocations.includes(whLoc)) {
      setActionError("Select a WH_LOC from the current Warehouse Location master list.");
      return;
    }
    const latestColumn = latestWarehouse.find((column) => column.column === selectedColumn.column);
    if (!latestColumn || Number(selectedBinRow) > latestColumn.rows) {
      setActionError("The selected warehouse location is no longer configured. Choose another column and row.");
      return;
    }
    const occupied = getColumnOccupancy(latestColumn.column, latestIncoming, latestOutgoing);
    if (occupied + qty > latestColumn.maxCapacity) {
      setActionError(`Column ${latestColumn.column} has room for only ${Math.max(0, latestColumn.maxCapacity - occupied)} more component(s) across its rows.`);
      return;
    }
    let generatedSerialNumbers: string[];
    try {
      generatedSerialNumbers = generateSerialNumbers(selectedPart.partNo, qty, latestIncoming);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Could not generate component serial numbers.");
      return;
    }
    const receivedToday = getTodayDate();
    setRecvDate(receivedToday);
    const material: IncomingMaterial = {
      id: crypto.randomUUID(),
      partId: selectedPart.id,
      partNo: selectedPart.partNo,
      customerName: selectedPart.customerName,
      assetOwnerName: selectedPart.assetOwnerName,
      hardwareCategory: selectedPart.hardwareCategory,
      inventoryCategory: selectedPart.inventoryCategory ?? "",
      itemName: selectedPart.itemName,
      itemDescription: selectedPart.itemDescription,
      orderingPartNo: selectedPart.orderingPartNo ?? "",
      recvFrom: String(formData.get("recvFrom")).trim(),
      recvDate: receivedToday,
      inwDcNo: String(formData.get("inwDcNo")).trim(),
      inwDcDate,
      inwCourier: String(formData.get("inwCourier")).trim(),
      inwAwbNo: String(formData.get("inwAwbNo")).trim(),
      inwPartStatus,
      inwTicketNo: String(formData.get("inwTicketNo")).trim(),
      project: String(formData.get("project")).trim(),
      whLoc,
      qty,
      binLoc: `${latestColumn.column}-${selectedBinRow}`,
      binColumn: latestColumn.column,
      binRow: Number(selectedBinRow),
      rate,
      serialNumbers: generatedSerialNumbers,
    };
    try {
      window.localStorage.setItem(incomingStorageKey, JSON.stringify([material, ...latestIncoming]));
      setActionError("");
      setDialogOpen(false);
      window.dispatchEvent(new Event(incomingChangedEvent));
    } catch {
      setActionError("Incoming material could not be saved in this browser. Check available storage and try again.");
    }
  }

  const storageError = actionError || parts.error || incoming.error || warehouse.error || outgoing.error
    || warehouseLocations.error || partStatuses.error;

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
              <Link className="nav-subitem" href="/masters/warehouse-columns" data-label="Warehouse Columns"><span aria-hidden="true">▤</span>Warehouse Columns</Link>
              <Link className="nav-subitem" href="/masters/warehouse-locations" data-label="Warehouse Location"><span aria-hidden="true">⌖</span>Warehouse Location</Link>
              <Link className="nav-subitem" href="/masters/incoming-part-statuses" data-label="Incoming Part Status"><span aria-hidden="true">✓</span>Incoming Part Status</Link>
            </div>
          </details>
          <details className="sidebar-nav-group" open>
            <summary className="nav-item active" data-label="Inword" aria-current="page"><span className="nav-icon" aria-hidden="true">▤</span>Inword<span className="nav-group-chevron" aria-hidden="true">⌄</span></summary>
            <div className="sidebar-subnav" aria-label="Inword submenu">
              <Link className="nav-subitem" href="/incoming-from-ir" data-label="Incoming from IR"><span aria-hidden="true">↘</span>Incoming from IR</Link>
              <Link className="nav-subitem active" href="/incoming-material" data-label="Incoming Material" aria-current="page"><span aria-hidden="true">▣</span>Incoming Material</Link>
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
          <div className="breadcrumb"><span>Workspace</span><span>/</span><span>Inword</span><span>/</span><b>Incoming Material</b></div>
          <div className="topbar-actions"><span className="topbar-avatar">AK</span></div>
        </header>
        <div className="dashboard-content incoming-material-content">
          <div className="incoming-material-heading">
            <div><span className="eyebrow">INWORD</span><h1>Incoming Material</h1><p>Search, filter, and record received material against saved parts.</p></div>
            <button className="account-action income-action" onClick={openNewMaterial}><span>＋</span>Add material</button>
          </div>
          {storageError && <div className="storage-notice" role="alert">{storageError}</div>}

          <section className="panel incoming-material-panel" aria-label="Incoming material list">
            <div className="incoming-material-list-heading"><div><h2>Incoming material</h2><p>{incoming.records.length} {incoming.records.length === 1 ? "receipt" : "receipts"} recorded.</p></div></div>
            <div className="parts-toolbar">
              <label className="transaction-search">
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3" /><path d="m16 16 4 4" /></svg>
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search incoming material..." aria-label="Search incoming material" />
              </label>
              <label className="incoming-material-status-filter"><span>Part status</span>
                <select aria-label="Filter by part status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                  <option value="">All statuses</option>
                  {statuses.map((status) => <option key={status} value={status}>{status}</option>)}
                </select>
              </label>
              <span className="master-count">{visibleMaterials.length} {visibleMaterials.length === 1 ? "receipt" : "receipts"}</span>
            </div>
            <div className="orders-table-wrap incoming-material-table-wrap">
              <table className="orders-table incoming-material-table">
                <thead><tr><th>RECEIVED DATE</th><th>PART NO.</th><th>ITEM</th><th>CUSTOMER</th><th>DC NO.</th><th>COURIER / AWB</th><th>STATUS</th><th>PROJECT</th><th>QTY</th><th>RATE</th></tr></thead>
                <tbody>{visibleMaterials.map((item) => (
                  <tr key={item.id}>
                    <td>{item.recvDate}</td><td className="part-number">{item.partNo}</td><td><span className="part-item-name">{item.itemName}</span><small className="part-item-description">{item.inventoryCategory || item.hardwareCategory}</small></td>
                    <td>{item.customerName}</td><td>{item.inwDcNo}</td><td>{item.inwCourier}<small className="part-item-description">{item.inwAwbNo}</small></td>
                    <td><span className="incoming-material-status">{item.inwPartStatus}</span></td><td>{item.project}</td><td>{item.qty}</td><td>{item.rate.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  </tr>
                ))}</tbody>
              </table>
              {visibleMaterials.length === 0 && <div className="transactions-empty"><strong>{incoming.records.length === 0 ? "No incoming material yet" : "No matching receipts"}</strong><p>{incoming.records.length === 0 ? "Add a material receipt to start your incoming material list." : "Try a different search or status filter."}</p>{incoming.records.length === 0 && <button className="empty-add-income" onClick={openNewMaterial}>Add material</button>}</div>}
            </div>
            <div className="transactions-footer"><span>Showing {visibleMaterials.length} of {incoming.records.length} receipts</span><span>Incoming material is saved in this browser</span></div>
          </section>
          <footer className="dashboard-footer"><span>© 2026 Aspire Infocom Technology</span><span>All systems operational <i /></span></footer>
        </div>
      </section>

      {dialogOpen && (
        <div className="entry-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialogOpen(false); }}>
          <section className="entry-modal incoming-material-modal" role="dialog" aria-modal="true" aria-labelledby="incoming-material-title">
            <div className="entry-modal-heading"><div><span className="eyebrow">INWORD</span><h2 id="incoming-material-title">Add incoming material</h2><p className="incoming-material-dialog-hint">Select a Part No. to automatically fill its saved part details.</p></div><button className="modal-close" onClick={() => setDialogOpen(false)} aria-label="Close dialog">×</button></div>
            {actionError && <div className="storage-notice incoming-material-error" role="alert">{actionError}</div>}
            <form className="entry-form incoming-material-form" onSubmit={saveMaterial}>
              <label className="form-field"><span>Part No. <b>*</b></span>
                <input list="incoming-part-numbers" value={partQuery} onChange={(event) => selectPart(event.target.value)} placeholder="Enter or search Part No." required />
                <datalist id="incoming-part-numbers">{availableParts.map((part) => <option key={part.id} value={part.partNo}>{part.itemName}</option>)}</datalist>
                {parts.records.length === 0 && !parts.error && <small className="incoming-field-hint">Add parts in <Link href="/masters/parts">Master → Parts</Link> before recording incoming material.</small>}
              </label>

              <div className="incoming-material-part-details">
                <label className="form-field"><span>Customer name</span><input value={selectedPart?.customerName ?? ""} readOnly placeholder="Auto-filled from Part No." /></label>
                <label className="form-field"><span>Asset owner name</span><input value={selectedPart?.assetOwnerName ?? ""} readOnly placeholder="Auto-filled from Part No." /></label>
                <label className="form-field"><span>Hardware category</span><input value={selectedPart?.hardwareCategory ?? ""} readOnly placeholder="Auto-filled from Part No." /></label>
                <label className="form-field"><span>Inventory category</span><input value={selectedPart?.inventoryCategory ?? ""} readOnly placeholder="Auto-filled from Part No." /></label>
                <label className="form-field"><span>Item name</span><input value={selectedPart?.itemName ?? ""} readOnly placeholder="Auto-filled from Part No." /></label>
                <label className="form-field"><span>Ordering part no.</span><input value={selectedPart?.orderingPartNo ?? ""} readOnly placeholder="Auto-filled from Part No." /></label>
                <label className="form-field"><span>Item description</span><textarea value={selectedPart?.itemDescription ?? ""} readOnly placeholder="Auto-filled from Part No." rows={2} /></label>
              </div>

              <div className="incoming-material-fields">
                <label className="form-field"><span>RECV_FROM <b>*</b></span><input name="recvFrom" maxLength={120} required /></label>
                <label className="form-field"><span>RECV_DATE</span><input type="date" value={recvDate} readOnly required /></label>
                <label className="form-field"><span>INW_DC_NO <b>*</b></span><input name="inwDcNo" maxLength={80} required /></label>
                <label className="form-field"><span>INW_DC_DATE <b>*</b></span><input type="date" name="inwDcDate" max={getTodayDate()} required /></label>
                <label className="form-field"><span>INW_COURIER <b>*</b></span><input name="inwCourier" maxLength={100} required /></label>
                <label className="form-field"><span>INW_AWB_NO <b>*</b></span><input name="inwAwbNo" maxLength={80} required /></label>
                <label className="form-field"><span>INW_PART_STATUS <b>*</b></span>
                  <select name="inwPartStatus" required disabled={partStatuses.options.length === 0 || Boolean(partStatuses.error)}>
                    <option value="">Select part status</option>
                    {partStatuses.options.map((status) => <option key={status} value={status}>{status}</option>)}
                  </select>
                  {partStatuses.options.length === 0 && !partStatuses.error && <small className="incoming-field-hint">Add options in <Link href="/masters/incoming-part-statuses">Master → Incoming Part Status</Link>.</small>}
                </label>
                <label className="form-field"><span>INW_TICKET_NO <b>*</b></span><input name="inwTicketNo" maxLength={80} required /></label>
                <label className="form-field"><span>PROJECT <b>*</b></span><input name="project" maxLength={120} required /></label>
                <label className="form-field"><span>WH_LOC <b>*</b></span>
                  <select name="whLoc" required disabled={warehouseLocations.options.length === 0 || Boolean(warehouseLocations.error)}>
                    <option value="">Select warehouse location</option>
                    {warehouseLocations.options.map((location) => <option key={location} value={location}>{location}</option>)}
                  </select>
                  {warehouseLocations.options.length === 0 && !warehouseLocations.error && <small className="incoming-field-hint">Add options in <Link href="/masters/warehouse-locations">Master → Warehouse Location</Link>.</small>}
                </label>
                <label className="form-field"><span>Qty (components) <b>*</b></span><input type="number" name="qty" min="1" max="1000" step="1" value={quantity} onChange={(event) => updateQuantity(event.target.value)} required /></label>
                <label className="form-field"><span>BIN_LOC column <b>*</b></span>
                  <select name="binColumn" value={selectedBinColumn} onChange={(event) => {
                    setSelectedBinColumn(event.target.value);
                    setSelectedBinRow("");
                    setActionError("");
                  }} required disabled={warehouse.records.length === 0 || Boolean(warehouse.error)}>
                    <option value="">Select a column</option>
                    {warehouse.records.map((column) => <option key={column.id} value={column.column}>{column.column} ({column.rows} rows)</option>)}
                  </select>
                  {warehouse.records.length === 0 && !warehouse.error && <small className="incoming-field-hint">Configure columns and capacity in <Link href="/masters/warehouse-columns">Master → Warehouse Columns</Link>.</small>}
                </label>
                <label className="form-field"><span>BIN_LOC row <b>*</b></span>
                  <select name="binRow" value={selectedBinRow} onChange={(event) => { setSelectedBinRow(event.target.value); setActionError(""); }} required disabled={!selectedColumn}>
                    <option value="">Select a row</option>
                    {selectedColumn && Array.from({ length: selectedColumn.rows }, (_, index) => index + 1).map((row) => <option key={row} value={row}>Row {row}</option>)}
                  </select>
                </label>
                {selectedColumn && selectedBinRow && <p className="incoming-bin-capacity" aria-live="polite">
                  Column {selectedColumn.column} ({selectedColumn.rows} rows): {Math.max(0, selectedColumnCapacity - selectedColumnOccupancy)} of {selectedColumnCapacity} component spaces available across the column.
                </p>}
                <label className="form-field"><span>RATE <b>*</b></span><input type="number" name="rate" min="0" step="0.01" required /></label>
              </div>
              <div className="entry-form-actions"><button type="button" className="cancel-entry" onClick={() => setDialogOpen(false)}>Cancel</button><button type="submit" className="save-entry">Save material</button></div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}

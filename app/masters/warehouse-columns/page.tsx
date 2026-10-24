"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, useSyncExternalStore, type FormEvent } from "react";

type WarehouseColumn = {
  id: string;
  column: string;
  rows: number;
  maxCapacity: number;
};

type StockReceipt = {
  binColumn?: string;
  binRow?: number;
  binLoc?: string;
  qty?: number;
  serialNumbers?: string[];
};

type Shipment = {
  serialNumbers: string[];
};

const columnsStorageKey = "aspire-erp-warehouse-columns";
const columnsChangedEvent = "aspire-erp-warehouse-columns-updated";
const incomingStorageKey = "aspire-erp-incoming-material";
const outgoingStorageKey = "aspire-erp-outgoing-customer-hardware";
const outgoingChangedEvent = "aspire-erp-outgoing-customer-hardware-updated";
const storageUnavailable = "__aspire_erp_warehouse_storage_unavailable__";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(columnsChangedEvent, onChange);
  window.addEventListener("aspire-erp-incoming-material-updated", onChange);
  window.addEventListener(outgoingChangedEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(columnsChangedEvent, onChange);
    window.removeEventListener("aspire-erp-incoming-material-updated", onChange);
    window.removeEventListener(outgoingChangedEvent, onChange);
  };
}

function getColumnsSnapshot() {
  try {
    return window.localStorage.getItem(columnsStorageKey) ?? "[]";
  } catch {
    return storageUnavailable;
  }
}

function getUsageSnapshot() {
  try {
    return JSON.stringify([
      window.localStorage.getItem(incomingStorageKey) ?? "[]",
      window.localStorage.getItem(outgoingStorageKey) ?? "[]",
    ]);
  } catch {
    return storageUnavailable;
  }
}

function getServerSnapshot() {
  return null;
}

function isWarehouseColumn(value: unknown): value is WarehouseColumn {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.id === "string"
    && typeof record.column === "string"
    && record.column.trim().length > 0
    && typeof record.rows === "number"
    && Number.isSafeInteger(record.rows)
    && record.rows > 0
    && typeof record.maxCapacity === "number"
    && Number.isSafeInteger(record.maxCapacity)
    && record.maxCapacity > 0;
}

function isStockReceipt(value: unknown): value is StockReceipt {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (record.binColumn === undefined || typeof record.binColumn === "string")
    && (record.binRow === undefined || (typeof record.binRow === "number" && Number.isSafeInteger(record.binRow)))
    && (record.binLoc === undefined || typeof record.binLoc === "string")
    && (record.qty === undefined || (typeof record.qty === "number" && Number.isSafeInteger(record.qty) && record.qty >= 0))
    && (record.serialNumbers === undefined || (Array.isArray(record.serialNumbers) && record.serialNumbers.every((serial) => typeof serial === "string")));
}

function isShipment(value: unknown): value is Shipment {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return Array.isArray(record.serialNumbers) && record.serialNumbers.every((serial) => typeof serial === "string");
}

export default function WarehouseColumnsPage() {
  const columnsSnapshot = useSyncExternalStore(subscribe, getColumnsSnapshot, getServerSnapshot);
  const usageSnapshot = useSyncExternalStore(subscribe, getUsageSnapshot, getServerSnapshot);
  const [columnName, setColumnName] = useState("");
  const [rows, setRows] = useState("");
  const [maxCapacity, setMaxCapacity] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");

  const loadedColumns = useMemo(() => {
    if (columnsSnapshot === null) return { records: [] as WarehouseColumn[], error: "" };
    if (columnsSnapshot === storageUnavailable) {
      return { records: [] as WarehouseColumn[], error: "Browser storage is unavailable. Enable storage to manage warehouse columns." };
    }
    try {
      const parsed: unknown = JSON.parse(columnsSnapshot);
      if (!Array.isArray(parsed) || !parsed.every(isWarehouseColumn)) throw new Error("Invalid warehouse columns");
      return { records: parsed, error: "" };
    } catch {
      return { records: [] as WarehouseColumn[], error: "Saved warehouse column data has an invalid format." };
    }
  }, [columnsSnapshot]);

  const usage = useMemo(() => {
    if (usageSnapshot === null) return { stock: [] as StockReceipt[], shipped: new Set<string>(), error: "" };
    if (usageSnapshot === storageUnavailable) {
      return { stock: [] as StockReceipt[], shipped: new Set<string>(), error: "Could not read warehouse stock usage from browser storage." };
    }
    try {
      const [incomingValue, outgoingValue] = JSON.parse(usageSnapshot) as [string, string];
      const incoming: unknown = JSON.parse(incomingValue);
      const outgoing: unknown = JSON.parse(outgoingValue);
      if (!Array.isArray(incoming) || !incoming.every(isStockReceipt)
        || !Array.isArray(outgoing) || !outgoing.every(isShipment)) throw new Error("Invalid stock data");
      const stock = incoming;
      const shipments = outgoing;
      return {
        stock,
        shipped: new Set(shipments.flatMap((shipment) => shipment.serialNumbers.map((serial) => serial.toLocaleLowerCase()))),
        error: "",
      };
    } catch {
      return { stock: [] as StockReceipt[], shipped: new Set<string>(), error: "Saved warehouse stock data has an invalid format." };
    }
  }, [usageSnapshot]);

  function usedInColumn(column: string) {
    return usage.stock.reduce((total, receipt) => {
      const legacyColumn = receipt.binLoc?.match(/^(.+)-\d+$/)?.[1];
      const receiptColumn = receipt.binColumn ?? legacyColumn;
      if (receiptColumn?.toLocaleLowerCase() !== column.toLocaleLowerCase()) return total;
      if (receipt.serialNumbers) {
        return total + receipt.serialNumbers.filter((serial) => !usage.shipped.has(serial.toLocaleLowerCase())).length;
      }
      return total + (receipt.qty ?? 0);
    }, 0);
  }

  function receiptsInColumn(column: string) {
    return usage.stock.filter((receipt) => {
      const legacyColumn = receipt.binLoc?.match(/^(.+)-\d+$/)?.[1];
      const receiptColumn = receipt.binColumn ?? legacyColumn;
      return receiptColumn?.toLocaleLowerCase() === column.toLocaleLowerCase();
    });
  }

  function highestAssignedRow(column: string) {
    return receiptsInColumn(column).reduce((highestRow, receipt) => {
      const legacyRow = receipt.binLoc?.match(/^.+-(\d+)$/)?.[1];
      const row = receipt.binRow ?? Number(legacyRow);
      return Number.isSafeInteger(row) ? Math.max(highestRow, row) : highestRow;
    }, 0);
  }

  function persistColumns(records: WarehouseColumn[]) {
    try {
      window.localStorage.setItem(columnsStorageKey, JSON.stringify(records));
      window.dispatchEvent(new Event(columnsChangedEvent));
      setActionError("");
      return true;
    } catch {
      setActionError("Warehouse columns could not be saved in this browser. Check available storage and try again.");
      return false;
    }
  }

  function resetForm() {
    setColumnName("");
    setRows("");
    setMaxCapacity("");
    setEditingId(null);
    setActionError("");
  }

  function editColumn(column: WarehouseColumn) {
    setColumnName(column.column);
    setRows(String(column.rows));
    setMaxCapacity(String(column.maxCapacity));
    setEditingId(column.id);
    setActionError("");
    document.getElementById("warehouse-column-name")?.focus();
  }

  function saveColumn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const column = columnName.trim();
    const rowCount = Number(rows);
    const capacity = Number(maxCapacity);
    if (!column || !Number.isSafeInteger(rowCount) || rowCount < 1 || rowCount > 1000
      || !Number.isSafeInteger(capacity) || capacity < 1 || capacity > 100000) {
      setActionError("Enter a column name, 1–1,000 rows, and a shared column capacity between 1 and 100,000.");
      return;
    }
    if (loadedColumns.error || usage.error) {
      setActionError(loadedColumns.error || usage.error);
      return;
    }
    const editingColumn = loadedColumns.records.find((record) => record.id === editingId);
    if (editingId && !editingColumn) {
      setActionError("This warehouse column no longer exists. Refresh the list and try again.");
      return;
    }
    if (loadedColumns.records.some((record) => record.id !== editingId && record.column.toLocaleLowerCase() === column.toLocaleLowerCase())) {
      setActionError("That warehouse column already exists.");
      return;
    }

    if (editingColumn) {
      const assignedReceipts = receiptsInColumn(editingColumn.column);
      if (column.toLocaleLowerCase() !== editingColumn.column.toLocaleLowerCase() && assignedReceipts.length > 0) {
        setActionError("Column name cannot be changed while receipts are assigned to it. Move the stock first.");
        return;
      }
      if (rowCount < highestAssignedRow(editingColumn.column)) {
        setActionError(`Rows cannot be reduced below row ${highestAssignedRow(editingColumn.column)} while receipts are assigned to this column.`);
        return;
      }
      const currentUsage = usedInColumn(editingColumn.column);
      if (capacity < currentUsage) {
        setActionError(`Capacity cannot be lower than the ${currentUsage} components currently in this column.`);
        return;
      }
      const updatedColumn = { ...editingColumn, column, rows: rowCount, maxCapacity: capacity };
      const nextColumns = loadedColumns.records.map((record) => record.id === editingId ? updatedColumn : record)
        .sort((left, right) => left.column.localeCompare(right.column));
      if (persistColumns(nextColumns)) resetForm();
      return;
    }

    const nextColumns = [...loadedColumns.records, {
      id: crypto.randomUUID(),
      column,
      rows: rowCount,
      maxCapacity: capacity,
    }].sort((left, right) => left.column.localeCompare(right.column));
    if (persistColumns(nextColumns)) {
      resetForm();
    }
  }

  function removeColumn(column: WarehouseColumn) {
    if (usage.error || loadedColumns.error) {
      setActionError(usage.error || loadedColumns.error);
      return;
    }
    if (receiptsInColumn(column.column).length > 0) {
      setActionError(`${column.column} cannot be removed while incoming receipts are assigned to it.`);
      return;
    }
    if (!window.confirm(`Remove warehouse column ${column.column}?`)) return;
    if (persistColumns(loadedColumns.records.filter((record) => record.id !== column.id)) && editingId === column.id) resetForm();
  }

  const error = actionError || loadedColumns.error || usage.error;

  return (
    <main className="dashboard-shell">
      <aside className="sidebar">
        <Link href="/" className="sidebar-brand" aria-label="Aspire ERP home">
          <Image src="/aspire-logo.png" alt="Aspire Infocom Technology" width={768} height={768} className="sidebar-logo" priority />
        </Link>
        <div className="workspace-switcher"><span className="workspace-avatar">A</span><span className="workspace-name"><b>Aspire Infocom</b><small>Enterprise workspace</small></span><span className="workspace-chevron" aria-hidden="true">⌄</span></div>
        <span className="sidebar-section-label">WORKSPACE</span>
        <nav className="sidebar-nav" aria-label="Main navigation">
          <details className="sidebar-nav-group" open>
            <summary className="nav-item active" data-label="Master" aria-current="page"><span className="nav-icon" aria-hidden="true">▦</span>Master<span className="nav-group-chevron" aria-hidden="true">⌄</span></summary>
            <div className="sidebar-subnav" aria-label="Master submenu">
              <Link className="nav-subitem" href="/masters/resources" data-label="Add Resource"><span aria-hidden="true">＋</span>Add Resource</Link>
              <Link className="nav-subitem" href="/masters/customers" data-label="Add Customer"><span aria-hidden="true">＋</span>Add Customer</Link>
              <Link className="nav-subitem" href="/masters/parts" data-label="Parts"><span aria-hidden="true">▤</span>Parts</Link>
              <Link className="nav-subitem" href="/masters/asset-owners" data-label="Asset Owner Name"><span aria-hidden="true">♙</span>Asset Owner Name</Link>
              <Link className="nav-subitem" href="/masters/hardware-categories" data-label="Hardware Category"><span aria-hidden="true">▦</span>Hardware Category</Link>
              <Link className="nav-subitem" href="/masters/item-names" data-label="Item Name"><span aria-hidden="true">▧</span>Item Name</Link>
              <Link className="nav-subitem" href="/masters/inventory-categories" data-label="Inventory Category"><span aria-hidden="true">▦</span>Inventory Category</Link>
              <Link className="nav-subitem active" href="/masters/warehouse-columns" data-label="Warehouse Columns" aria-current="page"><span aria-hidden="true">▤</span>Warehouse Columns</Link>
              <Link className="nav-subitem" href="/masters/warehouse-locations" data-label="Warehouse Location"><span aria-hidden="true">⌖</span>Warehouse Location</Link>
              <Link className="nav-subitem" href="/masters/incoming-part-statuses" data-label="Incoming Part Status"><span aria-hidden="true">✓</span>Incoming Part Status</Link>
            </div>
          </details>
          <Link className="nav-item" href="/incoming-material" data-label="Inword"><span className="nav-icon" aria-hidden="true">▤</span>Inword</Link>
          <Link className="nav-item" href="/outgoing-customer-hardware" data-label="Outword"><span className="nav-icon" aria-hidden="true">▧</span>Outword</Link>
          <Link className="nav-item" href="/dashboard#overview" data-label="MIS"><span className="nav-icon" aria-hidden="true">▥</span>MIS</Link>
        </nav>
      </aside>
      <section className="dashboard-main">
        <header className="topbar"><div className="breadcrumb"><span>Workspace</span><span>/</span><span>Master</span><span>/</span><b>Warehouse Columns</b></div><div className="topbar-actions"><span className="topbar-avatar">AK</span></div></header>
        <div className="dashboard-content resources-content">
          <div className="resources-heading"><div><span className="eyebrow">MASTER DATA</span><h1>Warehouse Columns</h1><p>Configure warehouse columns, row counts, and a shared maximum component capacity for each column.</p></div></div>
          {error && <div className="storage-notice" role="alert">{error}</div>}
          <section className="panel resources-panel" aria-label="Warehouse columns">
            <div className="resources-panel-heading"><div><h2>Warehouse columns</h2><p>Each column has numbered rows and one shared capacity across all its rows.</p></div><span className="resources-count">{loadedColumns.records.length} columns</span></div>
            <form className="resource-add-form warehouse-column-form" onSubmit={saveColumn}>
              <label className="form-field" htmlFor="warehouse-column-name"><span>Column name <b>*</b></span><input id="warehouse-column-name" value={columnName} onChange={(event) => setColumnName(event.target.value)} placeholder="For example, A" maxLength={20} required disabled={Boolean(loadedColumns.error)} /></label>
              <label className="form-field"><span>Rows in column <b>*</b></span><input type="number" min="1" max="1000" step="1" value={rows} onChange={(event) => setRows(event.target.value)} placeholder="For example, 10" required disabled={Boolean(loadedColumns.error)} /></label>
              <label className="form-field"><span>Max capacity in column <b>*</b></span><input type="number" min="1" max="100000" step="1" value={maxCapacity} onChange={(event) => setMaxCapacity(event.target.value)} placeholder="Components across all rows" required disabled={Boolean(loadedColumns.error)} /></label>
              <div className="warehouse-column-form-actions">
                <button className="account-action income-action" type="submit" disabled={Boolean(loadedColumns.error || usage.error)}><span>{editingId ? "✓" : "＋"}</span>{editingId ? "Save changes" : "Add column"}</button>
                {editingId && <button className="cancel-entry" type="button" onClick={resetForm}>Cancel</button>}
              </div>
            </form>
            <div className="orders-table-wrap">
              <table className="orders-table warehouse-column-table">
                <thead><tr><th>COLUMN</th><th>ROWS</th><th>MAX CAPACITY</th><th>COMPONENTS IN USE</th><th>ACTION</th></tr></thead>
                <tbody>{loadedColumns.records.map((column) => (
                  <tr key={column.id}>
                    <td className="part-number">{column.column}</td>
                    <td>{column.rows}</td>
                    <td>{column.maxCapacity}</td>
                    <td>{usedInColumn(column.column)}</td>
                    <td><div className="warehouse-column-actions">
                      <button className="warehouse-edit-button" type="button" onClick={() => editColumn(column)} aria-label={`Edit warehouse column ${column.column}`}>Edit</button>
                      <button className="resource-remove-button" type="button" onClick={() => removeColumn(column)} disabled={receiptsInColumn(column.column).length > 0} aria-label={`Delete warehouse column ${column.column}`}>Delete</button>
                    </div></td>
                  </tr>
                ))}</tbody>
              </table>
              {loadedColumns.records.length === 0 && <div className="transactions-empty"><strong>No warehouse columns defined</strong><p>Add columns such as A, B, or C before assigning incoming material to bin locations.</p></div>}
            </div>
            <div className="transactions-footer"><span>Warehouse layout is saved in this browser</span><span>Columns assigned to incoming receipts cannot be deleted or renamed</span></div>
          </section>
          <footer className="dashboard-footer"><span>© 2026 Aspire Infocom Technology</span><span>All systems operational <i /></span></footer>
        </div>
      </section>
    </main>
  );
}

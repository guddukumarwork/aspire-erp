"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import { createErpObjectId, getErpValue, setErpValue } from "@/lib/utils/erp-storage";
import { useErpPermission } from "@/components/layout/erp-data-provider";
import {
  isConfiguredWarehouseColumn as isWarehouseColumn,
  isStockReceiptPlacement as isStockReceipt,
  isWarehouseShipment as isShipment,
  type StockReceiptPlacement as StockReceipt,
} from "@/features/masters/models/warehouse";
import type { WarehouseColumn } from "@/features/incoming-material/models/incoming-material";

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
    return getErpValue(columnsStorageKey) ?? "[]";
  } catch {
    return storageUnavailable;
  }
}

function getUsageSnapshot() {
  try {
    return JSON.stringify([
      getErpValue(incomingStorageKey) ?? "[]",
      getErpValue(outgoingStorageKey) ?? "[]",
    ]);
  } catch {
    return storageUnavailable;
  }
}

function getServerSnapshot() {
  return null;
}

export default function WarehouseColumnsPage() {
  const canAdd = useErpPermission("warehouse-columns", "add");
  const canEdit = useErpPermission("warehouse-columns", "edit");
  const canDelete = useErpPermission("warehouse-columns", "delete");
  const columnsSnapshot = useSyncExternalStore(subscribe, getColumnsSnapshot, getServerSnapshot);
  const usageSnapshot = useSyncExternalStore(subscribe, getUsageSnapshot, getServerSnapshot);
  const [columnName, setColumnName] = useState("");
  const [rows, setRows] = useState("");
  const [maxCapacity, setMaxCapacity] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState("");
  const [editorOpen, setEditorOpen] = useState(false);

  const loadedColumns = useMemo(() => {
    if (columnsSnapshot === null) return { records: [] as WarehouseColumn[], error: "" };
    if (columnsSnapshot === storageUnavailable) {
      return { records: [] as WarehouseColumn[], error: "Location data is unavailable. Refresh the page and try again." };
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

  async function persistColumns(records: WarehouseColumn[]) {
    try {
      await setErpValue(columnsStorageKey, JSON.stringify(records));
      window.dispatchEvent(new Event(columnsChangedEvent));
      setActionError("");
      return true;
    } catch {
      setActionError("Warehouse columns could not be saved to this location. Check your connection and try again.");
      return false;
    }
  }

  const resetForm = useCallback(() => {
    setColumnName("");
    setRows("");
    setMaxCapacity("");
    setEditingId(null);
    setActionError("");
    setEditorOpen(false);
  }, []);

  useEffect(() => {
    if (!editorOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") resetForm();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [editorOpen, resetForm]);

  function editColumn(column: WarehouseColumn) {
    setColumnName(column.column);
    setRows(String(column.rows));
    setMaxCapacity(String(column.maxCapacity));
    setEditingId(column.id);
    setActionError("");
    setEditorOpen(true);
  }

  async function saveColumn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editingId ? !canEdit : !canAdd) return;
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
      if (await persistColumns(nextColumns)) resetForm();
      return;
    }

    const nextColumns = [...loadedColumns.records, {
      id: createErpObjectId(),
      column,
      rows: rowCount,
      maxCapacity: capacity,
    }].sort((left, right) => left.column.localeCompare(right.column));
    if (await persistColumns(nextColumns)) {
      resetForm();
    }
  }

  async function removeColumn(column: WarehouseColumn) {
    if (!canDelete) return;
    if (usage.error || loadedColumns.error) {
      setActionError(usage.error || loadedColumns.error);
      return;
    }
    if (receiptsInColumn(column.column).length > 0) {
      setActionError(`${column.column} cannot be removed while incoming receipts are assigned to it.`);
      return;
    }
    if (!window.confirm(`Remove warehouse column ${column.column}?`)) return;
    if (await persistColumns(loadedColumns.records.filter((record) => record.id !== column.id)) && editingId === column.id) resetForm();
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
              <Link className="nav-subitem" href="/masters/part-numbers" data-label="Part No."><span aria-hidden="true">#</span>Part No.</Link>
              <Link className="nav-subitem" href="/masters/order-part-numbers" data-label="Order Part No."><span aria-hidden="true">≡</span>Order Part No.</Link>
              <Link className="nav-subitem" href="/masters/asset-owners" data-label="Asset Owner Name"><span aria-hidden="true">♙</span>Asset Owner Name</Link>
              <Link className="nav-subitem" href="/masters/hardware-categories" data-label="Hardware Category"><span aria-hidden="true">▦</span>Hardware Category</Link>
              <Link className="nav-subitem" href="/masters/item-names" data-label="Item Name"><span aria-hidden="true">▧</span>Item Name</Link>
              <Link className="nav-subitem" href="/masters/inventory-categories" data-label="Inventory Category"><span aria-hidden="true">▦</span>Inventory Category</Link>
              <Link className="nav-subitem active" href="/masters/warehouse-columns" data-label="Warehouse Columns" aria-current="page"><span aria-hidden="true">▤</span>Warehouse Columns</Link>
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
        <div className="dashboard-content resources-content master-options-content">
          {error && !editorOpen && <div className="storage-notice" role="alert">{error}</div>}
          <section className="master-options-section master-directory-table warehouse-columns-directory" aria-label="Warehouse columns">
            <div className="master-options-list-heading">
              <h2>
                <span className="master-directory-title">
                  <span className="master-directory-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M4.5 20V5h15v15M8 9h2m4 0h2M8 13h2m4 0h2M8 17h2m4 0h2" /></svg></span>
                  <span>Warehouse columns</span>
                </span>
              </h2>
              <div>
                <span className="master-directory-count">{loadedColumns.records.length} columns</span>
                {canAdd && <button className="account-action income-action master-directory-add" type="button" onClick={() => { resetForm(); setEditorOpen(true); }} disabled={editorOpen || Boolean(loadedColumns.error)}>
                  <span>＋</span>Add column
                </button>}
              </div>
            </div>
            {editorOpen && (
              <div className="entry-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) resetForm(); }}>
                <section className="entry-modal warehouse-column-entry-modal" role="dialog" aria-modal="true" aria-labelledby="warehouse-column-dialog-title">
                  <div className="entry-modal-heading">
                    <div>
                      <span className="eyebrow">WAREHOUSE SETUP</span>
                      <h2 id="warehouse-column-dialog-title">{editingId ? "Edit warehouse column" : "Add warehouse column"}</h2>
                      <p>Configure storage rows, capacity, and current stock usage.</p>
                    </div>
                    <button type="button" className="modal-close" onClick={resetForm} aria-label="Close dialog">×</button>
                  </div>
                  {error && <div className="storage-notice master-option-dialog-error" role="alert">{error}</div>}
                  <form className="master-options-add-form warehouse-column-form warehouse-column-dialog-form" onSubmit={saveColumn}>
                    <label className="form-field" htmlFor="warehouse-column-name"><span>Column name <b>*</b></span><input id="warehouse-column-name" value={columnName} onChange={(event) => setColumnName(event.target.value)} placeholder="For example, A" maxLength={20} required autoFocus disabled={Boolean(loadedColumns.error)} /></label>
                    <label className="form-field"><span>Rows in column <b>*</b></span><input type="number" min="1" max="1000" step="1" value={rows} onChange={(event) => setRows(event.target.value)} placeholder="For example, 10" required disabled={Boolean(loadedColumns.error)} /></label>
                    <label className="form-field"><span>Max capacity in column <b>*</b></span><input type="number" min="1" max="100000" step="1" value={maxCapacity} onChange={(event) => setMaxCapacity(event.target.value)} placeholder="Components across all rows" required disabled={Boolean(loadedColumns.error)} /></label>
                    <div className="warehouse-column-form-actions">
                      <button className="cancel-entry" type="button" onClick={resetForm}>Cancel</button>
                      <button className="account-action income-action" type="submit" disabled={Boolean(loadedColumns.error || usage.error)}>{editingId ? "Save changes" : "Save column"}</button>
                    </div>
                  </form>
                </section>
              </div>
            )}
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
                      {canEdit && <button className="warehouse-edit-button" type="button" onClick={() => editColumn(column)} aria-label={`Edit warehouse column ${column.column}`}>Edit</button>}
                      {canDelete && <button className="resource-remove-button" type="button" onClick={() => removeColumn(column)} disabled={receiptsInColumn(column.column).length > 0} aria-label={`Delete warehouse column ${column.column}`}>Delete</button>}
                    </div></td>
                  </tr>
                ))}</tbody>
              </table>
              {loadedColumns.records.length === 0 && <div className="transactions-empty"><strong>No warehouse columns defined</strong><p>Add columns such as A, B, or C before assigning incoming material to bin locations.</p></div>}
            </div>
            <div className="transactions-footer"><span>Warehouse layout is saved to this location</span><span>Columns assigned to incoming receipts cannot be deleted or renamed</span></div>
          </section>
          <footer className="dashboard-footer"><span>© 2026 Aspire Infocom Technology</span><span>All systems operational <i /></span></footer>
        </div>
      </section>
    </main>
  );
}

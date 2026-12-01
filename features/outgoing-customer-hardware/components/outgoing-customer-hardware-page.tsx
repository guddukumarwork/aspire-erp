
"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useErpPermission, useErpUser } from "@/components/layout/erp-data-provider";
import type { CompanyLocation } from "@/constants/company-location";
import { isIncomingMaterial, type IncomingMaterial } from "@/features/incoming-material/models/incoming-material";
import type { OutgoingMaterial, OutgoingMaterialItem } from "@/features/outgoing-customer-hardware/models/outgoing-material";
import { createErpObjectId, getErpValue, setErpValue } from "@/lib/utils/erp-storage";
import { OUTGOING_STORAGE_KEY, OUTGOING_UPDATED_EVENT } from "@/features/incoming-material/services/material-api";
import DeliveryChallanDocument, {
  createDeliveryChallanLines,
  type DeliveryChallanLine,
} from "./delivery-challan-document";


type Pagination = {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

type ApiResponse = {
  items?: unknown;
  pagination?: Pagination;
  error?: string;
};

type TicketNumberMode = "single" | "multiple";

type IssueFields = {
  ticketNo: string;
  projectName: string;
  address: string;
  contactName: string;
  gstNumber: string;
  contactNumber: string;
  courierName: string;
  awbNumber: string;
  numberOfBoxes: string;
  weightKg: string;
  remarks: string;
};

type GeneratedDeliveryChallan = {
  record: OutgoingMaterial;
  preparedBy: string;
  lines: DeliveryChallanLine[];
};

function today() {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function getNextMonthlyDcNumber(records: unknown[], date: string) {
  const [year, month] = date.split("-");
  if (!/^\d{4}$/.test(year ?? "") || !/^\d{2}$/.test(month ?? "")) {
    throw new Error("The current date could not be used to generate a DC number.");
  }

  let latestSerial = 0;
  for (const record of records) {
    if (!isRecord(record) || typeof record.dcNo !== "string") continue;
    const match = /^ASP\/(\d{4})\/(\d{2})\/(\d+)$/.exec(record.dcNo);
    if (!match || match[1] !== year || match[2] !== month) continue;

    const serial = Number(match[3]);
    if (!Number.isSafeInteger(serial) || serial < 1) {
      throw new Error("An existing DC number has an invalid monthly sequence.");
    }
    latestSerial = Math.max(latestSerial, serial);
  }

  if (latestSerial >= Number.MAX_SAFE_INTEGER) {
    throw new Error("The DC number sequence has reached its supported limit.");
  }

  return `ASP/${year}/${month}/${String(latestSerial + 1).padStart(3, "0")}`;
}

function initialIssueFields(): IssueFields {
  return {
    ticketNo: "",
    projectName: "",
    address: "",
    contactName: "",
    contactNumber: "",
    gstNumber: "",
    courierName: "",
    awbNumber: "",
    numberOfBoxes: "",
    weightKg: "",
    remarks: "",
  };
}

function getSerialNumber(item: IncomingMaterial) {
  return item.serialNumbers?.[0] ?? "";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function createOutgoingItems(
  selectedItems: IncomingMaterial[],
  getTicketNumber: (item: IncomingMaterial) => string,
): OutgoingMaterialItem[] {
  const groupedItems = new Map<string, OutgoingMaterialItem>();
  const usedSerials = new Set<string>();

  for (const incoming of selectedItems) {
    const serialNumber = getSerialNumber(incoming);
    if (!serialNumber || usedSerials.has(serialNumber.toLocaleLowerCase())) {
      throw new Error("Every selected incoming item must have a unique serial number.");
    }
    if (!Number.isFinite(incoming.unitRate) || incoming.unitRate < 0) {
      throw new Error(`The unit rate for serial ${serialNumber} is invalid.`);
    }

    usedSerials.add(serialNumber.toLocaleLowerCase());
    const ticketNo = getTicketNumber(incoming);
    const key = `${incoming.id}:${incoming.partId}:${ticketNo.toLocaleLowerCase()}`;
    const existing = groupedItems.get(key);
    if (existing) {
      existing.quantity += 1;
      existing.serialNumbers.push(serialNumber);
      existing.amount = Number((existing.quantity * existing.rate).toFixed(2));
      continue;
    }

    groupedItems.set(key, {
      partId: incoming.partId,
      partNo: incoming.partNo,
      orderingPartNo: incoming.orderingPartNo,
      itemName: incoming.itemName,
      itemDescription: incoming.itemDescription,
      inventoryCategory: incoming.inventoryCategory,
      hardwareCategory: incoming.hardwareCategory,
      inwardId: incoming.id,
      inwardTicketNo: incoming.inwTicketNo,
      ticketNo,
      quantity: 1,
      serialNumbers: [serialNumber],
      rate: incoming.unitRate,
      amount: Number(incoming.unitRate.toFixed(2)),
      remarks: incoming.remarks ?? "",
    });
  }

  return [...groupedItems.values()];
}

export default function OutgoingCustomerHardwarePage({ initialLocation }: { initialLocation: CompanyLocation }) {
  const canAdd = useErpPermission("outgoing-customer-hardware", "add");
  const user = useErpUser();
  const [items, setItems] = useState<IncomingMaterial[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    limit: 25,
    totalItems: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false,
  });

  const [search, setSearch] = useState("");
  const [partNo, setPartNo] = useState("");
  const [page, setPage] = useState(1);

  const [isLoading, setIsLoading] = useState(true);
  const [isSavingIssue, setIsSavingIssue] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const loadInventory = useCallback(async () => {
    setIsLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "25",
      });

      if (search.trim()) {
        params.set("search", search.trim());
      }

      if (partNo.trim()) {
        params.set("partNo", partNo.trim());
      }

      const response = await fetch(
        `/api/outgoing-material/available?${params.toString()}`,
        {
          method: "GET",
          cache: "no-store",
        },
      );

      const result = await response.json() as ApiResponse;

      if (!response.ok) {
        throw new Error(result.error || "Unable to load available inventory.");
      }

      if (!Array.isArray(result.items) || !result.items.every(isIncomingMaterial)) {
        throw new Error("The available inventory response has an invalid format.");
      }

      setItems(result.items);

      setPagination(
        result.pagination ?? {
          page: 1,
          limit: 50,
          totalItems: 0,
          totalPages: 0,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      );
    } catch (err) {
      setItems([]);
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while loading inventory.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [page, search, partNo, refreshKey]);

  useEffect(() => {
    void loadInventory();
  }, [loadInventory]);

  function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setRefreshKey((current) => current + 1);
  }

  function handleClearFilters() {
    setSearch("");
    setPartNo("");
    setPage(1);
    setRefreshKey((current) => current + 1);
  }

  function refreshInventory() {
    setRefreshKey((current) => current + 1);
  }


  const [selectedItems, setSelectedItems] = useState<IncomingMaterial[]>([]);
  const [showIssueForm, setShowIssueForm] = useState(false);
  const [generatedChallan, setGeneratedChallan] = useState<GeneratedDeliveryChallan | null>(null);
  const [ticketNumberMode, setTicketNumberMode] = useState<TicketNumberMode>("single");
  const [ticketNumbersBySerial, setTicketNumbersBySerial] = useState<Record<string, string>>({});

  const [issueFields, setIssueFields] = useState<IssueFields>(initialIssueFields);

function updateIssueField(
  field: keyof typeof issueFields,
  value: string
) {
  setError("");
  setNotice("");
  setIssueFields((current) => ({
    ...current,
    [field]: value,
  }));
}

function updateItemTicketNumber(serialNumber: string, value: string) {
  setError("");
  setNotice("");
  setTicketNumbersBySerial((current) => ({
    ...current,
    [serialNumber]: value,
  }));
}

function getTicketNumberForItem(item: IncomingMaterial) {
  return ticketNumberMode === "single"
    ? issueFields.ticketNo.trim()
    : (ticketNumbersBySerial[getSerialNumber(item)] ?? "").trim();
}

  // Sort serial numbers in natural numeric order
const sortedItems = useMemo(() => {
  return [...items].sort((a, b) =>
    getSerialNumber(a).localeCompare(getSerialNumber(b), undefined, {
      numeric: true,
      sensitivity: "base",
    })
  );
}, [items]);

// Check whether an item is selected
function isItemSelected(serialNumber: string) {
  return selectedItems.some(
    (item) => getSerialNumber(item) === serialNumber
  );
}

// Select or unselect individual item
function handleSelectItem(item: IncomingMaterial) {
  setSelectedItems((current) => {
    const exists = current.some(
      (selected) => getSerialNumber(selected) === getSerialNumber(item)
    );

    if (exists) {
      return current.filter(
        (selected) => getSerialNumber(selected) !== getSerialNumber(item)
      );
    }

    return [...current, item];
  });
}

// Select all items on the current page
function handleSelectAll(checked: boolean) {
  if (checked) {
    setSelectedItems((current) => {
      const merged = new Map(
        current.map((item) => [getSerialNumber(item), item])
      );

      sortedItems.forEach((item) => {
        merged.set(getSerialNumber(item), item);
      });

      return Array.from(merged.values());
    });
  } else {
    const currentPageSerials = new Set(
      sortedItems.map(getSerialNumber)
    );

    setSelectedItems((current) =>
      current.filter(
        (item) => !currentPageSerials.has(getSerialNumber(item))
      )
    );
  }
}

function handleAddToIssue() {
  if (!canAdd) return;
  if (selectedItems.length === 0) {
    setError("Please select at least one serial number.");
    return;
  }

  setError("");
  setNotice("");
  setShowIssueForm(true);
}

async function saveIssueMaterial(event: React.FormEvent<HTMLFormElement>) {
  event.preventDefault();
  if (!canAdd || isSavingIssue) return;
  setError("");
  setNotice("");

  const assetOwners = selectedItems.map((item) => item.assetOwnerName.trim());
  const boxesText = issueFields.numberOfBoxes.trim();
  const weightText = issueFields.weightKg.trim();
  const numberOfBoxes = boxesText ? Number(boxesText) : undefined;
  const weightKg = weightText ? Number(weightText) : undefined;

  if (selectedItems.length === 0) {
    setError("Please select at least one inventory item.");
    return;
  }
  if (assetOwners.some((owner) => !owner) || new Set(assetOwners).size !== 1) {
    setError("Selected items must belong to the same Asset Owner.");
    return;
  }
  if (ticketNumberMode === "single" && !issueFields.ticketNo.trim()) {
    setError("Enter a ticket number for this DC.");
    return;
  }
  if (!issueFields.projectName.trim() || !issueFields.address.trim()
    || !issueFields.contactName.trim() || !issueFields.contactNumber.trim()
    || !issueFields.gstNumber.trim() || !user?.email) {
    setError("Complete the customer, issue, and delivery details before saving.");
    return;
  }
  if (ticketNumberMode === "multiple"
    && selectedItems.some((item) => !getTicketNumberForItem(item))) {
    setError("Enter a ticket number for every selected item.");
    return;
  }
  if (boxesText && (!Number.isSafeInteger(numberOfBoxes) || (numberOfBoxes ?? 0) < 1)) {
    setError("Number of Boxes must be a positive whole number.");
    return;
  }
  if (weightText && (!Number.isFinite(weightKg) || (weightKg ?? 0) <= 0)) {
    setError("Weight must be greater than zero.");
    return;
  }

  setIsSavingIssue(true);
  try {
    const outgoingItems = createOutgoingItems(selectedItems, getTicketNumberForItem);
    const totalQuantity = outgoingItems.reduce((total, item) => total + item.quantity, 0);
    const totalAmount = Number(outgoingItems.reduce((total, item) => total + item.amount, 0).toFixed(2));
    const storedOutgoing = getErpValue(OUTGOING_STORAGE_KEY);
    const existingRecords: unknown = JSON.parse(storedOutgoing ?? "[]");
    if (!Array.isArray(existingRecords) || !existingRecords.every(isRecord)) {
      throw new Error("Saved outgoing material data has an invalid format. Reload before saving.");
    }

    const dcDate = today();
    const dcNo = getNextMonthlyDcNumber(existingRecords, dcDate);
    const outgoingTicketNumbers = new Map<string, string>();
    for (const item of selectedItems) {
      const ticketNo = getTicketNumberForItem(item);
      const normalizedTicketNo = ticketNo.toLocaleLowerCase();
      if (!outgoingTicketNumbers.has(normalizedTicketNo)) {
        outgoingTicketNumbers.set(normalizedTicketNo, ticketNo);
      }
    }
    const timestamp = new Date().toISOString();
    const outgoingRecord: OutgoingMaterial = {
      id: createErpObjectId(),
      outgoingTicketNo: [...outgoingTicketNumbers.values()].join(", "),
      project: issueFields.projectName.trim(),
      issueDate: dcDate,
      issuedTo: issueFields.contactName.trim(),
      contactNumber: issueFields.contactNumber.trim(),
      gstNumber: issueFields.gstNumber.trim(),
      dcNo,
      dcDate,
      courier: issueFields.courierName.trim(),
      awb: issueFields.awbNumber.trim(),
      totalItems: outgoingItems.length,
      totalQuantity,
      totalAmount,
      remarks: issueFields.remarks.trim(),
      items: outgoingItems,
      createdBy: user.email,
      locationId: initialLocation,
      createdAt: timestamp,
      updatedAt: timestamp,
      address: issueFields.address.trim(),
      ...(numberOfBoxes !== undefined ? { numberOfBoxes } : {}),
      ...(weightKg !== undefined ? { weightKg } : {}),
    };
    const repairStatuses = new Map(
      selectedItems.map((item) => [`${item.id}:${item.partId}`, item.inwPartStatus]),
    );
    const challan: GeneratedDeliveryChallan = {
      record: outgoingRecord,
      preparedBy: user.name,
      lines: createDeliveryChallanLines(
        outgoingItems,
        (item) => repairStatuses.get(`${item.inwardId}:${item.partId}`),
      ),
    };

    await setErpValue(OUTGOING_STORAGE_KEY, JSON.stringify([outgoingRecord, ...existingRecords]));
    window.dispatchEvent(new Event(OUTGOING_UPDATED_EVENT));
    setGeneratedChallan(challan);
    setSelectedItems([]);
    setTicketNumberMode("single");
    setTicketNumbersBySerial({});
    setIssueFields(initialIssueFields());
    setShowIssueForm(false);
    setPage(1);
    setRefreshKey((current) => current + 1);
    setNotice("Issue material was saved successfully.");
  } catch (caught) {
    setError(caught instanceof Error ? caught.message : "Issue material could not be saved.");
  } finally {
    setIsSavingIssue(false);
  }
}

  return (
    <main className="dashboard-shell">
      <aside className="sidebar">
        <Link href="/" className="sidebar-brand" aria-label="Aspire ERP home">
          <Image
            src="/aspire-logo.png"
            alt="Aspire Infocom Technology"
            width={768}
            height={768}
            className="sidebar-logo"
            priority
          />
        </Link>

        <div className="workspace-switcher">
          <span className="workspace-avatar">A</span>
          <span className="workspace-name">
            <b>Aspire Infocom</b>
            <small>Enterprise workspace</small>
          </span>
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
              <Link className="nav-subitem" href="/masters/resources">
                <span>＋</span>Add Resource
              </Link>
              <Link className="nav-subitem" href="/masters/customers">
                <span>＋</span>Add Customer
              </Link>
              <Link className="nav-subitem" href="/masters/parts">
                <span>▤</span>Parts
              </Link>
              <Link className="nav-subitem" href="/masters/part-numbers">
                <span>#</span>Part No.
              </Link>
              <Link className="nav-subitem" href="/masters/order-part-numbers">
                <span>≡</span>Order Part No.
              </Link>
              <Link className="nav-subitem" href="/masters/asset-owners">
                <span>♙</span>Asset Owner Name
              </Link>
              <Link className="nav-subitem" href="/masters/hardware-categories">
                <span>▦</span>Hardware Category
              </Link>
              <Link className="nav-subitem" href="/masters/item-names">
                <span>▧</span>Item Name
              </Link>
              <Link className="nav-subitem" href="/masters/inventory-categories">
                <span>▦</span>Inventory Category
              </Link>
              <Link className="nav-subitem" href="/masters/warehouse-columns">
                <span>▤</span>Warehouse Columns
              </Link>
              <Link className="nav-subitem" href="/masters/incoming-part-statuses">
                <span>✓</span>Incoming Part Status
              </Link>
            </div>
          </details>

          <details className="sidebar-nav-group">
            <summary className="nav-item" data-label="Inword">
              <span className="nav-icon" aria-hidden="true">▤</span>
              Inword
              <span className="nav-group-chevron" aria-hidden="true">⌄</span>
            </summary>

            <div className="sidebar-subnav" aria-label="Inword submenu">
              <Link className="nav-subitem" href="/incoming-material">
                <span>▣</span>Incoming Material
              </Link>
            </div>
          </details>

          <details className="sidebar-nav-group" open>
            <summary className="nav-item active" data-label="Outword" aria-current="page">
              <span className="nav-icon" aria-hidden="true">▧</span>
              Outword
              <span className="nav-group-chevron" aria-hidden="true">⌄</span>
            </summary>

            <div className="sidebar-subnav" aria-label="Outword submenu">
              <Link
                className="nav-subitem active"
                href="/outgoing-customer-hardware"
                aria-current="page"
              >
                <span>↗</span>Outgoing customer hardware
              </Link>
              <Link
                className="nav-subitem"
                href="/outgoing-customer-hardware/download-dc"
              >
                <span>⇩</span>Download DC
              </Link>
            </div>
          </details>

          <details className="sidebar-nav-group">
            <summary className="nav-item" data-label="MIS"><span className="nav-icon" aria-hidden="true">▥</span>MIS<span className="nav-group-chevron" aria-hidden="true">⌄</span></summary>
            <div className="sidebar-subnav" aria-label="MIS submenu">
              <Link className="nav-subitem" href="/reports">Report</Link>
            </div>
          </details>
        </nav>
      </aside>

      <section className="dashboard-main">
      <header className="topbar">
        <div className="breadcrumb">
          <span>Workspace</span>
          <span>/</span>
          <span>Outword</span>
          <span>/</span>
          <b>{showIssueForm ? "Issue Material" : "Outgoing Hardware Material"}</b>
        </div>

        <div className="topbar-actions">
          <span className="topbar-avatar">AK</span>
        </div>
      </header>

  <div className="dashboard-content incoming-material-content incoming-material-workspace outgoing-material-workspace">

    <div className="incoming-page-titlebar">
      <h1>{showIssueForm ? "Issue Material" : "Outgoing Hardware Material"}</h1>

      {!showIssueForm && (
        <span className="incoming-saved-count" aria-live="polite">
          {isLoading
            ? "Loading available inventory..."
            : `Showing ${items.length} of ${pagination.totalItems} available item(s)`}
        </span>
      )}
    </div>

    {(error || notice) && (
      <div
        className={`incoming-side-alert ${error ? "is-error" : "is-success"}`}
        role={error ? "alert" : "status"}
      >
        {error || notice}
      </div>
    )}

    {/* ================= INVENTORY SCREEN ================= */}

    {!showIssueForm && (
      <section className="incoming-common-panel" aria-label="Available inventory">

        <div className="incoming-common-grid outgoing-filter-grid">
          <form
            onSubmit={handleSearch}
            className="outgoing-search-form"
            style={{ display: "contents" }}
          >
            <label>
              <span>Search Inventory</span>
              <input
                type="search"
                placeholder="Search Part No., Serial No., Item Name..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>

            <label>
              <span>Filter by Part No.</span>
              <input
                type="text"
                placeholder="Enter Part No."
                value={partNo}
                onChange={(event) => setPartNo(event.target.value)}
              />
            </label>

            <div className="incoming-workflow-toolbar">
              <button type="submit" className="account-action income-action" disabled={isLoading}>
                Search
              </button>

              <button type="button" className="account-action income-action" onClick={handleClearFilters}>
                Clear
              </button>

              <button type="button" className="account-action income-action" onClick={refreshInventory} disabled={isLoading}>
                Refresh
              </button>
            </div>
          </form>
        </div>

        <div className="incoming-preview-scroll">
          <table className="incoming-preview-table">
            <thead>
              <tr>
                <th>
                  <input
                    type="checkbox"
                    checked={sortedItems.length > 0 && sortedItems.every((item) => isItemSelected(getSerialNumber(item)))}
                    onChange={(event) => handleSelectAll(event.target.checked)}
                  />
                </th>
                <th>INDEX</th>
                <th>SERIAL NUMBER</th>
                <th>RECV DATE</th>
                <th>RECV FROM</th>
                <th>INWARD TICKET NO.</th>
                <th>PROJECT NAME</th>
                <th>ITEM NAME</th>
                <th>ORDERING PART NO.</th>
                <th>PART NO.</th>
                <th>DESCRIPTION</th>
                <th>PRICE</th>
                <th>BIN LOC</th>
                <th>REMARK</th>
              </tr>
            </thead>

            <tbody>
              {isLoading ? (
                <tr><td colSpan={14} style={{ textAlign: "center", padding: "30px" }}>Loading inventory...</td></tr>
              ) : error ? (
                <tr><td colSpan={14} style={{ textAlign: "center", padding: "30px" }}>Unable to load inventory.</td></tr>
              ) : sortedItems.length === 0 ? (
                <tr><td colSpan={14} style={{ textAlign: "center", padding: "30px" }}>No available inventory found.</td></tr>
              ) : (
                sortedItems.map((item, index) => (
                  <tr key={`${getSerialNumber(item)}-${index}`}>
                    <td>
                      <input
                        type="checkbox"
                        checked={isItemSelected(getSerialNumber(item))}
                        onChange={() => handleSelectItem(item)}
                      />
                    </td>
                    <td>{(page - 1) * pagination.limit + index + 1}</td>
                    <td><strong>{getSerialNumber(item) || "—"}</strong></td>
                    <td>{item.recvDate || "—"}</td>
                    <td>{item.recvFrom || "—"}</td>
                    <td>{item.inwTicketNo || "—"}</td>
                    <td>{item.project || "—"}</td>
                    <td>{item.itemName || "—"}</td>
                    <td>{item.orderingPartNo || "—"}</td>
                    <td>{item.partNo || "—"}</td>
                    <td>{item.itemDescription || "—"}</td>
                    <td>{item.unitRate ?? "—"}</td>
                    <td>{item.binLoc || "—"}</td>
                    <td>{item.remarks || "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="incoming-workflow-toolbar outgoing-pagination">
          <span className="outgoing-pagination-status">
            Page {pagination.page} of {Math.max(pagination.totalPages, 1)}
            <span className="outgoing-selected-count">{selectedItems.length} selected item(s)</span>
          </span>

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="account-action income-action"
              disabled={!pagination.hasPreviousPage || isLoading}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              Previous
            </button>

            <button
              type="button"
              className="account-action income-action"
              disabled={!pagination.hasNextPage || isLoading}
              onClick={() => setPage((current) => current + 1)}
            >
              Next
            </button>

            <button
              type="button"
              className="account-action income-action"
              disabled={!canAdd || selectedItems.length === 0}
              onClick={handleAddToIssue}
            >
              Add to Issue Material →
            </button>
          </div>
        </div>
      </section>
    )}

    {/* ================= ISSUE MATERIAL FORM ================= */}

    {showIssueForm && (
  <form
    className="incoming-batch-form"
    onSubmit={saveIssueMaterial}
  >
    <section
      className="incoming-common-panel"
      aria-label="Outgoing material details"
    >
      <div className="incoming-common-grid">

  

         <fieldset className="incoming-mode-panel ">
          <legend>Ticket Type</legend>
          <label>
            <input
              type="radio"
              name="outgoing-ticket-number-mode"
              checked={ticketNumberMode === "single"}
              onChange={() => setTicketNumberMode("single")}
            />
            One ticket for this DC
          </label>
          <label>
            <input
              type="radio"
              name="outgoing-ticket-number-mode"
              checked={ticketNumberMode === "multiple"}
              onChange={() => setTicketNumberMode("multiple")}
            />
            Ticket per item
          </label>
        </fieldset>
        {ticketNumberMode === "single" && (
          <label>
            <span>Ticket No. *</span>
            <input
              value={issueFields.ticketNo}
              onChange={(event) => updateIssueField("ticketNo", event.target.value)}
              placeholder="Enter ticket number"
              maxLength={80}
              required
            />
          </label>
        )}
        <label>
          <span>Project Name *</span>
          <input
            value={issueFields.projectName}
            onChange={(event) =>
              updateIssueField("projectName", event.target.value)
            }
            placeholder="Enter project name"
            maxLength={150}
            required
          />
        </label>

      
        <label className="incoming-full-width">
          <span>Address *</span>
          <input
            value={issueFields.address}
            onChange={(event) =>
              updateIssueField("address", event.target.value)
            }
            placeholder="Enter delivery address"
            
            maxLength={500}
            required
          />
        </label>

        <label>
          <span>Issued To *</span>
          <input
            value={issueFields.contactName}
            onChange={(event) =>
              updateIssueField("contactName", event.target.value)
            }
            placeholder="Enter contact name"
            maxLength={100}
            required
          />
        </label>

        <label>
          <span>Contact Number *</span>
          <input
            type="tel"
            value={issueFields.contactNumber}
            onChange={(event) =>
              updateIssueField("contactNumber", event.target.value)
            }
            placeholder="Enter contact number"
            maxLength={20}
            required
          />
        </label>
        <label>
          <span>GST/TAX NUMBER*</span>
          <input
           
            value={issueFields.gstNumber}
            onChange={(event) =>
              updateIssueField("gstNumber", event.target.value)
            }
            placeholder="Enter GST/TAX number"
            required
          />
        </label>
        <label>
          <span>Courier Name </span>
          <input
            value={issueFields.courierName}
            onChange={(event) =>
              updateIssueField("courierName", event.target.value)
            }
            placeholder="Enter courier name"
            maxLength={100}
            
          />
        </label>

        <label>
          <span>AWB Number </span>
          <input
            value={issueFields.awbNumber}
            onChange={(event) =>
              updateIssueField("awbNumber", event.target.value)
            }
            placeholder="Enter AWB number"
            maxLength={80}
            
          />
        </label>

        <label>
          <span>Number of Boxes </span>
          <input
            type="number"
            min="1"
            step="1"
            value={issueFields.numberOfBoxes}
            onChange={(event) =>
              updateIssueField("numberOfBoxes", event.target.value)
            }
            placeholder="Enter number of boxes"
            
          />
        </label>

        <label>
          <span>Weight (kg)</span>
          <input
            type="number"
            min="0.01"
            step="any"
            value={issueFields.weightKg}
            onChange={(event) =>
              updateIssueField("weightKg", event.target.value)
            }
            placeholder="Enter Weight"
          />
        </label>

        <label className="incoming-full-width">
          <span>Remarks</span>
          <input
            value={issueFields.remarks}
            onChange={(event) => updateIssueField("remarks", event.target.value)}
            maxLength={500}
          />
        </label>
      

        

      </div>

      {/* Selected inventory */}
      <div className="incoming-preview-status">
        Selected Inventory: {selectedItems.length} item(s)
      </div>

      <div className="incoming-preview-scroll">
        <table className="incoming-preview-table">
          <thead>
            <tr>
              <th>INDEX</th>
                <th>SERIAL NUMBER</th>
                {ticketNumberMode === "multiple" && <th>TICKET NO. *</th>}
                <th>RECV DATE</th>
                <th>RECV FROM</th>
                <th>INWARD TICKET NO.</th>
                <th>PROJECT NAME</th>
                <th>ITEM NAME</th>
                <th>ORDERING PART NO.</th>
                <th>PART NO.</th>
                <th>DESCRIPTION</th>
                <th>PRICE</th>
                <th>BIN LOC</th>
                <th>REMARK</th>
                <th>Action</th>
            </tr>
          </thead>

          <tbody>
            {selectedItems.map((item, index) => (

              
              <tr key={getSerialNumber(item)}>
                <td>{index + 1}</td>
                <td>{getSerialNumber(item)}</td>
                    {ticketNumberMode === "multiple" && (
                      <td>
                        <input
                          className="outgoing-row-ticket-input"
                          value={ticketNumbersBySerial[getSerialNumber(item)] ?? ""}
                          onChange={(event) => updateItemTicketNumber(getSerialNumber(item), event.target.value)}
                          placeholder="Enter ticket no."
                          aria-label={`Ticket number for ${getSerialNumber(item)}`}
                          maxLength={80}
                          required
                        />
                      </td>
                    )}
                    <td>{item.recvDate || "—"}</td>
                    <td>{item.recvFrom || "—"}</td>
                    <td>{item.inwTicketNo || "—"}</td>
                    <td>{item.project || "—"}</td>
                    <td>{item.itemName || "—"}</td>
                    <td>{item.orderingPartNo || "—"}</td>
                    <td>{item.partNo || "—"}</td>
                    <td>{item.itemDescription || "—"}</td>
                    <td>{item.unitRate ?? "—"}</td>
                    <td>{item.binLoc || "—"}</td>
                    <td>{item.remarks || "—"}</td>
                
               
                <td>
                <button
                  type="button"
                  className="outgoing-remove-text"
                  onClick={() => handleSelectItem(item)}
                >
                  Remove
                </button>
              </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="incoming-workflow-toolbar outgoing-issue-actions">
      
        <button
          type="button"
          className="account-action"
          onClick={() => setShowIssueForm(false)}
        >
          Back to Inventory
        </button>

        <button
          type="submit"
          className="save-entry"
          disabled={!canAdd || isSavingIssue || selectedItems.length === 0}
        >
          {isSavingIssue ? "Saving…" : "GENERATE DC"}
        </button>
      </div>
    </section>
  </form>
)}

    {generatedChallan && (
      <div className="dc-preview-backdrop">
        <section
          className="dc-preview-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dc-preview-heading"
        >
          <div className="dc-preview-toolbar">
            <h2 id="dc-preview-heading">Delivery Challan Preview</h2>
            <div>
              <button type="button" className="dc-preview-print" onClick={() => window.print()}>
                Print DC
              </button>
              <button type="button" className="dc-preview-close" onClick={() => setGeneratedChallan(null)}>
                Close
              </button>
            </div>
          </div>

          <DeliveryChallanDocument
            record={generatedChallan.record}
            preparedBy={generatedChallan.preparedBy}
            lines={generatedChallan.lines}
          />
        </section>
      </div>
    )}

    <footer className="dashboard-footer">
      <span>© 2026 Aspire Infocom Technology</span>
      <span>All systems operational <i /></span>
    </footer>

  </div>
</section>
    </main>
  );
}

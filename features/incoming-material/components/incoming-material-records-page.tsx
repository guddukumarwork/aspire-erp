"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import { useErpPermission, useErpUser } from "@/components/layout/erp-data-provider";
import {
  INCOMING_STORAGE_KEY,
  INCOMING_STORAGE_UNAVAILABLE,
  INCOMING_UPDATED_EVENT,
  OUTGOING_STORAGE_KEY,
  OUTGOING_UPDATED_EVENT,
  getIncomingSnapshot,
  getServerSnapshot,
  subscribeToIncoming,
} from "@/features/incoming-material/services/material-api";
import { setErpValue } from "@/lib/utils/erp-storage";
import {
  isSerialShipment,
  normalizeIncomingMaterial,
  type IncomingMaterial,
  type SerialShipment,
} from "@/features/incoming-material/models/incoming-material";
import { isOutgoingMaterial, type OutgoingMaterial } from "@/features/outgoing-customer-hardware/models/outgoing-material";

type PreviewResponse = {
  values?: Record<string, string>;
  incomingRevision?: number;
  error?: string;
};

type IncomingSnapshot = {
  records: IncomingMaterial[];
  error: string;
};

type LatestIncomingData = {
  records: IncomingMaterial[];
  outgoingRecords: (OutgoingMaterial | SerialShipment)[];
  revision: number;
  issuedSerialNumbers: string[];
};

type DateFilterMode = "all" | "day" | "range";
type ReportView = "inward" | "outward" | "available";

type OutgoingReportLine = {
  id: string;
  ticketNo: string;
  issueDate: string;
  customerName: string;
  assetOwnerName: string;
  project: string;
  issuedTo: string;
  partNo: string;
  itemName: string;
  inwardTicketNo: string;
  quantity: number;
  serialNumbers: string[];
  unitRate: number;
  dcNo: string;
  courier: string;
  awb: string;
  amount: number;
};

type AvailableStockLine = {
  id: string;
  inwardTicketNo: string;
  receiveDate: string;
  customerName: string;
  partNo: string;
  itemName: string;
  serialNumbers: string[];
  availableQuantity: number;
  project: string;
  warehouseLocation: string;
  binLocation: string;
  unitRate: number;
  totalAmount: number;
};

function formatSerialRange(serialNumbers: string[]) {
  if (serialNumbers.length <= 1) return serialNumbers[0] ?? "";
  return `${serialNumbers[0]} – ${serialNumbers[serialNumbers.length - 1]}`;
}

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

const REPORT_FIELDS: { label: string; value: (record: IncomingMaterial) => string | number }[] = [
  { label: "Inward Record ID", value: (record) => record.id },
  { label: "Part ID", value: (record) => record.partId },
  { label: "Part No.", value: (record) => record.partNo },
  { label: "Ordering Part No.", value: (record) => record.orderingPartNo },
  { label: "Customer", value: (record) => record.customerName },
  { label: "Asset Owner", value: (record) => record.assetOwnerName },
  { label: "Item Name", value: (record) => record.itemName },
  { label: "Description", value: (record) => record.itemDescription },
  { label: "Hardware Category", value: (record) => record.hardwareCategory },
  { label: "Inventory Category", value: (record) => record.inventoryCategory },
  { label: "Product Type", value: (record) => record.prodType ?? "" },
  { label: "Quantity", value: (record) => record.qty },
  { label: "Serial Numbers", value: (record) => formatSerialRange(record.serialNumbers ?? []) },
  { label: "Received From", value: (record) => record.recvFrom },
  { label: "Receive Date", value: (record) => record.recvDate },
  { label: "System Date Received", value: (record) => record.systemDateRecv },
  { label: "DC No.", value: (record) => record.inwDcNo },
  { label: "DC Date", value: (record) => record.inwDcDate },
  { label: "Courier", value: (record) => record.inwCourier },
  { label: "Courier Document No.", value: (record) => record.inwAwbNo },
  { label: "Part Status", value: (record) => record.inwPartStatus },
  { label: "Inward Ticket No.", value: (record) => record.inwTicketNo },
  { label: "Project", value: (record) => record.project },
  { label: "Warehouse Location", value: (record) => record.whLoc },
  { label: "Bin Location", value: (record) => record.binLoc },
  { label: "Tracking Type", value: (record) => record.trackingType },
  { label: "Rate", value: (record) => record.unitRate },
  { label: "Total Amount", value: (record) => record.totalAmount },
  { label: "Remarks", value: (record) => record.remarks ?? "" },
  { label: "Created At", value: (record) => record.createdAt },
  { label: "Updated At", value: (record) => record.updatedAt },
];

const OUTWARD_REPORT_FIELDS: { label: string; value: (record: OutgoingReportLine) => string | number }[] = [
  { label: "Outward Ticket No.", value: (record) => record.ticketNo },
  { label: "Issue Date", value: (record) => record.issueDate },
  { label: "Customer", value: (record) => record.customerName },
  { label: "Asset Owner", value: (record) => record.assetOwnerName },
  { label: "Project", value: (record) => record.project },
  { label: "Issued To", value: (record) => record.issuedTo },
  { label: "Part No.", value: (record) => record.partNo },
  { label: "Item Name", value: (record) => record.itemName },
  { label: "Inward Ticket No.", value: (record) => record.inwardTicketNo },
  { label: "Quantity", value: (record) => record.quantity },
  { label: "Unit Price", value: (record) => record.unitRate },
  { label: "Serial Numbers", value: (record) => formatSerialRange(record.serialNumbers) },
  { label: "DC No.", value: (record) => record.dcNo },
  { label: "Courier", value: (record) => record.courier },
  { label: "AWB", value: (record) => record.awb },
  { label: "Total Amount", value: (record) => record.amount },
];

const AVAILABLE_STOCK_REPORT_FIELDS: { label: string; value: (record: AvailableStockLine) => string | number }[] = [
  { label: "Inward Ticket No.", value: (record) => record.inwardTicketNo },
  { label: "Receive Date", value: (record) => record.receiveDate },
  { label: "Customer", value: (record) => record.customerName },
  { label: "Part No.", value: (record) => record.partNo },
  { label: "Item Name", value: (record) => record.itemName },
  { label: "Serial Numbers", value: (record) => formatSerialRange(record.serialNumbers) },
  { label: "Available Quantity", value: (record) => record.availableQuantity },
  { label: "Project", value: (record) => record.project },
  { label: "Warehouse Location", value: (record) => record.warehouseLocation },
  { label: "Bin Location", value: (record) => record.binLocation },
  { label: "Rate", value: (record) => record.unitRate },
  { label: "Total Amount", value: (record) => record.totalAmount },
];

function readIncomingSnapshot(value: string | null): IncomingSnapshot {
  if (value === null) return { records: [], error: "" };
  if (value === INCOMING_STORAGE_UNAVAILABLE) {
    return { records: [], error: "Inward data is unavailable. Reload the page and try again." };
  }
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) {
      return { records: [], error: "Saved inward data has an invalid format." };
    }
    const records = parsed.map(normalizeIncomingMaterial);
    if (!records.every((record): record is IncomingMaterial => record !== null)) {
      return { records: [], error: "Saved inward data has an invalid format." };
    }
    return { records, error: "" };
  } catch {
    return { records: [], error: "Saved inward data could not be read." };
  }
}

async function loadLatestIncomingData(): Promise<LatestIncomingData> {
  const response = await fetch("/api/incoming-material/preview?context=1", {
    credentials: "same-origin",
    cache: "no-store",
  });
  const result = await response.json() as PreviewResponse;
  if (!response.ok) throw new Error(result.error || "Latest inward data could not be loaded.");
  const incomingValue = result.values?.[INCOMING_STORAGE_KEY];
  const outgoingValue = result.values?.[OUTGOING_STORAGE_KEY];
  if ((incomingValue !== undefined && typeof incomingValue !== "string")
    || (outgoingValue !== undefined && typeof outgoingValue !== "string")
    || typeof result.incomingRevision !== "number"
    || !Number.isSafeInteger(result.incomingRevision) || result.incomingRevision < 0) {
    throw new Error("The latest inward data response is incomplete.");
  }

  const parsedIncoming: unknown = incomingValue === undefined ? [] : JSON.parse(incomingValue);
  const parsedOutgoing: unknown = outgoingValue === undefined ? [] : JSON.parse(outgoingValue);
  if (!Array.isArray(parsedIncoming)) throw new Error("Saved inward data has an invalid format.");
  const records = parsedIncoming.map(normalizeIncomingMaterial);
  if (!records.every((record): record is IncomingMaterial => record !== null)) {
    throw new Error("Saved inward data has an invalid format.");
  }
  if (!Array.isArray(parsedOutgoing)
    || !parsedOutgoing.every((record) => isSerialShipment(record) || isOutgoingMaterial(record))) {
    throw new Error("Saved outgoing shipment data has an invalid format.");
  }

  const outgoingRecords = parsedOutgoing.filter(
    (record): record is OutgoingMaterial | SerialShipment =>
      isSerialShipment(record) || isOutgoingMaterial(record),
  );
  const issuedSerialNumbers = outgoingRecords.flatMap((record) =>
    isSerialShipment(record)
      ? record.serialNumbers
      : isOutgoingMaterial(record)
        ? record.items.flatMap((item) => item.serialNumbers)
        : [],
  );
  return { records, outgoingRecords, revision: result.incomingRevision, issuedSerialNumbers };
}

function getOutgoingReportLines(records: (OutgoingMaterial | SerialShipment)[]): OutgoingReportLine[] {
  return records.flatMap((record, recordIndex) => {
    if (isSerialShipment(record)) {
      return record.serialNumbers.map((serialNumber, serialIndex) => ({
        id: `legacy-${recordIndex}-${serialIndex}`,
        ticketNo: "",
        issueDate: "",
        customerName: "",
        assetOwnerName: "",
        project: "",
        issuedTo: "",
        partNo: "",
        itemName: "",
        inwardTicketNo: "",
        quantity: 1,
        serialNumbers: [serialNumber],
        unitRate: 0,
        dcNo: "",
        courier: "",
        awb: "",
        amount: 0,
      }));
    }

    return record.items.map((item, itemIndex) => ({
      id: `${record.id}-${itemIndex}`,
      ticketNo: item.ticketNo ?? record.outgoingTicketNo,
      issueDate: record.issueDate,
      customerName: record.customerName ?? record.assetOwnerName ?? "",
      assetOwnerName: record.assetOwnerName ?? record.customerName ?? "",
      project: record.project,
      issuedTo: record.issuedTo,
      partNo: item.partNo,
      itemName: item.itemName,
      inwardTicketNo: item.inwardTicketNo,
      quantity: item.quantity,
      serialNumbers: item.serialNumbers,
      unitRate: item.rate,
      dcNo: record.dcNo,
      courier: record.courier,
      awb: record.awb,
      amount: item.amount,
    }));
  });
}

function getAvailableStockLines(
  incomingRecords: IncomingMaterial[],
  outgoingRecords: (OutgoingMaterial | SerialShipment)[],
  issuedSerialNumbers: Set<string>,
): AvailableStockLine[] {
  const issuedQuantityByInwardId = new Map<string, number>();
  for (const record of outgoingRecords) {
    if (!isOutgoingMaterial(record)) continue;
    for (const item of record.items) {
      if (item.serialNumbers.length === 0) {
        issuedQuantityByInwardId.set(
          item.inwardId,
          (issuedQuantityByInwardId.get(item.inwardId) ?? 0) + item.quantity,
        );
      }
    }
  }

  return incomingRecords.flatMap((record) => {
    const serialNumbers = record.trackingType === "SERIALIZED"
      ? (record.serialNumbers ?? []).filter((serial) => !issuedSerialNumbers.has(serial.toLocaleLowerCase()))
      : [];
    const availableQuantity = record.trackingType === "SERIALIZED"
      ? serialNumbers.length
      : Math.max(0, record.qty - (issuedQuantityByInwardId.get(record.id) ?? 0));
    if (availableQuantity === 0) return [];
    return [{
      id: record.id,
      inwardTicketNo: record.inwTicketNo,
      receiveDate: record.recvDate,
      customerName: record.customerName,
      partNo: record.partNo,
      itemName: record.itemName,
      serialNumbers,
      availableQuantity,
      project: record.project,
      warehouseLocation: record.whLoc,
      binLocation: record.binLoc,
      unitRate: record.unitRate,
      totalAmount: Number((availableQuantity * record.unitRate).toFixed(2)),
    }];
  });
}

function toDateInput(value: string) {
  const date = value.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "";
}

function matchesDateFilter(
  value: string,
  mode: DateFilterMode,
  reportDate: string,
  fromDate: string,
  toDate: string,
) {
  const date = value.slice(0, 10);
  return mode === "all"
    || (mode === "day" && (!reportDate || date === reportDate))
    || (mode === "range" && (!fromDate || date >= fromDate) && (!toDate || date <= toDate));
}

function getTodayDate() {
  return new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function escapeCsv(value: string | number) {
  const text = String(value);
  const spreadsheetSafeText = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${spreadsheetSafeText.replace(/"/g, '""')}"`;
}

function downloadReport<T>(
  fields: { label: string; value: (record: T) => string | number }[],
  records: T[],
  filename: string,
) {
  const rows = [
    fields.map((field) => escapeCsv(field.label)).join(","),
    ...records.map((record) => fields.map((field) => escapeCsv(field.value(record))).join(",")),
  ];
  const blob = new Blob(["\uFEFF", rows.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${filename}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function IncomingMaterialRecordsPage() {
  const user = useErpUser();
  const isSuperAdmin = user?.role === "Super Admin";
  const canViewIncoming = useErpPermission("incoming-material", "view");
  const canViewOutgoing = useErpPermission("outgoing-customer-hardware", "view");
  const hasEditPermission = useErpPermission("incoming-material", "edit");
  const hasDeletePermission = useErpPermission("incoming-material", "delete");
  const canEdit = isSuperAdmin && hasEditPermission;
  const canDelete = isSuperAdmin && hasDeletePermission;
  const today = getTodayDate();
  const snapshot = useSyncExternalStore(subscribeToIncoming, getIncomingSnapshot, getServerSnapshot);
  const saved = useMemo(() => readIncomingSnapshot(snapshot), [snapshot]);
  const [issuedSerialNumbers, setIssuedSerialNumbers] = useState<string[]>([]);
  const [outgoingRecords, setOutgoingRecords] = useState<(OutgoingMaterial | SerialShipment)[]>([]);
  const [editingRecord, setEditingRecord] = useState<IncomingMaterial | null>(null);
  const [reportView, setReportView] = useState<ReportView>(canViewIncoming ? "inward" : "outward");
  const [search, setSearch] = useState("");
  const [dateFilterMode, setDateFilterMode] = useState<DateFilterMode>("all");
  const [reportDate, setReportDate] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyRecordId, setBusyRecordId] = useState("");

  useEffect(() => {
    let active = true;
    const refreshIssuedSerials = () => {
      void loadLatestIncomingData()
        .then((latest) => {
          if (active) {
            setIssuedSerialNumbers(latest.issuedSerialNumbers);
            setOutgoingRecords(latest.outgoingRecords);
          }
        })
        .catch((caught: unknown) => {
          if (active) setError(caught instanceof Error ? caught.message : "Outgoing shipment data could not be loaded.");
        });
    };
    refreshIssuedSerials();
    window.addEventListener(OUTGOING_UPDATED_EVENT, refreshIssuedSerials);
    return () => {
      active = false;
      window.removeEventListener(OUTGOING_UPDATED_EVENT, refreshIssuedSerials);
    };
  }, []);

  const issuedSerialSet = useMemo(
    () => new Set(issuedSerialNumbers.map((serial) => serial.toLocaleLowerCase())),
    [issuedSerialNumbers],
  );
  const invalidDateRange = dateFilterMode === "range" && Boolean(fromDate && toDate && fromDate > toDate);
  const futureDateSelected = (dateFilterMode === "day" && reportDate > today)
    || (dateFilterMode === "range" && ((fromDate && fromDate > today) || (toDate && toDate > today)));
  const records = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    if (invalidDateRange || futureDateSelected) return [];
    return [...saved.records]
      .filter((record) => {
        const matchesDate = matchesDateFilter(record.recvDate, dateFilterMode, reportDate, fromDate, toDate);
        const matchesSearch = !query || [
          record.inwTicketNo,
          record.customerName,
          record.partNo,
          record.itemName,
          record.project,
          record.binLoc,
          ...(record.serialNumbers ?? []),
        ].some((value) => value.toLocaleLowerCase().includes(query));
        return matchesDate && matchesSearch;
      })
      .sort((left, right) => right.recvDate.localeCompare(left.recvDate)
        || right.createdAt.localeCompare(left.createdAt));
  }, [saved.records, search, dateFilterMode, reportDate, fromDate, toDate, invalidDateRange, futureDateSelected]);
  const inwardTotalAmount = records.reduce((total, record) => total + record.totalAmount, 0);
  const outwardRecords = useMemo(() => {
    if (invalidDateRange || futureDateSelected) return [];
    const query = search.trim().toLocaleLowerCase();
    return getOutgoingReportLines(outgoingRecords)
      .filter((record) => matchesDateFilter(record.issueDate, dateFilterMode, reportDate, fromDate, toDate))
      .filter((record) => !query || [
        record.ticketNo,
        record.assetOwnerName,
        record.project,
        record.issuedTo,
        record.partNo,
        record.itemName,
        record.inwardTicketNo,
        ...record.serialNumbers,
      ].some((value) => value.toLocaleLowerCase().includes(query)))
      .sort((left, right) => right.issueDate.localeCompare(left.issueDate));
  }, [outgoingRecords, search, dateFilterMode, reportDate, fromDate, toDate, invalidDateRange, futureDateSelected]);
  const outwardTotalAmount = outwardRecords.reduce((total, record) => total + record.amount, 0);
  const availableStockRecords = useMemo(() => {
    if (invalidDateRange || futureDateSelected) return [];
    const query = search.trim().toLocaleLowerCase();
    return getAvailableStockLines(saved.records, outgoingRecords, issuedSerialSet)
      .filter((record) => matchesDateFilter(record.receiveDate, dateFilterMode, reportDate, fromDate, toDate))
      .filter((record) => !query || [
        record.inwardTicketNo,
        record.customerName,
        record.partNo,
        record.itemName,
        record.project,
        record.warehouseLocation,
        record.binLocation,
      ].some((value) => value.toLocaleLowerCase().includes(query)))
      .sort((left, right) => right.receiveDate.localeCompare(left.receiveDate));
  }, [saved.records, outgoingRecords, issuedSerialSet, search, dateFilterMode, reportDate, fromDate, toDate, invalidDateRange, futureDateSelected]);
  const availableStockTotalAmount = availableStockRecords.reduce((total, record) => total + record.totalAmount, 0);

  const displayedRecords = reportView === "inward"
    ? records
    : reportView === "outward"
      ? outwardRecords
      : availableStockRecords;
  const reportTitle = reportView === "inward"
    ? "Inward Report"
    : reportView === "outward"
      ? "Outward Report"
      : "Available Stock Report";
  const dateFieldLabel = reportView === "outward" ? "Issue date" : "Receive date";

  const dateFilterError = futureDateSelected
    ? "Reports cannot be filtered by future dates."
    : invalidDateRange
      ? "From date must be on or before To date."
      : "";
  const savedReportError = reportView === "outward" || !canViewIncoming ? "" : saved.error;

  function changeDateFilterMode(value: string) {
    if (value !== "all" && value !== "day" && value !== "range") return;
    setDateFilterMode(value);
    setReportDate("");
    setFromDate("");
    setToDate("");
  }

  function selectReportView(view: ReportView) {
    if ((view === "inward" && !canViewIncoming)
      || (view === "outward" && !canViewOutgoing)
      || (view === "available" && (!canViewIncoming || !canViewOutgoing))) return;
    setReportView(view);
    if (view !== "inward") setEditingRecord(null);
  }

  function changeReportView(value: string) {
    if (value === "inward" || value === "outward" || value === "available") {
      selectReportView(value);
    }
  }

  function recordHasIssuedSerial(record: IncomingMaterial) {
    return (record.serialNumbers ?? []).some((serial) => issuedSerialSet.has(serial.toLocaleLowerCase()));
  }

  function updateEditingField<K extends keyof IncomingMaterial>(field: K, value: IncomingMaterial[K]) {
    setEditingRecord((current) => current ? { ...current, [field]: value } : current);
    setError("");
  }

  async function openEditor(record: IncomingMaterial) {
    if (!canEdit || busyRecordId) return;
    setBusyRecordId(record.id);
    setError("");
    setNotice("");
    try {
      const latest = await loadLatestIncomingData();
      setIssuedSerialNumbers(latest.issuedSerialNumbers);
      const current = latest.records.find((item) => item.id === record.id);
      if (!current) throw new Error("This inward record is no longer available.");
      setEditingRecord({
        ...current,
        recvDate: toDateInput(current.recvDate),
        inwDcDate: toDateInput(current.inwDcDate),
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The inward record could not be opened.");
    } finally {
      setBusyRecordId("");
    }
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEdit || !editingRecord || busyRecordId) return;
    const draft = editingRecord;
    const unitRate = Number(draft.unitRate);
    if (!draft.assetOwnerName.trim() || !draft.recvFrom.trim() || !draft.recvDate
      || !draft.inwDcNo.trim() || !draft.inwDcDate || !draft.inwCourier.trim()
      || !draft.inwAwbNo.trim() || !draft.inwPartStatus.trim() || !draft.inwTicketNo.trim()
      || !draft.project.trim() || !Number.isFinite(unitRate) || unitRate < 0) {
      setError("Complete the required inward details and enter a valid non-negative rate.");
      return;
    }
    const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    if (draft.recvDate > today || draft.inwDcDate > today) {
      setError("Receive and DC dates cannot be later than today.");
      return;
    }

    setBusyRecordId(draft.id);
    setError("");
    setNotice("");
    try {
      const latest = await loadLatestIncomingData();
      const current = latest.records.find((item) => item.id === draft.id);
      if (!current) throw new Error("This inward record is no longer available.");

      const updatedRecord: IncomingMaterial = {
        ...current,
        assetOwnerName: draft.assetOwnerName.trim(),
        recvFrom: draft.recvFrom.trim(),
        recvDate: draft.recvDate,
        inwDcNo: draft.inwDcNo.trim(),
        inwDcDate: draft.inwDcDate,
        inwCourier: draft.inwCourier.trim(),
        inwAwbNo: draft.inwAwbNo.trim(),
        inwPartStatus: draft.inwPartStatus.trim(),
        inwTicketNo: draft.inwTicketNo.trim(),
        project: draft.project.trim(),
        unitRate,
        totalAmount: Number((current.qty * unitRate).toFixed(2)),
        remarks: draft.remarks?.trim() ?? "",
        updatedAt: new Date().toISOString(),
      };
      const nextRecords = latest.records.map((item) => item.id === current.id ? updatedRecord : item);
      await setErpValue(INCOMING_STORAGE_KEY, JSON.stringify(nextRecords), latest.revision);
      window.dispatchEvent(new Event(INCOMING_UPDATED_EVENT));
      setEditingRecord(null);
      setNotice("Inward record updated.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The inward record could not be updated.");
    } finally {
      setBusyRecordId("");
    }
  }

  async function deleteRecord(record: IncomingMaterial) {
    if (!canDelete || busyRecordId) return;
    if (recordHasIssuedSerial(record)) {
      setError("This inward record contains issued serial numbers and cannot be deleted.");
      return;
    }
    if (!window.confirm(`Delete inward ticket ${record.inwTicketNo || record.partNo}? This cannot be undone.`)) return;
    setBusyRecordId(record.id);
    setError("");
    setNotice("");
    try {
      const latest = await loadLatestIncomingData();
      const current = latest.records.find((item) => item.id === record.id);
      if (!current) throw new Error("This inward record is no longer available.");
      if ((current.serialNumbers ?? []).some((serial) => latest.issuedSerialNumbers.some(
        (issued) => issued.toLocaleLowerCase() === serial.toLocaleLowerCase(),
      ))) {
        throw new Error("This inward record has issued serial numbers and cannot be deleted.");
      }
      const nextRecords = latest.records.filter((item) => item.id !== current.id);
      await setErpValue(INCOMING_STORAGE_KEY, JSON.stringify(nextRecords), latest.revision);
      window.dispatchEvent(new Event(INCOMING_UPDATED_EVENT));
      setEditingRecord((editing) => editing?.id === current.id ? null : editing);
      setNotice("Inward record deleted.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The inward record could not be deleted.");
    } finally {
      setBusyRecordId("");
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
            <summary className="nav-item" data-label="Inword"><span className="nav-icon" aria-hidden="true">▤</span>Inword<span className="nav-group-chevron" aria-hidden="true">⌄</span></summary>
            <div className="sidebar-subnav" aria-label="Inword submenu">
              <Link className="nav-subitem" href="/incoming-material">Add Incoming Material</Link>
            </div>
          </details>
          <details className="sidebar-nav-group">
            <summary className="nav-item" data-label="Outword">
              <span className="nav-icon" aria-hidden="true">▧</span>Outword<span className="nav-group-chevron" aria-hidden="true">⌄</span>
            </summary>
            <div className="sidebar-subnav" aria-label="Outword submenu">
              <Link className="nav-subitem" href="/outgoing-customer-hardware">Outgoing customer hardware</Link>
              <Link className="nav-subitem" href="/outgoing-customer-hardware/download-dc">Download DC</Link>
            </div>
          </details>
          <details className="sidebar-nav-group" open>
            <summary className="nav-item active" data-label="MIS" aria-current="page"><span className="nav-icon" aria-hidden="true">▥</span>MIS<span className="nav-group-chevron" aria-hidden="true">⌄</span></summary>
            <div className="sidebar-subnav" aria-label="MIS submenu">
              <Link className="nav-subitem active" href="/reports" aria-current="page">Report</Link>
            </div>
          </details>
        </nav>
      </aside>
      <section className="dashboard-main">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Workspace</span><span>/</span>
            <span>MIS</span><span>/</span>
            <b>Report</b>
          </div>
          <div className="topbar-actions"><span className="topbar-avatar">AK</span></div>
        </header>
        <div className="dashboard-content incoming-material-content incoming-material-workspace">
          <div className="incoming-page-titlebar">
            <h1>Report</h1>
            <span className="incoming-saved-count">{displayedRecords.length} row(s)</span>
          </div>

          {(savedReportError || error || notice || dateFilterError) && (
            <div className={`incoming-side-alert${savedReportError || error || dateFilterError ? " is-error" : " is-success"}`} role={savedReportError || error || dateFilterError ? "alert" : "status"}>
              {savedReportError || error || dateFilterError || notice}
            </div>
          )}

          <section className="incoming-common-panel" aria-label={`${reportTitle} filters and actions`}>
            <div className="mis-report-controls">
              <div className="mis-report-choice-group" role="radiogroup" aria-label="Report type">
                <span>Report</span>
                <div className="mis-report-options">
                  {canViewIncoming && <label><input type="radio" name="reportView" value="inward" checked={reportView === "inward"} onChange={(event) => changeReportView(event.target.value)} />Inward Report</label>}
                  {canViewOutgoing && <label><input type="radio" name="reportView" value="outward" checked={reportView === "outward"} onChange={(event) => changeReportView(event.target.value)} />Outward Report</label>}
                  {canViewIncoming && canViewOutgoing && <label><input type="radio" name="reportView" value="available" checked={reportView === "available"} onChange={(event) => changeReportView(event.target.value)} />Available Stock Report</label>}
                </div>
              </div>
              <label className="mis-report-field mis-report-search">
                <span>Search report</span>
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  aria-label="Search report"
                  placeholder="Ticket, customer, part, project, or serial"
                />
              </label>
              <div className="mis-report-date-controls">
                <label className="mis-report-field mis-report-date-mode">
                  <span>Report dates</span>
                  <select value={dateFilterMode} onChange={(event) => changeDateFilterMode(event.target.value)}>
                    <option value="all">All dates</option>
                    <option value="day">Single date</option>
                    <option value="range">Date range</option>
                  </select>
                </label>
                {dateFilterMode === "day" && (
                  <label className="mis-report-field mis-report-inline-date">
                    <span>{dateFieldLabel}</span>
                    <input type="date" max={today} value={reportDate} onChange={(event) => setReportDate(event.target.value)} />
                  </label>
                )}
                {dateFilterMode === "range" && (
                  <div className="mis-report-date-range">
                    <label className="mis-report-field mis-report-inline-date">
                      <span>From {dateFieldLabel.toLocaleLowerCase()}</span>
                      <input type="date" max={today} value={fromDate} onChange={(event) => setFromDate(event.target.value)} />
                    </label>
                    <label className="mis-report-field mis-report-inline-date">
                      <span>To {dateFieldLabel.toLocaleLowerCase()}</span>
                      <input type="date" max={today} value={toDate} onChange={(event) => setToDate(event.target.value)} />
                    </label>
                  </div>
                )}
              </div>
              <div className="incoming-workflow-toolbar mis-report-actions">
                <button
                  type="button"
                  className="save-entry"
                  onClick={() => {
                    if (reportView === "inward") downloadReport(REPORT_FIELDS, records, "inward-report");
                    else if (reportView === "outward") downloadReport(OUTWARD_REPORT_FIELDS, outwardRecords, "outward-report");
                    else downloadReport(AVAILABLE_STOCK_REPORT_FIELDS, availableStockRecords, "available-stock-report");
                  }}
                  disabled={displayedRecords.length === 0}
                >
                  Download Report (CSV) · {displayedRecords.length}
                </button>
              </div>
            </div>
          </section>

          {reportView === "inward" && <section className="incoming-common-panel" aria-label="Saved inward records">
            <div className="incoming-preview-scroll">
              <table className="incoming-preview-table">
                <thead>
                  <tr>
                    <th>INW Ticket No.</th>
                    <th>Receive Date</th>
                    <th>Customer</th>
                    <th>Part No.</th>
                    <th>Item Name</th>
                    <th>Qty</th>
                    <th>Unit Price</th>
                    <th>Total Amount</th>
                    <th>Serial Numbers</th>
                    <th>Project</th>
                    <th>Bin Location</th>
                    {(canEdit || canDelete) && <th>Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {records.map((record) => {
                    const hasIssuedSerial = recordHasIssuedSerial(record);
                    return (
                      <tr key={record.id}>
                        <td>{record.inwTicketNo || "—"}</td>
                        <td>{record.recvDate || "—"}</td>
                        <td>{record.customerName || "—"}</td>
                        <td>{record.partNo || "—"}</td>
                        <td>{record.itemName || "—"}</td>
                        <td>{record.qty}</td>
                        <td>{currencyFormatter.format(record.unitRate)}</td>
                        <td>{currencyFormatter.format(record.totalAmount)}</td>
                        <td>{formatSerialRange(record.serialNumbers ?? []) || "—"}</td>
                        <td>{record.project || "—"}</td>
                        <td>{record.binLoc || "—"}</td>
                        {(canEdit || canDelete) && <td className="entry-actions">
                          {canEdit && (
                            <button
                              type="button"
                              className="customer-action-edit"
                              onClick={() => { void openEditor(record); }}
                              disabled={Boolean(busyRecordId)}
                              title="Edit inward receipt details"
                            >
                              Edit
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              className="customer-action-delete"
                              onClick={() => { void deleteRecord(record); }}
                              disabled={Boolean(busyRecordId)}
                              title={hasIssuedSerial ? "This record contains issued serial numbers." : "Delete inward record"}
                            >
                              {busyRecordId === record.id ? "Working…" : "Delete"}
                            </button>
                          )}
                        </td>}
                      </tr>
                    );
                  })}
                  {records.length === 0 && (
                    <tr><td colSpan={canEdit || canDelete ? 12 : 11}>{search ? "No inward records match this search." : "No inward records have been saved yet."}</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="mis-report-total">
              <span>Total inward amount</span>
              <strong>{currencyFormatter.format(inwardTotalAmount)}</strong>
            </div>
          </section>}

          {reportView === "outward" && (
            <section className="incoming-common-panel" aria-label="Saved outward records">
              <div className="incoming-preview-scroll">
                <table className="incoming-preview-table">
                  <thead><tr><th>OUT Ticket No.</th><th>Issue Date</th><th>Customer</th><th>Project</th><th>Part No.</th><th>Item Name</th><th>Qty</th><th>Unit Price</th><th>Serial Numbers</th><th>Inward Ticket No.</th><th>DC No.</th><th>Courier / AWB</th><th>Total Amount</th></tr></thead>
                  <tbody>
                    {outwardRecords.map((record) => (
                      <tr key={record.id}>
                        <td>{record.ticketNo || "—"}</td><td>{record.issueDate || "—"}</td><td>{record.customerName || "—"}</td>
                        <td>{record.project || "—"}</td><td>{record.partNo || "—"}</td><td>{record.itemName || "—"}</td>
                        <td>{record.quantity}</td><td>{currencyFormatter.format(record.unitRate)}</td><td>{formatSerialRange(record.serialNumbers) || "—"}</td><td>{record.inwardTicketNo || "—"}</td>
                        <td>{record.dcNo || "—"}</td><td>{[record.courier, record.awb].filter(Boolean).join(" / ") || "—"}</td><td>{currencyFormatter.format(record.amount)}</td>
                      </tr>
                    ))}
                    {outwardRecords.length === 0 && <tr><td colSpan={13}>No outward records match the selected filters.</td></tr>}
                  </tbody>
                </table>
              </div>
              <div className="mis-report-total">
                <span>Total outward amount</span>
                <strong>{currencyFormatter.format(outwardTotalAmount)}</strong>
              </div>
            </section>
          )}

          {reportView === "available" && (
            <section className="incoming-common-panel" aria-label="Available stock">
              <div className="incoming-preview-scroll">
                <table className="incoming-preview-table">
                  <thead><tr><th>INW Ticket No.</th><th>Receive Date</th><th>Customer</th><th>Part No.</th><th>Item Name</th><th>Serial Numbers</th><th>Available Qty</th><th>Project</th><th>Warehouse</th><th>Bin Location</th><th>Unit Price</th><th>Total Amount</th></tr></thead>
                  <tbody>
                    {availableStockRecords.map((record) => (
                      <tr key={record.id}>
                        <td>{record.inwardTicketNo || "—"}</td><td>{record.receiveDate || "—"}</td><td>{record.customerName || "—"}</td>
                        <td>{record.partNo || "—"}</td><td>{record.itemName || "—"}</td>
                        <td>{formatSerialRange(record.serialNumbers) || "Not serialized"}</td>
                        <td>{record.availableQuantity}</td><td>{record.project || "—"}</td><td>{record.warehouseLocation || "—"}</td>
                        <td>{record.binLocation || "—"}</td><td>{currencyFormatter.format(record.unitRate)}</td><td>{currencyFormatter.format(record.totalAmount)}</td>
                      </tr>
                    ))}
                    {availableStockRecords.length === 0 && <tr><td colSpan={12}>No available stock matches the selected filters.</td></tr>}
                  </tbody>
                </table>
              </div>
              <div className="mis-report-total">
                <span>Total stock amount</span>
                <strong>{currencyFormatter.format(availableStockTotalAmount)}</strong>
              </div>
            </section>
          )}

          {editingRecord && (
            <div className="entry-modal-backdrop">
              <section className="entry-modal incoming-material-modal incoming-record-edit-modal" role="dialog" aria-modal="true" aria-labelledby="incoming-record-edit-title">
                <div className="entry-modal-heading">
                  <div>
                    <span className="eyebrow">INWARD RECORD</span>
                    <h2 id="incoming-record-edit-title">Edit inward record</h2>
                    <p>Update receipt details and delivery information.</p>
                  </div>
                  <button type="button" className="modal-close" onClick={() => setEditingRecord(null)} aria-label="Close editor" disabled={Boolean(busyRecordId)}>×</button>
                </div>
                {error && <div className="incoming-side-alert is-error" role="alert">{error}</div>}
                <div className="incoming-record-edit-summary" role="group" aria-label="Stock identity, unchanged by this form">
                  <div><span>Part number</span><strong>{editingRecord.partNo}</strong></div>
                  <div><span>Quantity</span><strong>{editingRecord.qty}</strong></div>
                </div>
                <form className="incoming-common-grid incoming-record-edit-form" onSubmit={(event) => { void saveEdit(event); }}>
                  <div className="incoming-record-edit-fields">
                    <label><span>Asset Owner *</span><input value={editingRecord.assetOwnerName} onChange={(event) => updateEditingField("assetOwnerName", event.target.value)} maxLength={150} required /></label>
                    <label><span>Received From *</span><input value={editingRecord.recvFrom} onChange={(event) => updateEditingField("recvFrom", event.target.value)} maxLength={150} required /></label>
                    <label><span>Receive Date *</span><input type="date" value={editingRecord.recvDate} onChange={(event) => updateEditingField("recvDate", event.target.value)} required /></label>
                    <label><span>Customer DC No. *</span><input value={editingRecord.inwDcNo} onChange={(event) => updateEditingField("inwDcNo", event.target.value)} maxLength={80} required /></label>
                    <label><span>Customer DC Date *</span><input type="date" value={editingRecord.inwDcDate} onChange={(event) => updateEditingField("inwDcDate", event.target.value)} required /></label>
                    <label><span>Courier *</span><input value={editingRecord.inwCourier} onChange={(event) => updateEditingField("inwCourier", event.target.value)} maxLength={100} required /></label>
                    <label><span>Courier Document No. *</span><input value={editingRecord.inwAwbNo} onChange={(event) => updateEditingField("inwAwbNo", event.target.value)} maxLength={80} required /></label>
                    <label><span>Part Status *</span><input value={editingRecord.inwPartStatus} onChange={(event) => updateEditingField("inwPartStatus", event.target.value)} maxLength={100} required /></label>
                    <label><span>Inward Ticket No. *</span><input value={editingRecord.inwTicketNo} onChange={(event) => updateEditingField("inwTicketNo", event.target.value)} maxLength={80} required /></label>
                    <label><span>Project *</span><input value={editingRecord.project} onChange={(event) => updateEditingField("project", event.target.value)} maxLength={150} required /></label>
                    <label><span>Rate per Unit *</span><input type="number" min="0" step="0.01" value={editingRecord.unitRate} onChange={(event) => updateEditingField("unitRate", Number(event.target.value))} required /></label>
                    <label className="incoming-record-edit-wide"><span>Remarks</span><input value={editingRecord.remarks ?? ""} onChange={(event) => updateEditingField("remarks", event.target.value)} maxLength={1000} /></label>
                  </div>
                  <div className="incoming-record-edit-bottom">
                    <div className="incoming-workflow-toolbar incoming-record-edit-actions">
                      <button type="submit" className="save-entry" disabled={Boolean(busyRecordId)}>{busyRecordId ? "Saving…" : "Update Record"}</button>
                      <button type="button" className="account-action" onClick={() => setEditingRecord(null)} disabled={Boolean(busyRecordId)}>Cancel</button>
                    </div>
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

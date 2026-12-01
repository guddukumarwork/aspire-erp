"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore, type FormEvent } from "react";
import type { CompanyLocation } from "@/constants/company-location";
import { createErpObjectId, setErpValue } from "@/lib/utils/erp-storage";
import { useErpPermission } from "@/components/layout/erp-data-provider";
import { isMasterRecord, type ContactMaster } from "@/features/masters/models/masters";
import { isOutgoingMaterial } from "@/features/outgoing-customer-hardware/models/outgoing-material";
import {
  INCOMING_STORAGE_KEY,
  INCOMING_UPDATED_EVENT,
  getIncomingSnapshot,
  getServerSnapshot,
  subscribeToIncoming,
} from "../services/material-api";
import { isPart, isSerialShipment, isWarehouseColumn, normalizeIncomingMaterial, type IncomingMaterial, type Part, type WarehouseColumn } from "@/features/incoming-material/models/incoming-material";

type PreviewRow = { rowNumber: number; partNo: string; orderingPartNo: string; qty: number; rate: number; part: Part | null; error: string };
type PreviewResponse = { rows?: PreviewRow[]; values?: Record<string, string>; incomingRevision?: number; parts?: Part[]; error?: string };
type BatchContext = { incoming: IncomingMaterial[]; revision: number; warehouses: WarehouseColumn[]; statuses: string[]; projects: string[]; issuedSerialNumbers: string[]; parts: Part[]; customers: ContactMaster[]; assetOwners: string[]; lastSerialNumber: string | null };
type BatchFields = { receivedFrom: string;  systemDateRecv: string; dcNo: string; dcDate: string; courier: string; awb: string; status: string; ticket: string; project: string; column: string; binRow: string; rate: string; customerId: string; assetOwnerName: string; qty: string; recvDateAtHo: string;  customerContactName: string; customerContactNumber: string ,remark: string;};
type LastSerialNumberResponse = { lastSerialNumber: string | null; error?: string };

const today = () => {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const initialFields = (): BatchFields => ({ receivedFrom: "", systemDateRecv: today(), dcNo: "", dcDate: today(), courier: "", awb: "", status: "", ticket: "", project: "", column: "", binRow: "", rate: "", customerId: "", assetOwnerName: "", qty: "1", recvDateAtHo: today(),  customerContactName: "", customerContactNumber: "" ,  remark: "",});
const columnNames = ["ROW", "RECV_FROM", "RECV_DATE","INW_DC_NO", "INW_DC_DATE", "INW_COURIER", "INW_AWB_NO", "INW_PART_STATUS", "INW_TICKET_NO", "PART_NO", "ORDERING_PART_NO", "ITEM_NAME", "PROJECT", "PROD_TYPE", "HARDWARE_CATEGORY", "INVENTORY_CATEGORY", "DESCRIPTION", "WH_LOC", "STOCK_STATUS", "QTY", "BIN_LOC", "RATE", "SERIAL_NO", "CUSTOMER", "ASSET_OWNER", "CUSTOMER_CONTACT_NAME", "CUSTOMER_CONTACT_NUMBER", "COURIER_NAME", "COURIER_DOC_NO", "VALIDATION"];
const outwardColumnNames = new Set(["OUTW_TKT_NO", "DISP_ADD", "OTW_DC_NO", "DISP_DATE", "DISP_COURIER", "DISP_AWB_NO", "TECH_NAME", "STOCK_MOVEMENT", "REMARKS", "REMARKS_1", "REMARKS_2", "STOCK_MOVEMENT_2"]);
const inwardPreviewColumnIndexes = columnNames.flatMap((name, index) => outwardColumnNames.has(name) ? [] : [index]);

function parseOptions(value: string | undefined) {
  if (!value) return [] as string[];
  const parsed: unknown = JSON.parse(value);
  if (!Array.isArray(parsed) || !parsed.every((item) => typeof item === "string")) throw new Error("A required master list has invalid data.");
  return parsed as string[];
}

function fetchBatchContextFromPreview(result: PreviewResponse, lastSerialNumber: string | null): BatchContext {

  
  if (!result.values || typeof result.incomingRevision !== "number") throw new Error("The database response is incomplete.");
  const incoming: unknown = JSON.parse(result.values[INCOMING_STORAGE_KEY] ?? "[]");
  const warehouses: unknown = JSON.parse(result.values["aspire-erp-warehouse-columns"] ?? "[]");
  const shipments: unknown = JSON.parse(result.values["aspire-erp-outgoing-customer-hardware"] ?? "[]");
  const parts: unknown = result.parts ?? JSON.parse(result.values["aspire-erp-parts"] ?? "[]");
  const masterRecords: unknown = JSON.parse(result.values["aspire-erp-master-records"] ?? "[]");
  if (!Array.isArray(incoming)) throw new Error("Saved incoming material data has an invalid format.");
  const normalizedIncoming = incoming.map(normalizeIncomingMaterial);
  const validIncoming = normalizedIncoming.filter((item): item is IncomingMaterial => item !== null);
  if (validIncoming.length !== incoming.length) throw new Error("Saved incoming material data has an invalid format.");
  if (!Array.isArray(warehouses) || !warehouses.every(isWarehouseColumn)) {
    throw new Error("Saved warehouse column data has an invalid format.");
  }
  if (!Array.isArray(shipments) || !shipments.every((shipment) => isSerialShipment(shipment) || isOutgoingMaterial(shipment))) {
    throw new Error("Saved shipment data has an invalid format.");
  }
  const issuedSerialNumbers = shipments.flatMap((shipment) =>
    isSerialShipment(shipment)
      ? shipment.serialNumbers
      : isOutgoingMaterial(shipment)
        ? shipment.items.flatMap((item) => item.serialNumbers)
        : [],
  );
  if (!Array.isArray(parts) || !parts.every(isPart)) throw new Error("Saved Parts Master data has an invalid format.");
  if (!Array.isArray(masterRecords) || !masterRecords.every(isMasterRecord)) {
    throw new Error("Saved customer and product master data has an invalid format.");
  }
  const customers = masterRecords.filter((record): record is ContactMaster => record.kind === "customer" && record.status === "Active");
  return {
    incoming: validIncoming, revision: result.incomingRevision, warehouses, issuedSerialNumbers, parts,
    customers,
    assetOwners: parseOptions(result.values["aspire-erp-part-asset-owners"]),
    statuses: parseOptions(result.values["aspire-erp-incoming-part-statuses"]),
    projects: parseOptions(result.values["aspire-erp-project-names"]),
    lastSerialNumber,
  };
}

async function fetchLastSerialNumber(): Promise<string | null> {
  const year = String(new Date().getFullYear());
  const response = await fetch(`/api/incoming-material/last-serial-number?year=${year}`, {
    credentials: "same-origin",
    cache: "no-store",
  });
  const result = await response.json() as LastSerialNumberResponse;
  if (!response.ok) throw new Error(result.error || "The last incoming serial number could not be loaded.");
  if (result.lastSerialNumber !== null && typeof result.lastSerialNumber !== "string") {
    throw new Error("The last incoming serial-number response is invalid.");
  }
  return result.lastSerialNumber ?? null;
}

async function fetchBatchContext(): Promise<BatchContext> {
  const response = await fetch("/api/incoming-material/preview?context=1", { credentials: "same-origin", cache: "no-store" });
  const [result, lastSerialNumber] = await Promise.all([
    response.json() as Promise<PreviewResponse>,
    fetchLastSerialNumber(),
  ]);
  if (!response.ok) throw new Error(result.error || "Saved part and dropdown data could not be loaded.");
  return fetchBatchContextFromPreview(result, lastSerialNumber);
}


function serialPlan(
  rows: PreviewRow[],
  existing: IncomingMaterial[],
  lastSerialNumber: string | null,
  singleQuantity: number | null
) {
  const year = new Date().getFullYear();
  const prefix = String(year);

  let lastSeries = 0;
  const used = new Set<string>();

  const lastSerialMatch = lastSerialNumber?.match(/^(\d{4})(\d+)$/);
  if (lastSerialMatch && lastSerialMatch[1] === prefix) {
    lastSeries = Number(lastSerialMatch[2]);
  }

  for (const receipt of existing) {
    for (const serial of receipt.serialNumbers ?? []) {
      used.add(serial.toLocaleLowerCase());
    }
  }

  return rows.map((row) => {
    if (!row.part) return [] as string[];

    const quantity = singleQuantity ?? row.qty;
    const serialNumbers: string[] = [];

    for (let item = 0; item < quantity; item++) {
      let serial = "";

      do {
        lastSeries++;

        serial =
          prefix + String(lastSeries).padStart(5, "0");

      } while (used.has(serial.toLocaleLowerCase()));

      serialNumbers.push(serial);
      used.add(serial.toLocaleLowerCase());
    }

    return serialNumbers;
  });
}


function getColumnOccupancy(columnName: string, records: IncomingMaterial[], issuedSerialNumbers: string[]) {
  const sent = new Set(issuedSerialNumbers.map((serial) => serial.toLocaleLowerCase()));
  return records.reduce((count, row) => {
    const legacyColumn = row.binLoc.match(/^(.+)-\d+$/)?.[1];
    if ((row.binColumn ?? legacyColumn)?.toLocaleLowerCase() !== columnName.toLocaleLowerCase()) return count;
    return count + (row.serialNumbers ? row.serialNumbers.filter((serial) => !sent.has(serial.toLocaleLowerCase())).length : row.qty);
  }, 0);
}


export default function IncomingMaterialPage({ initialLocation }: { initialLocation: CompanyLocation }) {
  const canAdd = useErpPermission("incoming-material", "add");
  const incomingSnapshot = useSyncExternalStore(subscribeToIncoming, getIncomingSnapshot, getServerSnapshot);
  const [fields, setFields] = useState<BatchFields>(initialFields);
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<PreviewRow[]>([]);
  const [mode, setMode] = useState<"excel" | "single">("single");
  const [singlePartId, setSinglePartId] = useState("");
  const [context, setContext] = useState<BatchContext | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!error && !notice) return;
    const timeout = window.setTimeout(() => { setError(""); setNotice(""); }, 6000);
    return () => window.clearTimeout(timeout);
  }, [error, notice]);

  const saved = useMemo(() => {
    try {
      if (!incomingSnapshot || incomingSnapshot === "__aspire_erp_incoming_material_storage_unavailable__") return [] as IncomingMaterial[];
      const value: unknown = JSON.parse(incomingSnapshot);
      if (!Array.isArray(value)) return [] as IncomingMaterial[];
      const normalized = value.map(normalizeIncomingMaterial);
      return normalized.every((item) => item !== null)
        ? normalized.filter((item): item is IncomingMaterial => item !== null)
        : [] as IncomingMaterial[];
    } catch { return [] as IncomingMaterial[]; }
  }, [incomingSnapshot]);

  const quantity = Number(fields.qty);
  const serials = useMemo(() => serialPlan(rows, context?.incoming ?? [], context?.lastSerialNumber ?? null, mode === "single" ? (Number.isSafeInteger(quantity) && quantity > 0 ? quantity : 1) : null), [rows, context, quantity, mode]);

  useEffect(() => {
    if (context) return;
    let active = true;
    void fetchBatchContext()
      .then((loaded) => {
        if (!active) return;
        setContext(loaded);
        const defaultCustomer = loaded.customers.find((customer) => customer.name.trim().toLocaleLowerCase() === "signify")
          ?? loaded.customers.find((customer) => customer.name.trim().toLocaleLowerCase().includes("signify"));
        setFields((current) => ({
          ...current,
          customerId: current.customerId || defaultCustomer?.id || "",
        }));
      })
      .catch((caught: unknown) => { if (active) setError(caught instanceof Error ? caught.message : "Saved dropdown data could not be loaded."); });
    return () => { active = false; };
  }, [context]);

  function updateField(field: keyof BatchFields, value: string) {
    setFields((current) => ({ ...current, [field]: value }));
    setError("");
  }

  function updateCustomer(customerId: string) {
    setFields((current) => ({ ...current, customerId, assetOwnerName: "" }));
    setSinglePartId("");
    setRows([]);
    setFile(null);
    setNotice("");
    setError("");
  }


async function uploadWorkbook() {
  if (!canAdd) return;

  if (!file) {
    setError("Choose the .xlsx workbook first.");
    return;
  }

  if (!fields.customerId) {
    setError("Choose a customer before validating the Excel sheet.");
    return;
  }

  setIsUploading(true);
  setError("");
  setNotice("");
  setRows([]);
  setContext(null);

  try {
    const formData = new FormData();
    formData.set("file", file);

    const response = await fetch("/api/incoming-material/preview", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      body: formData,
    });

    const result = await response.json() as PreviewResponse;

    if (!response.ok) {
      throw new Error(result.error || "The workbook could not be checked.");
    }

    if (!result.rows) {
      throw new Error("The workbook preview response is incomplete.");
    }

    const lastSerialNumber = await fetchLastSerialNumber();
    const nextContext = fetchBatchContextFromPreview(result, lastSerialNumber);
    setContext(nextContext);

    const customer = nextContext.customers.find(
      (item) => item.id === fields.customerId
    );

    const customerRows: PreviewRow[] = result.rows.map((row) => {
      const belongsToCustomer = row.part && customer && (
        row.part.customerId
          ? row.part.customerId === customer.id
          : row.part.customerName.trim().toLocaleLowerCase() ===
            customer.name.trim().toLocaleLowerCase()
      );

      return {
        ...row,
        rate: Number(row.rate ?? 0),
        error: row.part && !belongsToCustomer
          ? "This Part No. is not assigned to the selected customer."
          : row.error,
      };
    });

    setRows(customerRows);

    const invalidCount = customerRows.filter(
      (row) => row.error || !row.part
    ).length;

    setNotice("");

    setError(
      invalidCount
        ? `${invalidCount} row(s) need attention. Review the highlighted rows below.`
        : ""
    );

  } catch (caught) {
    setError(
      caught instanceof Error
        ? caught.message
        : "The workbook could not be checked."
    );
  } finally {
    setIsUploading(false);
  }
}


  function chooseMode(nextMode: "excel" | "single") {
    setMode(nextMode);
    setRows([]);
    setFile(null);
    setSinglePartId("");
    setError("");
    setNotice("");
    if (nextMode === "excel") setRows([]);
  }

  function selectSinglePart(partId: string) {
    setSinglePartId(partId);
    const customer = context?.customers.find((item) => item.id === fields.customerId);
    const part = context?.parts.find((item) => item.id === partId && (item.customerId
      ? item.customerId === fields.customerId
      : item.customerName.trim().toLocaleLowerCase() === customer?.name.trim().toLocaleLowerCase()));
    const missing = part ? [
      ["Product Category", part.productCategory], ["hardware category", part.hardwareCategory],
      ["inventory category", part.inventoryCategory], ["item description", part.itemDescription],
    ].filter(([, value]) => typeof value !== "string" || !value.trim()).map(([name]) => name) : [];
    const rowError = missing.length ? `Complete ${missing.join(", ")} in Parts Master.` : "";

    setRows(part ? [{ rowNumber: 1, partNo: part.partNo, orderingPartNo: part.orderingPartNo ?? "", qty: 1, rate: Number(fields.rate) || 0,part, error: rowError }] : []);

    if (part && context?.assetOwners.includes(part.assetOwnerName)) {
      setFields((current) => ({ ...current, assetOwnerName: part.assetOwnerName }));
    }
    setNotice("");
    setError(rowError);
  }

  async function saveBatch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canAdd || isSaving) return;
    if (!context || rows.length === 0) { setError(mode === "single" ? "Choose a Part No. first." : "Upload and validate the Excel workbook first."); return; }
    if (rows.some((row) => row.error || !row.part)) { setError("Resolve all row validation errors before saving."); return; }
  
    const saveQty = Number(fields.qty);
    const binRow = Number(fields.binRow);
    const column = context.warehouses.find((item) => item.column === fields.column);
    if (!context.customers.some((item) => item.id === fields.customerId)) {
      setError("Choose a valid customer.");
      return;
    }
    if (!column) {
      setError("Choose a valid BIN_LOC column.");
      return;
    }

    const invalidFields: string[] = [];
    if (!fields.receivedFrom.trim()) invalidFields.push("Received From");
    if (!fields.systemDateRecv || !fields.recvDateAtHo) invalidFields.push("Receive Date");
    if (!fields.dcNo.trim()) invalidFields.push("Customer DC No.");
    if (!fields.dcDate) invalidFields.push("Customer DC Date");
    if (!fields.courier.trim()) invalidFields.push("Courier Name");
    if (!fields.awb.trim()) invalidFields.push("Courier Doc No.");
    if (!fields.status) invalidFields.push("INW_PART_STATUS");
    if (!fields.ticket.trim()) invalidFields.push("INW_TICKET_NO");
    if (!fields.project) invalidFields.push("PROJECT");
    if (!fields.assetOwnerName.trim()) invalidFields.push("Asset Owner");
    if (!fields.binRow.trim() || !Number.isSafeInteger(binRow) || binRow < 1 || binRow > column.rows) {
      invalidFields.push("BIN_LOC row");
    }
    if (mode === "single") {
      const rate = fields.rate.trim() ? Number(fields.rate) : Number.NaN;
      if (!Number.isFinite(rate) || rate < 0) invalidFields.push("Rate per unit");
    }
    if (mode === "excel" && rows.some((row) => !Number.isFinite(row.rate) || row.rate < 0)) {
      invalidFields.push("Excel row rate");
    }
    if (mode === "single" && (!Number.isSafeInteger(saveQty) || saveQty < 1 || saveQty > 1000)) {
      invalidFields.push("Qty");
    }
    if (mode === "excel" && rows.some((row) => !Number.isSafeInteger(row.qty) || row.qty < 1 || row.qty > 1000)) {
      invalidFields.push("Excel row quantity");
    }
    if (invalidFields.length > 0) {
      setError(`Check these receipt details: ${invalidFields.join(", ")}.`);
      return;
    }
    const now = today();
    if (fields.systemDateRecv > now || fields.dcDate > now || fields.recvDateAtHo > now) { setError("Receipt and DC dates cannot be later than today."); return; }
    if (!context.statuses.includes(fields.status) || !context.projects.includes(fields.project)) {
      setError("A selected status or project is no longer in its Master list. Upload the workbook again.");
      return;
    }
    const capacityUsed = getColumnOccupancy(column.column, context.incoming, context.issuedSerialNumbers);
    const totalQty = rows.reduce((total, row) => total + (mode === "single" ? saveQty : row.qty), 0);
    if (capacityUsed + totalQty > column.maxCapacity) {
      setError("Column " + column.column + " has room for only " + Math.max(0, column.maxCapacity - capacityUsed) + " more unit(s).");
      return;
    }

    setIsSaving(true);
    setError("");
    try {
      const additions: IncomingMaterial[] = rows.map((row, index) => {
        const part = row.part!;
        const unitRate =
          mode === "single"
            ? Number(fields.rate)
            : Number(row.rate);
        const qty =
          mode === "single"
            ? saveQty
            : row.qty;

        const totalAmount = Number((qty * unitRate).toFixed(2));

        return {
          id: createErpObjectId(),
          partId: part.id,
          partNo: part.partNo,
          customerName: part.customerName,
          assetOwnerName: fields.assetOwnerName,

          hardwareCategory: part.hardwareCategory,
          inventoryCategory: part.inventoryCategory ?? "",
          itemName: part.itemName,
          serialNumbers: serials[index],
          itemDescription: part.itemDescription,
          orderingPartNo: part.orderingPartNo ?? "",

          systemDateRecv: today(),
          recvFrom: fields.receivedFrom.trim(),
          recvDate: fields.systemDateRecv,

          inwDcNo: fields.dcNo.trim(),
          inwDcDate: fields.dcDate,
          inwCourier: fields.courier.trim(),
          inwAwbNo: fields.awb.trim(),

          inwPartStatus: fields.status,
          inwTicketNo: fields.ticket.trim(),
          project: fields.project,
          prodType: part.productCategory ?? "",

          whLoc: initialLocation,
          qty: mode === "single" ? saveQty : row.qty,
          binLoc: column.column + "-" + binRow,

          trackingType: serials[index]?.length > 0 ? "SERIALIZED" : "QUANTITY",

          unitRate: unitRate,
          totalAmount: totalAmount,

          remarks: fields.remark.trim(),

          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
      });
      await setErpValue(INCOMING_STORAGE_KEY, JSON.stringify([...additions, ...context.incoming]), context.revision);
      window.dispatchEvent(new Event(INCOMING_UPDATED_EVENT));
      setNotice("Saved " + additions.length + " item(s). Serial numbers were assigned sequentially by Part No.");
      setRows([]);
      setContext(null);
      setFile(null);
      setMode("single");
      setSinglePartId("");
      setFields(initialFields());
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The batch could not be saved. Upload the workbook again.");
    } finally {
      setIsSaving(false);
    }
  }

  const columns = context?.warehouses ?? [];
  const selectedColumn = columns.find((item) => item.column === fields.column);
  const selectedCustomer = context?.customers.find((item) => item.id === fields.customerId);
  const customerParts = selectedCustomer ? (context?.parts ?? []).filter((part) => part.customerId
    ? part.customerId === selectedCustomer.id
    : part.customerName.trim().toLocaleLowerCase() === selectedCustomer.name.trim().toLocaleLowerCase()) : [];
  const assetOwners = context?.assetOwners ?? [];
  const statuses = context?.statuses ?? [];
  const projects = context?.projects ?? [];
  const distinctValues = (values: string[]) => Array.from(new Set(values.map((value) => value.trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b));
  const courierOptions = distinctValues(saved.map((record) => record.inwCourier));
  const dcOptions = distinctValues(saved.map((record) => record.inwDcNo));
  const awbOptions = distinctValues(saved.map((record) => record.inwAwbNo));
  const ticketOptions = distinctValues(saved.map((record) => record.inwTicketNo));


  function formatSerialRange(serialNumbers: string[]) {
    if (serialNumbers.length <= 1) return serialNumbers[0] ?? "";
    return serialNumbers[0] + " – " + serialNumbers[serialNumbers.length - 1];
  }


  const previewValues = rows.map((row, index) => {
    const part = row.part;
    return [
      row.rowNumber, fields.receivedFrom, fields.recvDateAtHo, fields.dcNo, fields.dcDate, fields.courier, fields.awb, fields.status, fields.ticket,
      part?.partNo ?? row.partNo, part?.orderingPartNo ?? row.orderingPartNo, part?.itemName ?? "", fields.project, part?.productCategory ?? "",
      part?.hardwareCategory ?? "", part?.inventoryCategory ?? "", part?.itemDescription ?? "", initialLocation, part ? "IN_STOCK" : "",
      part ? (mode === "single" ? fields.qty : row.qty) : row.qty || "", selectedColumn && fields.binRow ? selectedColumn.column + "-" + fields.binRow : "",
      mode === "excel" ? row.rate : fields.rate, 
      formatSerialRange(serials[index]),
      selectedCustomer?.name ?? "", fields.assetOwnerName,
      fields.customerContactName, fields.customerContactNumber,
      fields.courier, fields.awb, row.error || "Ready",
    ];
  });
  return (
    <main className="dashboard-shell">
      <aside className="sidebar">
        <Link href="/" className="sidebar-brand" aria-label="Aspire ERP home"><Image src="/aspire-logo.png" alt="Aspire Infocom Technology" width={768} height={768} className="sidebar-logo" priority /></Link>
        <div className="workspace-switcher"><span className="workspace-avatar">A</span><span className="workspace-name"><b>Aspire Infocom</b><small>Enterprise workspace</small></span><span className="workspace-chevron" aria-hidden="true">⌄</span></div>
        <span className="sidebar-section-label">WORKSPACE</span>
        <nav className="sidebar-nav" aria-label="Main navigation">
          <details className="sidebar-nav-group"><summary className="nav-item" data-label="Master"><span className="nav-icon" aria-hidden="true">▦</span>Master<span className="nav-group-chevron" aria-hidden="true">⌄</span></summary><div className="sidebar-subnav" aria-label="Master submenu"><Link className="nav-subitem" href="/masters/resources">Add Resource</Link><Link className="nav-subitem" href="/masters/customers">Add Customer</Link><Link className="nav-subitem" href="/masters/parts">Parts</Link><Link className="nav-subitem" href="/masters/product-categories">Product Category</Link><Link className="nav-subitem" href="/masters/project-names">Project Name</Link><Link className="nav-subitem" href="/masters/part-numbers">Part No.</Link><Link className="nav-subitem" href="/masters/order-part-numbers">Order Part No.</Link><Link className="nav-subitem" href="/masters/warehouse-columns">Warehouse Columns</Link><Link className="nav-subitem" href="/masters/incoming-part-statuses">Incoming Part Status</Link></div></details>
          <details className="sidebar-nav-group" open><summary className="nav-item active" data-label="Inword" aria-current="page"><span className="nav-icon" aria-hidden="true">▤</span>Inword<span className="nav-group-chevron" aria-hidden="true">⌄</span></summary><div className="sidebar-subnav" aria-label="Inword submenu"><Link className="nav-subitem active" href="/incoming-material" aria-current="page">Add Incoming Material</Link></div></details>
          <details className="sidebar-nav-group"><summary className="nav-item" data-label="Outword"><span className="nav-icon" aria-hidden="true">▧</span>Outword<span className="nav-group-chevron" aria-hidden="true">⌄</span></summary><div className="sidebar-subnav" aria-label="Outword submenu"><Link className="nav-subitem" href="/outgoing-customer-hardware">Outgoing customer hardware</Link></div></details>
          <details className="sidebar-nav-group"><summary className="nav-item" data-label="MIS"><span className="nav-icon" aria-hidden="true">▥</span>MIS<span className="nav-group-chevron" aria-hidden="true">⌄</span></summary><div className="sidebar-subnav" aria-label="MIS submenu"><Link className="nav-subitem" href="/reports">Report</Link></div></details>
        </nav>
      </aside>
      <section className="dashboard-main">
        <header className="topbar"><div className="breadcrumb"><span>Workspace</span><span>/</span><span>Inword</span><span>/</span><b>Incoming Material</b></div><div className="topbar-actions"><span className="topbar-avatar">AK</span></div></header>
        <div className="dashboard-content incoming-material-content incoming-material-workspace">
          <div className="incoming-page-titlebar"><h1>Incoming Material</h1><div className="incoming-mode-panel" role="radiogroup" aria-label="Will you upload an Excel sheet?"><span className="incoming-mode-question">Will you upload an Excel sheet?</span><label><input type="radio" name="incoming-entry-mode" value="excel" checked={mode === "excel"} onChange={() => { void chooseMode("excel"); }} /> Yes</label><label><input type="radio" name="incoming-entry-mode" value="single" checked={mode === "single"} onChange={() => { void chooseMode("single"); }} /> No</label>{mode === "excel" && <a className="incoming-template-link" href="/api/incoming-material/preview">Download template</a>}</div><span className="incoming-saved-count">{saved.length} saved item(s)</span></div>
          {(error || notice) && <div className={`incoming-side-alert${error ? " is-error" : " is-success"}`} role={error ? "alert" : "status"}>{error || notice}</div>}
          <form className={`incoming-batch-form${mode === "excel" && rows.length > 0 ? " incoming-has-preview" : ""}`} onSubmit={(event) => { void saveBatch(event); }}>
            <section className={`incoming-common-panel${mode === "excel" && rows.length > 0 ? " incoming-has-preview" : ""}`} aria-label="Shared inward details">
              <div className="incoming-common-grid">
                <label><span>Customer *</span><select value={fields.customerId} onChange={(event) => updateCustomer(event.target.value)} disabled={!context}><option value="">{context ? "Select customer" : "Loading customers…"}</option>{(context?.customers ?? []).map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}</select></label>
                {mode === "single" ? <>
                  <label><span>Part No. *</span><select value={singlePartId} onChange={(event) => selectSinglePart(event.target.value)} disabled={!fields.customerId || !context || isUploading}><option value="">{!fields.customerId ? "Select customer first" : isUploading ? "Loading…" : "Select Part No."}</option>{customerParts.map((part) => <option key={part.id} value={part.id}>{part.partNo}</option>)}</select></label>
                  <label><span>Ordering Part No.</span><input value={rows[0]?.part?.orderingPartNo ?? ""} readOnly placeholder="Filled from Parts Master" /></label>
                  <label><span>Item Name</span><input value={rows[0]?.part?.itemName ?? ""} readOnly placeholder="Filled from Part No." /></label>
                  <label><span>Item / Description</span><input value={rows[0]?.part?.itemDescription ?? ""} readOnly placeholder="Filled from Part No." /></label>
                </> : null}
                <label><span>Asset Owner *</span><select value={fields.assetOwnerName} onChange={(event) => updateField("assetOwnerName", event.target.value)} disabled={!context}><option value="">Select asset owner</option>{assetOwners.map((owner) => <option key={owner}>{owner}</option>)}</select></label>
                <label><span>PROJECT *</span><select value={fields.project} onChange={(event) => updateField("project", event.target.value)} disabled={!context}><option value="">{context ? "Select project" : "Choose entry method first"}</option>{projects.map((item) => <option key={item}>{item}</option>)}</select></label>
                {mode === "single" && <label><span>Qty *</span><input type="number" min="1" max="1000" step="1" value={fields.qty} onChange={(event) => updateField("qty", event.target.value)} /></label>}
                <label><span>Received From *</span>
                <input
                  value={fields.receivedFrom}
                  onChange={(event) =>
                    updateField("receivedFrom", event.target.value)
                  }
                  maxLength={150}
                  placeholder="Enter received from"
                />
              </label>
                <label><span>Receive Date</span><input type="date" value={fields.recvDateAtHo} max={today()} onChange={(event) => updateField("recvDateAtHo", event.target.value)} /></label>
                <label><span>Customer DC No. *</span><input list="incoming-dc-numbers" value={fields.dcNo} onChange={(event) => updateField("dcNo", event.target.value)} maxLength={80} /><datalist id="incoming-dc-numbers">{dcOptions.map((item) => <option key={item} value={item} />)}</datalist></label>
                <label><span>Customer DC Date *</span><input type="date" value={fields.dcDate} max={today()} onChange={(event) => updateField("dcDate", event.target.value)} /></label>
                
                {/* <label><span>DC Address Line 1</span><input value={fields.dcAddressLine1} onChange={(event) => updateField("dcAddressLine1", event.target.value)} maxLength={150} /></label>
                <label><span>DC Address Line 2</span><input value={fields.dcAddressLine2} onChange={(event) => updateField("dcAddressLine2", event.target.value)} maxLength={150} /></label>
                <label><span>DC Address Line 3</span><input value={fields.dcAddressLine3} onChange={(event) => updateField("dcAddressLine3", event.target.value)} maxLength={150} /></label> */}
                {/* <label><span>Customer DC Pincode *</span><input inputMode="numeric" value={fields.customerDcPincode} onChange={(event) => updateField("customerDcPincode", event.target.value.replace(/\D/g, "").slice(0, 6))} maxLength={6} pattern="\d{6}" /></label> */}
                {/* <label><span>City *</span><input value={fields.city} onChange={(event) => updateField("city", event.target.value)} maxLength={100} /></label>
                <label><span>State *</span><select value={fields.state} onChange={(event) => updateField("state", event.target.value)}><option value="">Select state</option>{indianStates.map((state) => <option key={state}>{state}</option>)}</select></label> */}
                <label><span>Customer Contact Name</span><input value={fields.customerContactName} onChange={(event) => updateField("customerContactName", event.target.value)} maxLength={100} /></label>
                <label><span>Customer Contact Number</span><input type="tel" value={fields.customerContactNumber} onChange={(event) => updateField("customerContactNumber", event.target.value)} maxLength={20} /></label>
                <label><span>Courier Name *</span><input list="incoming-couriers" value={fields.courier} onChange={(event) => updateField("courier", event.target.value)} maxLength={100} /><datalist id="incoming-couriers">{courierOptions.map((item) => <option key={item} value={item} />)}</datalist></label>
                <label><span>Courier Doc No. *</span><input list="incoming-awb-numbers" value={fields.awb} onChange={(event) => updateField("awb", event.target.value)} maxLength={80} /><datalist id="incoming-awb-numbers">{awbOptions.map((item) => <option key={item} value={item} />)}</datalist></label>
                <label><span>INW_PART_STATUS *</span><select value={fields.status} onChange={(event) => updateField("status", event.target.value)} disabled={!context}><option value="">{context ? "Select status" : "Choose entry method first"}</option>{statuses.map((item) => <option key={item}>{item}</option>)}</select></label>
                <label><span>INW_TICKET_NO *</span><input list="incoming-ticket-numbers" value={fields.ticket} onChange={(event) => updateField("ticket", event.target.value)} maxLength={80} /><datalist id="incoming-ticket-numbers">{ticketOptions.map((item) => <option key={item} value={item} />)}</datalist></label>
                <label><span>BIN_LOC column *</span><select value={fields.column} onChange={(event) => updateField("column", event.target.value)} disabled={!context}><option value="">Select column</option>{columns.map((item) => <option key={item.id} value={item.column}>{item.column}</option>)}</select></label>
                <label><span>BIN_LOC row *</span><select value={fields.binRow} onChange={(event) => updateField("binRow", event.target.value)} disabled={!selectedColumn}><option value="">Select row</option>{selectedColumn && Array.from({ length: selectedColumn.rows }, (_, index) => String(index + 1)).map((item) => <option key={item}>{item}</option>)}</select></label>
                
                {mode === "single" && (
                  <label>
                    <span>(₹) RATE/PER UNIT  *</span>
                    <div className="incoming-currency-input">
                      <span aria-hidden="true">₹</span>
                      <input type="number" min="0" step="0.01" inputMode="decimal" value={fields.rate}
                        onChange={(event) => updateField("rate", event.target.value)}
                        aria-label="Rate in Indian rupees"
                      />
                    </div>
                  </label>
                )}
                
                <label>
                <span>Remark</span>
                <input
                  value={fields.remark}
                  onChange={(event) =>
                    updateField("remark", event.target.value)
                  }
                  maxLength={1000}
                  placeholder="Enter remarks"
                />
              </label>
                {mode === "excel" && <label className="incoming-file-field"><span>Upload Excel sheet</span><input type="file" accept=".xlsx" aria-label="Choose Excel workbook" onChange={(event) => { setFile(event.target.files?.[0] ?? null); setRows([]); setNotice(""); setError(""); }} /></label>}
              </div>
              
              <div className={`incoming-workflow-toolbar${mode === "excel" ? " incoming-excel-actions" : ""}`}>
                {mode === "excel" && <button type="button" className="account-action income-action" onClick={() => { void uploadWorkbook(); }} disabled={!canAdd || isUploading || !file}>{isUploading ? "Validating…" : "Validate"}</button>}
                <button type="submit" className="save-entry" disabled={!canAdd || isSaving || isUploading || rows.length === 0 || rows.some((row) => row.error || !row.part)}>{isSaving ? "Saving…" : mode === "single" ? "Save item" : "Save batch"}</button>
              </div>
              {mode === "excel" && rows.length > 0 && <>
                <div className="incoming-preview-status">{rows.length} item(s) · {rows.filter((row) => row.error).length} error(s)</div>
                <div className="incoming-preview-scroll"><table className="incoming-preview-table"><thead><tr>{inwardPreviewColumnIndexes.map((columnIndex) => <th key={columnNames[columnIndex]}>{columnNames[columnIndex]}</th>)}</tr></thead><tbody>{previewValues.map((values, index) => <tr key={rows[index].rowNumber} className={rows[index].error ? "incoming-row-invalid" : ""}>{inwardPreviewColumnIndexes.map((columnIndex) => <td key={columnIndex}>{values[columnIndex] || "—"}</td>)}</tr>)}</tbody></table></div>
              </>}
              
            </section>
          </form>
          <footer className="dashboard-footer"><span>© 2026 Aspire Infocom Technology</span><span>All systems operational <i /></span></footer>
        </div>
      </section>
    </main>
  );
}

import { strToU8, zipSync } from "fflate";
import { readSheet, type CellValue } from "read-excel-file/node";
import { NextResponse } from "next/server";
import { hasUserPermission } from "@/constants/module-permissions";
import { AuthConfigurationError } from "@/lib/auth/auth";
import { getErpAccess } from "@/lib/server/erp-access";
import { canReadErpKey } from "@/lib/server/erp-permissions";
import { getDatabase } from "@/lib/server/mongodb";
import { readEntityTables } from "@/lib/server/erp-entity-storage";
import { isPart, type Part } from "@/features/incoming-material/models/incoming-material";
import { GLOBAL_ERP_STORAGE_KEYS, type ErpStorageKey } from "@/lib/utils/erp-storage";

export const runtime = "nodejs";

const maximumFileBytes = 8 * 1024 * 1024;
const maximumRows = 2000;
const globalStorageKeys = new Set<string>(GLOBAL_ERP_STORAGE_KEYS);

function getStorageScope(key: ErpStorageKey, location: string) {
  return globalStorageKeys.has(key) ? "global" : location;
}

function normalizeHeader(value: string) {
  return value.toLocaleLowerCase().replace(/[^a-z0-9]/g, "");
}

function getCellText(value: CellValue | null | undefined) {
  if (value === null || value === undefined) return "";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value).trim();
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return "";
}

function findMatchingPart(parts: Part[], partNo: string, orderingPartNo: string) {
  let candidates = parts;
  if (partNo) {
    const normalizedPartNo = partNo.toLocaleLowerCase();
    candidates = candidates.filter((part) => part.partNo.trim().toLocaleLowerCase() === normalizedPartNo);
  }
  if (orderingPartNo) {
    const normalizedOrderingPartNo = orderingPartNo.toLocaleLowerCase();
    candidates = candidates.filter((part) => (part.orderingPartNo ?? "").trim().toLocaleLowerCase() === normalizedOrderingPartNo);
  }
  return candidates;
}

export async function GET(request: Request) {
  try {
    const access = await getErpAccess();
    if ("response" in access) return access.response;
    const isContextRequest = new URL(request.url).searchParams.get("context") === "1";
    const canViewIncoming = hasUserPermission(access.user.role, access.user.permissions, "incoming-material", "view");
    const canViewOutgoing = hasUserPermission(access.user.role, access.user.permissions, "outgoing-customer-hardware", "view");
    if ((!isContextRequest && !canViewIncoming) || (isContextRequest && !canViewIncoming && !canViewOutgoing)) {
      return NextResponse.json({ error: "You do not have permission to download this template." }, { status: 403 });
    }

    if (isContextRequest) {
      const partsKey: ErpStorageKey = "aspire-erp-parts";
      const database = await getDatabase();
      const keys = [
        "aspire-erp-incoming-material",
        "aspire-erp-incoming-part-statuses",
        "aspire-erp-warehouse-columns",
        "aspire-erp-project-names",
        partsKey,
        "aspire-erp-master-records",
        "aspire-erp-part-asset-owners",
        "aspire-erp-outgoing-customer-hardware",
      ] as const;
      const values: Record<string, string> = {};
      const readableKeys = keys.filter((key) => canReadErpKey(access.user, key));
      const savedValues = await Promise.all(readableKeys.map((key) => readEntityTables(database, getStorageScope(key, access.location), key)));
      readableKeys.forEach((key, index) => { values[key] = savedValues[index]; });
      const revisionCollection = database.collection<{ scope: string; key: ErpStorageKey; revision: number }>("erp_data_revisions");
      const revisionState = await revisionCollection.findOne({ scope: access.location, key: "aspire-erp-incoming-material" });
      const legacyRevisionState = revisionState ? null : await database
        .collection<{ scope: string; key: ErpStorageKey; revision?: number }>("erp_data")
        .findOne({ scope: access.location, key: "aspire-erp-incoming-material" });
      const legacyRevision = legacyRevisionState?.revision;
      const incomingRevision = revisionState?.revision
        ?? (typeof legacyRevision === "number" && Number.isSafeInteger(legacyRevision) && legacyRevision >= 0
          ? legacyRevision
          : 0);
      return NextResponse.json({ values, incomingRevision }, { headers: { "Cache-Control": "no-store" } });
    }

    const parts = {
      "[Content_Types].xml": strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'),
      "_rels/.rels": strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'),
      "xl/workbook.xml": strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Incoming Material" sheetId="1" r:id="rId1"/></sheets></workbook>'),
      "xl/_rels/workbook.xml.rels": strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'),
      "xl/worksheets/sheet1.xml": strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<sheetData>' +
      '<row r="1">' +
      '<c r="A1" t="inlineStr"><is><t>Part No.</t></is></c>' +
      '<c r="B1" t="inlineStr"><is><t>Ordering Part No.</t></is></c>' +
      '<c r="C1" t="inlineStr"><is><t>Qty</t></is></c>' +
      '<c r="D1" t="inlineStr"><is><t>per unit price</t></is></c>' +
      '</row>' +
      '<row r="2">' +
      '<c r="A2" t="inlineStr"><is><t></t></is></c>' +
      '<c r="B2" t="inlineStr"><is><t></t></is></c>' +
      '<c r="C2"><v>1</v></c>' +
      '<c r="D2"><v>0</v></c>' +
      '</row>' +
      '</sheetData>' +
      '</worksheet>'
),
    };
    const output = zipSync(parts);
    return new NextResponse(output, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": "attachment; filename=aspire-incoming-material-template.xlsx",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    if (error instanceof AuthConfigurationError) return NextResponse.json({ error: error.message }, { status: 503 });
    return NextResponse.json({ error: "The Excel template is temporarily unavailable." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  try {
    const access = await getErpAccess();
    if ("response" in access) return access.response;
    if (!hasUserPermission(access.user.role, access.user.permissions, "incoming-material", "add")) {
      return NextResponse.json({ error: "You do not have permission to add incoming material." }, { status: 403 });
    }
    const partsKey: ErpStorageKey = "aspire-erp-parts";
    if (!canReadErpKey(access.user, partsKey)) {
      return NextResponse.json({ error: "You do not have permission to read the Parts Master." }, { status: 403 });
    }

    const body = await request.formData();
    const upload = body.get("file");
    if (!(upload instanceof File) || upload.size === 0 || upload.size > maximumFileBytes
      || !upload.name.toLocaleLowerCase().endsWith(".xlsx")) {
      return NextResponse.json({ error: "Upload a non-empty .xlsx file smaller than 8 MB." }, { status: 400 });
    }

    const sheet = await readSheet(await upload.arrayBuffer());
    if (sheet.length < 2) {
      return NextResponse.json({ error: "The Excel file needs a header row and at least one part row." }, { status: 400 });
    }
    const headers = new Map<string, number>();
    (sheet[0] ?? []).forEach((value, columnIndex) => {
      const header = normalizeHeader(getCellText(value));
      if (header) headers.set(header, columnIndex);
    });
    const partNoColumn = headers.get("partno") ?? headers.get("partnumber");
    const orderingPartNoColumn = headers.get("orderingpartno") ?? headers.get("orderpartno");
    const qtyColumn = headers.get("qty") ?? headers.get("quantity");
    const rateColumn = headers.get("rate");
    if (partNoColumn === undefined || orderingPartNoColumn === undefined || qtyColumn === undefined) {
      return NextResponse.json({ error: "The Excel header must include Part No., Ordering Part No., and Qty." }, { status: 400 });
    }

    const database = await getDatabase();
    const partsValue = await readEntityTables(database, access.location, partsKey);
    const parts: unknown = JSON.parse(partsValue);
    if (!Array.isArray(parts) || !parts.every(isPart)) {
      return NextResponse.json({ error: "The saved Parts Master has invalid data. Fix it before importing." }, { status: 503 });
    }

    const rows: { rowNumber: number; partNo: string; orderingPartNo: string; qty: number;rate: number; part: Part | null; error: string }[] = [];
    for (let rowIndex = 1; rowIndex < sheet.length; rowIndex += 1) {
      const excelRow = sheet[rowIndex] ?? [];
      const rowNumber = rowIndex + 1;
      const partNo = getCellText(excelRow[partNoColumn]);
      const orderingPartNo = getCellText(excelRow[orderingPartNoColumn]);
      const qtyText = getCellText(excelRow[qtyColumn]);
    const rateText = rateColumn !== undefined
        ? getCellText(excelRow[rateColumn])
        : "";

      const rate = Number(rateText);

      const rateError =
        rateText.trim() === "" || !Number.isFinite(rate) || rate < 0
          ? "RATE must be a valid number."
          : "";
      if (!partNo && !orderingPartNo && !qtyText && !rateText) continue;
      const qty = /^\d+$/.test(qtyText) ? Number(qtyText) : 0;
      if (rows.length >= maximumRows) {
        return NextResponse.json({ error: `An Excel import cannot exceed ${maximumRows} part rows.` }, { status: 413 });
      }
      const qtyError = !Number.isSafeInteger(qty) || qty < 1 || qty > 1000 ? "Qty must be a whole number from 1 to 1000." : "";
     if (!partNo || !orderingPartNo || qtyError || rateError) {
        rows.push({ rowNumber, partNo, orderingPartNo, qty,rate, part: null, error: [!partNo || !orderingPartNo ? "Part No. and Ordering Part No. are required." : "", qtyError,rateError].filter(Boolean).join(" ") });
        continue;
      }
      const matches = findMatchingPart(parts, partNo, orderingPartNo);
      if (matches.length === 0) {
        rows.push({ rowNumber, partNo, orderingPartNo, qty,rate, part: null, error: "No saved part matches both numbers." });
      } else if (matches.length > 1) {
        rows.push({ rowNumber, partNo, orderingPartNo, qty,rate, part: null, error: "These numbers match more than one part. Make the Part No. unique in Parts Master." });
      } else {
        const part = matches[0];
        const missing = [
          ["Product Category", part.productCategory],
          ["hardware category", part.hardwareCategory],
          ["inventory category", part.inventoryCategory],
          ["item description", part.itemDescription],
        ].filter(([, value]) => typeof value !== "string" || !value.trim()).map(([name]) => name);
        rows.push({
          rowNumber,
          partNo: part.partNo,
          orderingPartNo: part.orderingPartNo ?? "",
          qty,
          rate,
          part,
          error: missing.length ? `Complete ${missing.join(", ")} in Parts Master.` : "",
        });
      }
    }
    if (rows.length === 0) return NextResponse.json({ error: "The Excel file contains no part rows." }, { status: 400 });

    const keys = [
      "aspire-erp-incoming-material",
      "aspire-erp-incoming-part-statuses",
      "aspire-erp-warehouse-columns",
      "aspire-erp-project-names",
      "aspire-erp-master-records",
      "aspire-erp-part-asset-owners",
    ] as const;
    const values: Record<string, string> = {};
    const readableKeys = keys.filter((key) => canReadErpKey(access.user, key));
    const savedValues = await Promise.all(readableKeys.map((key) => readEntityTables(database, getStorageScope(key, access.location), key)));
    readableKeys.forEach((key, index) => { values[key] = savedValues[index]; });
    const revisionCollection = database.collection<{ scope: string; key: ErpStorageKey; revision: number }>("erp_data_revisions");
    const revisionState = await revisionCollection.findOne({ scope: access.location, key: "aspire-erp-incoming-material" });

    return NextResponse.json({
      rows,
      parts,
      values,
      incomingRevision: revisionState?.revision ?? 0,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthConfigurationError) return NextResponse.json({ error: error.message }, { status: 503 });
    console.error("Incoming material Excel file could not be validated.");
    return NextResponse.json({ error: "The Excel file could not be validated. Check the workbook and try again." }, { status: 400 });
  }
}

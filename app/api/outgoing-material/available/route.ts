
import { NextResponse } from "next/server";
import { hasUserPermission } from "@/constants/module-permissions";
import { AuthConfigurationError } from "@/lib/auth/auth";
import { getErpAccess } from "@/lib/server/erp-access";
import { getDatabase } from "@/lib/server/mongodb";
import { readEntityTables } from "@/lib/server/erp-entity-storage";
import { normalizeIncomingMaterial, type IncomingMaterial } from "@/features/incoming-material/models/incoming-material";
import type { ErpStorageKey } from "@/lib/utils/erp-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const INCOMING_KEY: ErpStorageKey = "aspire-erp-incoming-material";
const OUTGOING_KEY: ErpStorageKey = "aspire-erp-outgoing-customer-hardware";

type RecordData = Record<string, unknown>;

function isRecord(value: unknown): value is RecordData {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getText(value: unknown): string {
  if (typeof value === "string" || typeof value === "number") {
    return String(value).trim();
  }

  return "";
}

function getArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

// Read serial numbers from incoming or outgoing records.
function getSerialNumbers(record: RecordData): string[] {
  const serialValues = [
    ...getArray(record.serialNumbers),
    ...getArray(record.items).flatMap((item) =>
      isRecord(item) ? getArray(item.serialNumbers) : []
    ),
  ];

  return serialValues
    .map((item) => {
      if (typeof item === "string" || typeof item === "number") {
        return String(item).trim();
      }

      if (isRecord(item)) {
        return getText(
          item.serialNumber ?? item.serialNo ?? item.serial
        );
      }

      return "";
    })
    .filter(Boolean);
}

// Represent each available serial as an incoming-material record.
function getIncomingItems(record: IncomingMaterial): IncomingMaterial[] {
  const serialNumbers = record.serialNumbers ?? [];

  const stockStatus = getText("stockStatus" in record ? record.stockStatus : undefined).toUpperCase();

  // Do not include records that are not in stock.
  if (stockStatus && stockStatus !== "IN_STOCK") {
    return [];
  }

  return serialNumbers.map((serialNumber) => ({
    ...record,
    serialNumbers: [serialNumber],
  }));
}

function getSearchableValues(record: RecordData): string[] {
  const values = Object.values(record).flatMap((value) => {
    if (
      typeof value === "string" ||
      typeof value === "number"
    ) {
      return [String(value).toLocaleLowerCase()];
    }

    return [];
  });

  return [...values, ...getSerialNumbers(record).map((serialNumber) => serialNumber.toLocaleLowerCase())];
}

export async function GET(request: Request) {
  try {
    const access = await getErpAccess();

    if ("response" in access) {
      return access.response;
    }

    if (
      !hasUserPermission(
        access.user.role,
        access.user.permissions,
        "outgoing-customer-hardware",
        "view"
      )
    ) {
      return NextResponse.json(
        {
          error: "You do not have permission to view available inventory.",
        },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);

    const page = Math.max(
      1,
      Number.parseInt(searchParams.get("page") ?? "1", 10) || 1
    );

    const limit = Math.min(
      100,
      Math.max(
        1,
        Number.parseInt(searchParams.get("limit") ?? "25", 10) || 25
      )
    );

    const search = (
      searchParams.get("search") ?? ""
    ).trim().toLocaleLowerCase();

    const partNoFilter = (
      searchParams.get("partNo") ?? ""
    ).trim().toLocaleLowerCase();

    const database = await getDatabase();

    const [incomingValue, outgoingValue] = await Promise.all([
      readEntityTables(database, access.location, INCOMING_KEY),
      readEntityTables(database, access.location, OUTGOING_KEY),
    ]);

    const incomingData: unknown = JSON.parse(incomingValue || "[]");
    const outgoingData: unknown = JSON.parse(outgoingValue || "[]");

    if (
      !Array.isArray(incomingData) ||
      !incomingData.every(isRecord)
    ) {
      return NextResponse.json(
        { error: "Incoming material data has an invalid format." },
        { status: 503 }
      );
    }

    if (
      !Array.isArray(outgoingData) ||
      !outgoingData.every(isRecord)
    ) {
      return NextResponse.json(
        { error: "Outgoing material data has an invalid format." },
        { status: 503 }
      );
    }

    const incomingRecords = incomingData.map(normalizeIncomingMaterial);
    if (!incomingRecords.every((record): record is IncomingMaterial => record !== null)) {
      return NextResponse.json(
        { error: "Incoming material data has an invalid format." },
        { status: 503 }
      );
    }

    // 1. Collect serial numbers that have already been issued.
    const issuedSerialNumbers = new Set<string>();

    for (const record of outgoingData) {
      for (const serialNumber of getSerialNumbers(record)) {
        issuedSerialNumbers.add(
          serialNumber.toLocaleLowerCase()
        );
      }
    }

    // 2. Expand incoming records into individual serial-number rows.
    const inventory = incomingRecords.flatMap((record) =>
      getIncomingItems(record)
    );

    // 3. Exclude serial numbers already issued.
    const availableItems = inventory.filter((item) => {
      const serialNumber = item.serialNumbers?.[0] ?? "";

      return (
        serialNumber &&
        !issuedSerialNumbers.has(serialNumber.toLocaleLowerCase())
      );
    });

    // 4. Apply Part No. and general search filters.
    const filteredItems = availableItems.filter((item) => {
      const itemPartNo = getText(item.partNo).toLocaleLowerCase();

      if (
        partNoFilter &&
        !itemPartNo.includes(partNoFilter)
      ) {
        return false;
      }

      if (!search) {
        return true;
      }

      return getSearchableValues(item).some((value) =>
        value.includes(search)
      );
    });

    // 5. Sort by Part No. and serial number.
    filteredItems.sort((a, b) => {
      const partCompare = getText(a.partNo).localeCompare(
        getText(b.partNo)
      );

      if (partCompare !== 0) {
        return partCompare;
      }

      return (a.serialNumbers?.[0] ?? "").localeCompare(
        b.serialNumbers?.[0] ?? "",
        undefined,
        { numeric: true, sensitivity: "base" }
      );
    });

    // 6. Pagination.
    const totalItems = filteredItems.length;
    const totalPages = Math.ceil(totalItems / limit);
    const startIndex = (page - 1) * limit;

    const items = filteredItems.slice(
      startIndex,
      startIndex + limit
    );

    return NextResponse.json(
      {
        success: true,
        items,
        pagination: {
          page,
          limit,
          totalItems,
          totalPages,
          hasNextPage: page < totalPages,
          hasPreviousPage: page > 1,
        },
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    if (error instanceof AuthConfigurationError) {
      return NextResponse.json(
        { error: error.message },
        { status: 503 }
      );
    }

    console.error(
      "Available outgoing inventory could not be loaded:",
      error
    );

    return NextResponse.json(
      { error: "Unable to load available inventory." },
      { status: 500 }
    );
  }
}

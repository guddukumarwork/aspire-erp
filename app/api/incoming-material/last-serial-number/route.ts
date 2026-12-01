import { NextResponse } from "next/server";
import { hasUserPermission } from "@/constants/module-permissions";
import { AuthConfigurationError } from "@/lib/auth/auth";
import { getErpAccess } from "@/lib/server/erp-access";
import { canReadErpKey } from "@/lib/server/erp-permissions";
import { getDatabase } from "@/lib/server/mongodb";
import { readEntityTables } from "@/lib/server/erp-entity-storage";
import type { ErpStorageKey } from "@/lib/utils/erp-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const INCOMING_KEY: ErpStorageKey = "aspire-erp-incoming-material";

type RecordData = Record<string, unknown>;

function isRecord(value: unknown): value is RecordData {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getSerialNumber(value: unknown): string {
  if (typeof value === "string" || typeof value === "number") {
    return String(value).trim();
  }

  if (isRecord(value)) {
    const serial = value.serialNumber ?? value.serialNo ?? value.serial;
    return typeof serial === "string" || typeof serial === "number"
      ? String(serial).trim()
      : "";
  }

  return "";
}

export async function GET(request: Request) {
  try {
    const access = await getErpAccess();
    if ("response" in access) return access.response;
    if (!hasUserPermission(access.user.role, access.user.permissions, "incoming-material", "view")
      || !canReadErpKey(access.user, INCOMING_KEY)) {
      return NextResponse.json({ error: "You do not have permission to read incoming material." }, { status: 403 });
    }

    const yearText = new URL(request.url).searchParams.get("year");
    if (!yearText || !/^\d{4}$/.test(yearText)) {
      return NextResponse.json({ error: "A valid four-digit serial year is required." }, { status: 400 });
    }

    const database = await getDatabase();
    const incomingValue = await readEntityTables(database, access.location, INCOMING_KEY);
    const incoming: unknown = JSON.parse(incomingValue);
    if (!Array.isArray(incoming) || !incoming.every(isRecord)) {
      return NextResponse.json({ error: "Incoming material data has an invalid format." }, { status: 503 });
    }

    let lastSeries = 0;
    let lastSerialNumber: string | null = null;
    for (const record of incoming) {
      if (record.serialNumbers === undefined || record.serialNumbers === null) continue;
      if (!Array.isArray(record.serialNumbers)) {
        return NextResponse.json({ error: "Incoming material serial-number data has an invalid format." }, { status: 503 });
      }

      for (const value of record.serialNumbers) {
        const serialNumber = getSerialNumber(value);
        const match = serialNumber.match(/^(\d{4})(\d+)$/);
        if (!match || match[1] !== yearText) continue;

        const series = Number(match[2]);
        if (Number.isSafeInteger(series) && series > lastSeries) {
          lastSeries = series;
          lastSerialNumber = serialNumber;
        }
      }
    }

    return NextResponse.json({ lastSerialNumber }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthConfigurationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }

    console.error("The last incoming serial number could not be loaded:", error);
    return NextResponse.json({ error: "The last incoming serial number is temporarily unavailable." }, { status: 503 });
  }
}

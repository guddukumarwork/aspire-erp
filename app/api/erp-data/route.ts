import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ERP_STORAGE_KEYS } from "@/lib/erp-storage";
import { AuthConfigurationError, SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/server/auth";
import { getDatabase } from "@/lib/server/mongodb";

export const runtime = "nodejs";

const maximumValueLength = 2_000_000;
const storageKeySet = new Set(ERP_STORAGE_KEYS);

type ErpStateDocument = {
  _id: string;
  value: string;
  updatedAt: Date;
};

async function isAuthenticated() {
  const cookieStore = await cookies();
  return verifySessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);
}

function databaseUnavailable() {
  return NextResponse.json(
    { error: "The ERP database is unavailable. Check the server database configuration and MongoDB network access." },
    { status: 503 },
  );
}

export async function GET() {
  try {
    if (!await isAuthenticated()) {
      return NextResponse.json({ error: "Your session has expired. Sign in again." }, { status: 401 });
    }

    const database = await getDatabase();
    const documents = await database.collection<ErpStateDocument>("erp_state")
      .find({ _id: { $in: ERP_STORAGE_KEYS } })
      .toArray();
    const values = Object.fromEntries(documents.map(({ _id, value }) => [_id, value]));
    return NextResponse.json({ values }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthConfigurationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("ERP database read failed.");
    return databaseUnavailable();
  }
}

export async function PUT(request: Request) {
  try {
    if (!await isAuthenticated()) {
      return NextResponse.json({ error: "Your session has expired. Sign in again." }, { status: 401 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "The database update payload is invalid." }, { status: 400 });
    }

    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "The database update payload is invalid." }, { status: 400 });
    }

    const update = body as { key?: unknown; value?: unknown; createOnly?: unknown };
    if (typeof update.key !== "string"
      || !storageKeySet.has(update.key)
      || typeof update.value !== "string"
      || update.value.length > maximumValueLength
      || (update.createOnly !== undefined && typeof update.createOnly !== "boolean")) {
      return NextResponse.json({ error: "The database update is invalid or exceeds the allowed size." }, { status: 400 });
    }

    const database = await getDatabase();
    const collection = database.collection<ErpStateDocument>("erp_state");
    if (update.createOnly) {
      await collection.updateOne(
        { _id: update.key },
        { $setOnInsert: { value: update.value, updatedAt: new Date() } },
        { upsert: true },
      );
      const saved = await collection.findOne({ _id: update.key });
      return NextResponse.json({ value: saved?.value ?? update.value });
    }

    await collection.updateOne(
      { _id: update.key },
      { $set: { value: update.value, updatedAt: new Date() } },
      { upsert: true },
    );
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof AuthConfigurationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("ERP database write failed.");
    return databaseUnavailable();
  }
}

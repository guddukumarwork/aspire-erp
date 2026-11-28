import { MongoServerError } from "mongodb";
import type { Collection, Db } from "mongodb";
import { NextResponse } from "next/server";
import { AuthConfigurationError } from "@/lib/auth/auth";
import { ERP_STORAGE_KEYS, GLOBAL_ERP_STORAGE_KEYS, isErpStorageKey } from "@/lib/utils/erp-storage";
import { filterErpValueForRead, prepareErpValueForWrite } from "@/lib/server/erp-permissions";
import { getDatabase } from "@/lib/server/mongodb";
import { getErpAccess } from "@/lib/server/erp-access";
import { readEntityTables, writeEntityTables } from "@/lib/server/erp-entity-storage";
import type { ErpStorageKey } from "@/lib/utils/erp-storage";

export const runtime = "nodejs";

type LegacyErpDocument = {
  scope: string;
  key: ErpStorageKey;
  value: string;
  revision: number;
  updatedAt?: Date;
  updatedBy?: string;
};
type RevisionDocument = {
  scope: string;
  key: ErpStorageKey;
  revision: number;
  updatedAt?: Date;
  updatedBy?: string;
};

const globalKeys = new Set<string>(GLOBAL_ERP_STORAGE_KEYS);
const maximumValueBytes = 12 * 1024 * 1024;
const dedicatedStorageCollections: Partial<Record<ErpStorageKey, string>> = {
  "aspire-erp-parts": "aspire-erp-parts",
  "aspire-erp-master-records": "aspire-erp-master-records",
  "aspire-erp-warehouse-columns": "aspire-erp-warehouse-columns",
};

async function getRevisionCollection(database: Db) {
  const revisions = database.collection<RevisionDocument>("erp_data_revisions");
  await revisions.createIndex({ scope: 1, key: 1 }, { unique: true, name: "erp_data_revisions_scope_key_unique" });
  return revisions;
}

async function migrateScopeIfNeeded(
  database: Db,
  revisions: Collection<RevisionDocument>,
  scope: string,
  key: ErpStorageKey,
) {
  const current = await revisions.findOne({ scope, key });
  if (current) return current;

  const legacyCollectionName = dedicatedStorageCollections[key] ?? "erp_data";
  const legacyCollection = database.collection<LegacyErpDocument>(legacyCollectionName);
  const legacyRecord = await legacyCollection.findOne({ scope, key });
  const revision = legacyRecord?.revision ?? 0;

  try {
    if (legacyRecord) {
      await writeEntityTables(database, scope, key, legacyRecord.value);
    }
    await revisions.insertOne({
      scope,
      key,
      revision,
      ...(legacyRecord?.updatedAt ? { updatedAt: legacyRecord.updatedAt } : {}),
      ...(legacyRecord?.updatedBy ? { updatedBy: legacyRecord.updatedBy } : {}),
    });
    if (legacyRecord) await legacyCollection.deleteOne({ _id: legacyRecord._id });
    return { scope, key, revision };
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) {
      const migrated = await revisions.findOne({ scope, key });
      if (migrated) return migrated;
    }
    throw error;
  }
}

export async function GET() {
  try {
    const access = await getErpAccess();
    if ("response" in access) return access.response;

    const database = await getDatabase();
    const revisionsCollection = await getRevisionCollection(database);
    const values: Record<string, string> = {};
    const revisions: Record<string, number> = {};

    for (const key of ERP_STORAGE_KEYS) {
      const scope = globalKeys.has(key) ? "global" : access.location;
      const state = await migrateScopeIfNeeded(database, revisionsCollection, scope, key);
      const value = await readEntityTables(database, scope, key);
      const parsed: unknown = JSON.parse(value);
      const hasRows = Array.isArray(parsed)
        ? parsed.length > 0
        : !!parsed && typeof parsed === "object" && Object.values(parsed).some((part) => Array.isArray(part) && part.length > 0);
      if (!hasRows && state.revision === 0) continue;
      const filtered = filterErpValueForRead(access.user, key, value);
      if (filtered === null) continue;
      values[key] = filtered;
      revisions[key] = state.revision;
    }

    return NextResponse.json({ values, revisions }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AuthConfigurationError) {
      return NextResponse.json({ error: error.message }, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
    console.error("ERP data could not be loaded due to a server error.");
    return NextResponse.json({ error: "ERP data is temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

export async function PUT(request: Request) {
  try {
    const access = await getErpAccess();
    if ("response" in access) return access.response;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Enter valid ERP data." }, { status: 400 });
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Enter valid ERP data." }, { status: 400 });
    }

    const input = body as { key?: unknown; value?: unknown; expectedRevision?: unknown };
    if (typeof input.key !== "string" || !isErpStorageKey(input.key)
      || typeof input.value !== "string"
      || !Number.isSafeInteger(input.expectedRevision)
      || (input.expectedRevision as number) < 0) {
      return NextResponse.json({ error: "Enter valid ERP data." }, { status: 400 });
    }
    if (Buffer.byteLength(input.value, "utf8") > maximumValueBytes) {
      return NextResponse.json({ error: "This ERP data set exceeds the supported size." }, { status: 413 });
    }
    try {
      JSON.parse(input.value);
    } catch {
      return NextResponse.json({ error: "ERP data must contain valid JSON." }, { status: 400 });
    }

    const key = input.key;
    const scope = globalKeys.has(key) ? "global" : access.location;
    const database = await getDatabase();
    const revisions = await getRevisionCollection(database);
    const revisionState = await migrateScopeIfNeeded(database, revisions, scope, key);
    const currentValue = await readEntityTables(database, scope, key);
    const expectedRevision = input.expectedRevision as number;
    if (revisionState.revision !== expectedRevision) {
      return NextResponse.json(
        { error: "This location's data changed elsewhere. Reload the page before saving again." },
        { status: 409 },
      );
    }

    const prepared = prepareErpValueForWrite(access.user, key, currentValue, input.value);
    if (!prepared.allowed) {
      return NextResponse.json(
        { error: "You do not have permission to perform this operation in the selected module." },
        { status: 403 },
      );
    }
    if (!prepared.changed) return NextResponse.json({ revision: expectedRevision, unchanged: true });
    if (Buffer.byteLength(prepared.value, "utf8") > maximumValueBytes) {
      return NextResponse.json({ error: "This ERP data set exceeds the supported size." }, { status: 413 });
    }

    const revisionUpdate = await revisions.updateOne(
      { scope, key, revision: expectedRevision },
      { $set: { revision: expectedRevision + 1, updatedAt: new Date(), updatedBy: access.user.email } },
    );
    if (revisionUpdate.matchedCount !== 1) {
      return NextResponse.json(
        { error: "This location's data changed elsewhere. Reload the page before saving again." },
        { status: 409 },
      );
    }

    try {
      await writeEntityTables(database, scope, key, prepared.value);
    } catch (error) {
      await revisions.updateOne(
        { scope, key, revision: expectedRevision + 1 },
        { $set: { revision: expectedRevision } },
      );
      throw error;
    }

    return NextResponse.json({ revision: expectedRevision + 1 });
  } catch (error) {
    if (error instanceof AuthConfigurationError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("ERP data could not be saved due to a server error.");
    return NextResponse.json({ error: "ERP data is temporarily unavailable." }, { status: 503 });
  }
}

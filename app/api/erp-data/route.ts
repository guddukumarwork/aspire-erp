import { MongoServerError } from "mongodb";
import type { Collection, Db } from "mongodb";
import { NextResponse } from "next/server";
import { AuthConfigurationError } from "@/lib/auth/auth";
import { GLOBAL_ERP_STORAGE_KEYS, isErpStorageKey } from "@/lib/utils/erp-storage";
import { filterErpValueForRead, prepareErpValueForWrite } from "@/lib/server/erp-permissions";
import { getDatabase } from "@/lib/server/mongodb";
import { getErpAccess } from "@/lib/server/erp-access";
import type { ErpStorageKey } from "@/lib/utils/erp-storage";

export const runtime = "nodejs";

type ErpValueDocument = {
  scope: string;
  key: ErpStorageKey;
  value: string;
  revision: number;
  updatedAt: Date;
  updatedBy: string;
};

const globalKeys = new Set<string>(GLOBAL_ERP_STORAGE_KEYS);
const maximumValueBytes = 12 * 1024 * 1024;
const dedicatedStorageCollections = {
  "aspire-erp-parts": "aspire-erp-parts",
  "aspire-erp-master-records": "aspire-erp-master-records",
  "aspire-erp-warehouse-columns": "aspire-erp-warehouse-columns",
} satisfies Partial<Record<ErpStorageKey, string>>;
const dedicatedStorageKeys = Object.keys(dedicatedStorageCollections) as (keyof typeof dedicatedStorageCollections)[];

function isDedicatedStorageKey(key: ErpStorageKey): key is keyof typeof dedicatedStorageCollections {
  return key in dedicatedStorageCollections;
}

function isNewerRecord(candidate: ErpValueDocument, current: ErpValueDocument) {
  if (candidate.revision !== current.revision) return candidate.revision > current.revision;
  return candidate.updatedAt.getTime() > current.updatedAt.getTime();
}

function isAtLeastAsNew(current: ErpValueDocument, candidate: ErpValueDocument) {
  if (current.revision !== candidate.revision) return current.revision > candidate.revision;
  const currentUpdatedAt = current.updatedAt.getTime();
  const candidateUpdatedAt = candidate.updatedAt.getTime();
  if (currentUpdatedAt !== candidateUpdatedAt) return currentUpdatedAt > candidateUpdatedAt;
  return current.value === candidate.value && current.updatedBy === candidate.updatedBy;
}

async function migrateLegacyRecords(database: Db, legacyCollection: Collection<ErpValueDocument>) {
  const targetCollections = new Map<keyof typeof dedicatedStorageCollections, Collection<ErpValueDocument>>();
  for (const key of dedicatedStorageKeys) {
    const collectionName = dedicatedStorageCollections[key];
    const collection = database.collection<ErpValueDocument>(collectionName);
    await collection.createIndex(
      { scope: 1, key: 1 },
      { unique: true, name: `${collectionName.replace(/-/g, "_")}_scope_key_unique` },
    );
    targetCollections.set(key, collection);
  }

  const cursor = legacyCollection.find({ key: { $in: dedicatedStorageKeys } });
  for await (const legacyRecord of cursor) {
    if (!isDedicatedStorageKey(legacyRecord.key)) continue;
    const targetCollection = targetCollections.get(legacyRecord.key);
    if (!targetCollection) continue;

    let migrated = false;
    for (let attempt = 0; attempt < 3 && !migrated; attempt += 1) {
      const currentRecord = await targetCollection.findOne({
        scope: legacyRecord.scope,
        key: legacyRecord.key,
      });

      if (!currentRecord) {
        try {
          await targetCollection.insertOne(legacyRecord);
        } catch (error) {
          if (!(error instanceof MongoServerError) || error.code !== 11000) throw error;
        }
        continue;
      }

      if (isNewerRecord(legacyRecord, currentRecord)) {
        await targetCollection.updateOne(
          {
            scope: currentRecord.scope,
            key: currentRecord.key,
            revision: currentRecord.revision,
            updatedAt: currentRecord.updatedAt,
          },
          {
            $set: {
              value: legacyRecord.value,
              revision: legacyRecord.revision,
              updatedAt: legacyRecord.updatedAt,
              updatedBy: legacyRecord.updatedBy,
            },
          },
        );
        continue;
      }

      if (isAtLeastAsNew(currentRecord, legacyRecord)) migrated = true;
    }

    if (!migrated) {
      throw new Error(`Could not safely migrate legacy ERP data for ${legacyRecord.key}.`);
    }

    await legacyCollection.deleteOne({
      scope: legacyRecord.scope,
      key: legacyRecord.key,
      revision: legacyRecord.revision,
      updatedAt: legacyRecord.updatedAt,
    });
  }
}

function getCollectionForKey(database: Db, key: ErpStorageKey) {
  const collectionName = isDedicatedStorageKey(key) ? dedicatedStorageCollections[key] : "erp_data";
  return database.collection<ErpValueDocument>(collectionName);
}

export async function GET() {
  try {
    const access = await getErpAccess();
    if ("response" in access) return access.response;

    const database = await getDatabase();
    const legacyCollection = database.collection<ErpValueDocument>("erp_data");
    await legacyCollection.createIndex({ scope: 1, key: 1 }, { unique: true, name: "erp_data_scope_key_unique" });
    await migrateLegacyRecords(database, legacyCollection);
    const records = await legacyCollection.find({
      scope: { $in: [access.location, "global"] },
      key: { $nin: dedicatedStorageKeys },
    }).toArray();
    for (const key of dedicatedStorageKeys) {
      const collection = getCollectionForKey(database, key);
      for (const scope of ["global", access.location]) {
        const record = await collection.findOne({ scope, key });
        if (record) records.push(record);
      }
    }
    const values: Record<string, string> = {};
    const revisions: Record<string, number> = {};
    for (const record of records) {
      const value = filterErpValueForRead(access.user, record.key, record.value);
      if (value === null) continue;
      values[record.key] = value;
      revisions[record.key] = record.revision;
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
    const expectedRevision = input.expectedRevision as number;
    const scope = globalKeys.has(input.key) ? "global" : access.location;
    const database = await getDatabase();
    const legacyCollection = database.collection<ErpValueDocument>("erp_data");
    await legacyCollection.createIndex({ scope: 1, key: 1 }, { unique: true, name: "erp_data_scope_key_unique" });
    await migrateLegacyRecords(database, legacyCollection);
    const collection = getCollectionForKey(database, input.key);
    const currentRecord = await collection.findOne({ scope, key: input.key });
    if ((currentRecord?.revision ?? 0) !== expectedRevision) {
      return NextResponse.json(
        { error: "This location's data changed elsewhere. Reload the page before saving again." },
        { status: 409 },
      );
    }
    const prepared = prepareErpValueForWrite(access.user, input.key, currentRecord?.value, input.value);
    if (!prepared.allowed) {
      return NextResponse.json(
        { error: "You do not have permission to perform this operation in the selected module." },
        { status: 403 },
      );
    }
    if (!prepared.changed) {
      return NextResponse.json({ revision: expectedRevision, unchanged: true });
    }
    if (Buffer.byteLength(prepared.value, "utf8") > maximumValueBytes) {
      return NextResponse.json({ error: "This ERP data set exceeds the supported size." }, { status: 413 });
    }
    try {
      const result = await collection.updateOne(
        { scope, key: input.key, revision: expectedRevision },
        {
          $set: { value: prepared.value, updatedAt: new Date(), updatedBy: access.user.email },
          $inc: { revision: 1 },
          $setOnInsert: { scope, key: input.key },
        },
        { upsert: expectedRevision === 0 },
      );
      if (result.matchedCount !== 1 && result.upsertedCount !== 1) {
        return NextResponse.json(
          { error: "This location's data changed elsewhere. Reload the page before saving again." },
          { status: 409 },
        );
      }
    } catch (error) {
      if (error instanceof MongoServerError && error.code === 11000) {
        return NextResponse.json(
          { error: "This location's data changed elsewhere. Reload the page before saving again." },
          { status: 409 },
        );
      }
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

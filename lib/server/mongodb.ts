import { MongoClient, type Db } from "mongodb";

const globalForMongo = globalThis as typeof globalThis & {
  aspireMongoClientPromise?: Promise<MongoClient>;
};

function createMongoClient() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not configured.");

  return new MongoClient(uri, {
    serverSelectionTimeoutMS: 10_000,
  }).connect();
}

export async function getDatabase(): Promise<Db> {
  const clientPromise = globalForMongo.aspireMongoClientPromise ?? createMongoClient();
  globalForMongo.aspireMongoClientPromise = clientPromise;
  let client: MongoClient;
  try {
    client = await clientPromise;
  } catch (error) {
    if (globalForMongo.aspireMongoClientPromise === clientPromise) {
      delete globalForMongo.aspireMongoClientPromise;
    }
    throw error;
  }
  const databaseName = process.env.MONGODB_DB?.trim() || "aspire_erp";
  return client.db(databaseName);
}

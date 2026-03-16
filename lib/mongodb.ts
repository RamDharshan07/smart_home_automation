import { MongoClient, Db } from "mongodb";

const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/smart_home";

if (!uri) {
  throw new Error("MONGODB_URI environment variable is not set");
}

let client: MongoClient | null = null;
let db: Db | null = null;

export async function getDb(): Promise<Db> {
  if (db) return db;

  if (!client) {
    client = new MongoClient(uri);
  }

  if (!client.topology?.isConnected()) {
    await client.connect();
  }

  db = client.db();
  return db;
}


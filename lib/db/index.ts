import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { mkdirSync } from "fs";
import { dirname } from "path";
import * as schema from "./schema";

let dbInstance: ReturnType<typeof drizzle<typeof schema>> | null = null;
let activePath: string | null = null;

function resolveDbPath() {
  return process.env.DATABASE_URL?.replace("file:", "") ?? "./data/vora.db";
}

export function getDb() {
  const dbPath = resolveDbPath();
  if (!dbInstance || activePath !== dbPath) {
    mkdirSync(dirname(dbPath), { recursive: true });
    const sqlite = new Database(dbPath);
    sqlite.pragma("journal_mode = WAL");
    dbInstance = drizzle(sqlite, { schema });
    activePath = dbPath;
  }
  return dbInstance;
}

export function resetDbForTests() {
  dbInstance = null;
  activePath = null;
}

export { schema };

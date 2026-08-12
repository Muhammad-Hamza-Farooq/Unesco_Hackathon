import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { QueuedClip } from "@/types/vora";

interface VoraQueueDB extends DBSchema {
  queue: {
    key: string;
    value: QueuedClip;
    indexes: { "by-createdAt": number };
  };
}

const DB_NAME = "vora-global-queue";
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<VoraQueueDB>> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<VoraQueueDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        const store = db.createObjectStore("queue", { keyPath: "id" });
        store.createIndex("by-createdAt", "createdAt");
      },
    });
  }
  return dbPromise;
}

export async function addToQueue(clip: QueuedClip): Promise<void> {
  const db = await getDb();
  await db.put("queue", clip);
}

export async function listQueue(): Promise<QueuedClip[]> {
  const db = await getDb();
  return db.getAllFromIndex("queue", "by-createdAt");
}

export async function removeFromQueue(id: string): Promise<void> {
  const db = await getDb();
  await db.delete("queue", id);
}

export async function clearQueue(): Promise<void> {
  const db = await getDb();
  await db.clear("queue");
}

export function createQueueId(): string {
  return crypto.randomUUID();
}

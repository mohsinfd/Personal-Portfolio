import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { InventorySnapshot } from "@/lib/types";

type SnapshotStore = {
  snapshots: InventorySnapshot[];
};

type StoredSnapshots = {
  snapshots: InventorySnapshot[];
  etag?: string;
};

const DATA_DIR = path.join(process.cwd(), ".data");
const SNAPSHOT_FILE = path.join(DATA_DIR, "snapshots.json");
const MAX_SNAPSHOTS = 420;
const BLOB_SNAPSHOT_PATH = process.env.SNAPSHOT_BLOB_PATH ?? "cs2-skin-desk/snapshots.json";

export async function loadSnapshots() {
  if (snapshotStorageMode() === "vercel-blob") {
    return (await loadBlobSnapshots()).snapshots;
  }

  return (await loadFileSnapshots()).snapshots;
}

export function snapshotStorageMode() {
  return process.env.SNAPSHOT_STORAGE === "vercel-blob" ? "vercel-blob" : "file";
}

async function loadFileSnapshots(): Promise<StoredSnapshots> {
  try {
    const raw = await readFile(SNAPSHOT_FILE, "utf8");
    return { snapshots: parseSnapshotStore(raw) };
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error ? error.code : "";
    if (code === "ENOENT") {
      return { snapshots: [] };
    }

    throw error;
  }
}

async function loadBlobSnapshots(): Promise<StoredSnapshots> {
  const { get } = await import("@vercel/blob");
  const result = await get(BLOB_SNAPSHOT_PATH, { access: "private", useCache: false });

  if (!result || result.statusCode !== 200 || !result.stream) {
    return { snapshots: [] };
  }

  const raw = await new Response(result.stream).text();
  return { snapshots: parseSnapshotStore(raw), etag: result.blob.etag };
}

export async function loadLatestSnapshot() {
  const snapshots = await loadSnapshots();
  return snapshots.at(-1) ?? null;
}

export async function appendSnapshot(snapshot: InventorySnapshot) {
  if (snapshotStorageMode() === "vercel-blob") {
    return appendBlobSnapshot(snapshot);
  }

  return appendFileSnapshot(snapshot);
}

async function appendFileSnapshot(snapshot: InventorySnapshot) {
  const stored = await loadFileSnapshots();
  const nextSnapshots = mergeSnapshots(stored.snapshots, snapshot);

  await mkdir(DATA_DIR, { recursive: true });

  const payload = serializeSnapshots(nextSnapshots);
  const tempFile = `${SNAPSHOT_FILE}.tmp`;
  await writeFile(tempFile, payload, "utf8");
  await rename(tempFile, SNAPSHOT_FILE);

  return nextSnapshots;
}

async function appendBlobSnapshot(snapshot: InventorySnapshot) {
  const { BlobPreconditionFailedError, put } = await import("@vercel/blob");
  const stored = await loadBlobSnapshots();
  const nextSnapshots = mergeSnapshots(stored.snapshots, snapshot);

  try {
    await put(BLOB_SNAPSHOT_PATH, serializeSnapshots(nextSnapshots), {
      access: "private",
      allowOverwrite: Boolean(stored.etag),
      cacheControlMaxAge: 60,
      contentType: "application/json",
      ifMatch: stored.etag,
    });
  } catch (error) {
    if (error instanceof BlobPreconditionFailedError) {
      throw new Error("Snapshot storage changed during sync. Run sync again to avoid overwriting newer data.");
    }

    throw error;
  }

  return nextSnapshots;
}

function mergeSnapshots(snapshots: InventorySnapshot[], snapshot: InventorySnapshot) {
  return [...snapshots, snapshot]
    .sort((a, b) => Date.parse(a.fetchedAt) - Date.parse(b.fetchedAt))
    .slice(-MAX_SNAPSHOTS);
}

function parseSnapshotStore(raw: string) {
  const parsed = JSON.parse(raw) as SnapshotStore;
  return Array.isArray(parsed.snapshots) ? parsed.snapshots : [];
}

function serializeSnapshots(snapshots: InventorySnapshot[]) {
  return JSON.stringify({ snapshots }, null, 2);
}

import { randomUUID } from "node:crypto";
import { mkdir, readFile, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

export type EvidenceUploadResult = {
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
};

export type EvidenceReadResult = EvidenceUploadResult & {
  body: ArrayBuffer;
  fileName: string;
};

export interface PrivateEvidenceStorage {
  putEvidence(input: {
    dealId: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    body: ArrayBuffer;
  }): Promise<EvidenceUploadResult>;
  getSignedReadUrl(storageKey: string, expiresInSeconds: number): Promise<string>;
  readEvidence(storageKey: string): Promise<EvidenceReadResult | null>;
  deleteEvidence(storageKey: string): Promise<void>;
}

export class MockPrivateEvidenceStorage implements PrivateEvidenceStorage {
  async putEvidence(input: { dealId: string; fileName: string; mimeType: string; sizeBytes: number }) {
    return {
      storageKey: `mock-private/${input.dealId}/${Date.now()}-${input.fileName}`,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
    };
  }

  async getSignedReadUrl(storageKey: string, expiresInSeconds = 300) {
    void expiresInSeconds;
    return `/api/private-evidence?key=${encodeURIComponent(storageKey)}`;
  }

  async readEvidence(storageKey: string) {
    if (!storageKey.startsWith("mock-private/")) {
      throw new Error("Invalid private evidence storage key.");
    }
    const body = new TextEncoder().encode("Mock private evidence storage does not persist files.");
    return {
      storageKey,
      mimeType: "text/plain; charset=utf-8",
      sizeBytes: body.byteLength,
      body: toArrayBuffer(body),
      fileName: "mock-private-evidence.txt",
    };
  }

  async deleteEvidence(storageKey: string) {
    if (!storageKey.startsWith("mock-private/")) throw new Error("Invalid private evidence storage key.");
  }
}

export class LocalPrivateEvidenceStorage implements PrivateEvidenceStorage {
  constructor(private readonly rootDir = process.env.PRIVATE_EVIDENCE_DIR ?? ".skinsherpa/evidence") {}

  async putEvidence(input: {
    dealId: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    body: ArrayBuffer;
  }) {
    const safeDealId = sanitizePathSegment(input.dealId);
    const safeFileName = sanitizeFileName(input.fileName || "payment-proof");
    const storageKey = `local-private/${safeDealId}/${Date.now()}-${safeFileName}`;
    const absolutePath = this.resolveStoragePath(storageKey);

    await mkdir(path.dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, Buffer.from(input.body));

    return {
      storageKey,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
    };
  }

  async getSignedReadUrl(storageKey: string, expiresInSeconds = 300) {
    void expiresInSeconds;
    return `/api/private-evidence?key=${encodeURIComponent(storageKey)}`;
  }

  async readEvidence(storageKey: string) {
    const absolutePath = this.resolveStoragePath(storageKey);
    const [body, fileStats] = await Promise.all([readFile(absolutePath), stat(absolutePath)]);

    return {
      storageKey,
      mimeType: detectMimeType(absolutePath),
      sizeBytes: fileStats.size,
      body: toArrayBuffer(body),
      fileName: path.basename(absolutePath),
    };
  }

  async deleteEvidence(storageKey: string) {
    const absolutePath = this.resolveStoragePath(storageKey);
    await unlink(absolutePath).catch((error: NodeJS.ErrnoException) => {
      if (error.code !== "ENOENT") throw error;
    });
  }

  private resolveStoragePath(storageKey: string) {
    const root = path.isAbsolute(this.rootDir)
      ? path.resolve(this.rootDir)
      : path.join(process.cwd(), ".skinsherpa", "evidence");
    const relativeKey = storageKey.replace(/^local-private\//, "");
    const target = path.resolve(root, relativeKey);
    const relativeTarget = path.relative(root, target);

    if (!storageKey.startsWith("local-private/") || relativeTarget.startsWith("..") || path.isAbsolute(relativeTarget)) {
      throw new Error("Invalid private evidence storage key.");
    }

    return target;
  }
}

export class VercelBlobPrivateEvidenceStorage implements PrivateEvidenceStorage {
  async putEvidence(input: {
    dealId: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    body: ArrayBuffer;
  }) {
    const safeDealId = sanitizePathSegment(input.dealId);
    const safeFileName = sanitizeFileName(input.fileName || "payment-proof");
    const blobPath = `skinsherpa/evidence/${safeDealId}/${randomUUID()}-${safeFileName}`;
    const { put } = await import("@vercel/blob");
    const blob = await put(blobPath, Buffer.from(input.body), {
      access: "private",
      addRandomSuffix: false,
      contentType: input.mimeType,
    });

    return {
      storageKey: `vercel-blob-private/${blob.pathname}`,
      mimeType: blob.contentType,
      sizeBytes: input.sizeBytes,
    };
  }

  async getSignedReadUrl(storageKey: string, expiresInSeconds = 300) {
    void expiresInSeconds;
    this.getBlobPath(storageKey);
    return `/api/private-evidence?key=${encodeURIComponent(storageKey)}`;
  }

  async readEvidence(storageKey: string) {
    const blobPath = this.getBlobPath(storageKey);
    const { get } = await import("@vercel/blob");
    const result = await get(blobPath, { access: "private", useCache: false });
    if (!result || result.statusCode !== 200 || !result.stream) return null;

    const body = await new Response(result.stream).arrayBuffer();
    return {
      storageKey,
      mimeType: result.blob.contentType,
      sizeBytes: result.blob.size,
      body,
      fileName: path.posix.basename(result.blob.pathname),
    };
  }

  async deleteEvidence(storageKey: string) {
    const blobPath = this.getBlobPath(storageKey);
    const { del } = await import("@vercel/blob");
    await del(blobPath);
  }

  private getBlobPath(storageKey: string) {
    const prefix = "vercel-blob-private/";
    const blobPath = storageKey.startsWith(prefix) ? storageKey.slice(prefix.length) : "";
    const normalized = path.posix.normalize(blobPath);

    if (!blobPath.startsWith("skinsherpa/evidence/") || normalized !== blobPath || normalized.includes("..")) {
      throw new Error("Invalid private evidence storage key.");
    }

    return blobPath;
  }
}

let privateEvidenceStorage: PrivateEvidenceStorage | null = null;

export function getPrivateEvidenceStorage() {
  privateEvidenceStorage ??= createPrivateEvidenceStorage(process.env.PRIVATE_EVIDENCE_STORAGE);
  return privateEvidenceStorage;
}

function createPrivateEvidenceStorage(mode?: string) {
  if (mode === "vercel-blob") return new VercelBlobPrivateEvidenceStorage();
  if (mode === "local") return new LocalPrivateEvidenceStorage();
  return new MockPrivateEvidenceStorage();
}

function sanitizePathSegment(value: string) {
  return value.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "unknown";
}

function sanitizeFileName(value: string) {
  const extension = path.extname(value).replace(/[^a-zA-Z0-9.]/g, "");
  const base = path.basename(value, extension).replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80) || "evidence";
  return `${base}${extension}`.slice(0, 120);
}

function detectMimeType(filePath: string) {
  const extension = path.extname(filePath).toLowerCase();
  if (extension === ".jpg" || extension === ".jpeg") return "image/jpeg";
  if (extension === ".png") return "image/png";
  if (extension === ".webp") return "image/webp";
  if (extension === ".pdf") return "application/pdf";
  return "application/octet-stream";
}

function toArrayBuffer(bytes: Uint8Array) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

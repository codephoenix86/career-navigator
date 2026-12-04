import fs from "fs";
import path from "path";
import { Readable } from "stream";
import { DeleteObjectCommand, GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { ENV } from "../config/env.js";

/**
 * FOUND-06: where uploaded files live.
 *
 * Files are always referenced by a stable public path, "/uploads/<folder>/<name>",
 * which is what the database stores. The server answers that path either from
 * local disk (dev) or by redirecting to a short-lived signed S3 URL (production),
 * so the bucket stays private and stored URLs never change with the driver.
 */
export const UPLOAD_FOLDERS = ["resumes", "avatars", "course-content"] as const;
export type UploadFolder = (typeof UPLOAD_FOLDERS)[number];

const LOCAL_ROOT = path.join(process.cwd(), "uploads");
const PUBLIC_PREFIX = "/uploads/";
const SIGNED_URL_TTL_SECONDS = 10 * 60;

/** "/uploads/resumes/a.pdf" or "http://host/uploads/resumes/a.pdf" → "resumes/a.pdf"; anything else → null. */
export function keyFromPublicPath(value: string | null | undefined): string | null {
  if (!value) return null;
  let p = value.trim();
  if (/^https?:\/\//i.test(p)) {
    try {
      p = new URL(p).pathname;
    } catch {
      return null;
    }
  }
  if (!p.startsWith(PUBLIC_PREFIX)) return null;
  const key = decodeURIComponent(p.slice(PUBLIC_PREFIX.length).split("?")[0] ?? "");
  const [folder, name, ...rest] = key.split("/");
  if (rest.length || !folder || !name) return null;
  if (!(UPLOAD_FOLDERS as readonly string[]).includes(folder)) return null;
  if (name.includes("..") || name.includes("\\") || name.startsWith(".")) return null;
  return `${folder}/${name}`;
}

export const publicPathFor = (key: string) => `${PUBLIC_PREFIX}${key}`;

interface StorageDriver {
  readonly name: "local" | "s3";
  /** Move a freshly uploaded temp file into storage. The temp file is consumed. */
  save(tempPath: string, key: string, contentType: string): Promise<void>;
  read(key: string): Promise<Buffer>;
  remove(key: string): Promise<void>;
  /** S3 only: a temporary URL the browser can be redirected to. */
  signedUrl?(key: string): Promise<string>;
}

const localDriver: StorageDriver = {
  name: "local",
  async save(tempPath, key) {
    const dest = path.join(LOCAL_ROOT, key);
    await fs.promises.mkdir(path.dirname(dest), { recursive: true });
    try {
      await fs.promises.rename(tempPath, dest);
    } catch {
      // Temp dir may be on another drive; fall back to copy + delete.
      await fs.promises.copyFile(tempPath, dest);
      await fs.promises.unlink(tempPath).catch(() => undefined);
    }
  },
  read: (key) => fs.promises.readFile(path.join(LOCAL_ROOT, key)),
  async remove(key) {
    await fs.promises.unlink(path.join(LOCAL_ROOT, key)).catch(() => undefined);
  },
};

function createS3Driver(): StorageDriver {
  const bucket = ENV.S3_BUCKET;
  if (!bucket) throw new Error("❌ STORAGE_DRIVER=s3 requires S3_BUCKET");
  // Credentials come from the default AWS chain: the EC2 instance role in
  // production, or AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY locally.
  const client = new S3Client({
    region: ENV.AWS_REGION,
    ...(ENV.S3_ENDPOINT ? { endpoint: ENV.S3_ENDPOINT, forcePathStyle: true } : {}),
  });
  const objectKey = (key: string) => `${ENV.S3_PREFIX}${key}`;

  return {
    name: "s3",
    async save(tempPath, key, contentType) {
      try {
        await new Upload({
          client,
          params: { Bucket: bucket, Key: objectKey(key), Body: fs.createReadStream(tempPath), ContentType: contentType },
        }).done();
      } finally {
        await fs.promises.unlink(tempPath).catch(() => undefined);
      }
    },
    async read(key) {
      const out = await client.send(new GetObjectCommand({ Bucket: bucket, Key: objectKey(key) }));
      if (!out.Body) throw new Error("Empty object");
      const chunks: Buffer[] = [];
      for await (const chunk of out.Body as Readable) chunks.push(Buffer.from(chunk as Uint8Array));
      return Buffer.concat(chunks);
    },
    async remove(key) {
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: objectKey(key) })).catch(() => undefined);
    },
    signedUrl: (key) =>
      getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: objectKey(key) }), {
        expiresIn: SIGNED_URL_TTL_SECONDS,
      }),
  };
}

const driver: StorageDriver = ENV.STORAGE_DRIVER === "s3" ? createS3Driver() : localDriver;

export const fileStorage = {
  driver: driver.name,
  localRoot: LOCAL_ROOT,

  /** Store a multer upload and return its public path ("/uploads/<folder>/<filename>"). */
  async storeUpload(folder: UploadFolder, file: Express.Multer.File): Promise<string> {
    const key = `${folder}/${file.filename}`;
    await driver.save(file.path, key, file.mimetype);
    return publicPathFor(key);
  },

  /** Read a stored file by its public path. Returns null for paths that aren't ours. */
  async readByPublicPath(value: string): Promise<Buffer | null> {
    const key = keyFromPublicPath(value);
    return key ? driver.read(key) : null;
  },

  /** Best-effort delete by public path; silently ignores external URLs. */
  async removeByPublicPath(value: string | null | undefined): Promise<void> {
    const key = keyFromPublicPath(value);
    if (key) await driver.remove(key).catch(() => undefined);
  },

  signedUrl: driver.signedUrl ? (key: string) => driver.signedUrl!(key) : null,
};

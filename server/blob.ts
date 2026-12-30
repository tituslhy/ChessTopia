import { BlobPreconditionFailedError, copy, get, head, put } from "@vercel/blob";
import type { Store } from "./sync.js";

const FILE = "chesstopia/save.json.gz";
const access = "private" as const;
const contentType = "application/gzip";

const exists = () =>
  head(FILE).then(
    (h) => h,
    () => null,
  );

/** Downloads may mark a version as weak (W/"…"). Writing only takes the plain one. */
export const strong = (etag: string) => etag.replace(/^W\//, "");

/** One private file in Vercel Blob. */
const blob: Store = {
  async read() {
    const found = await get(FILE, { access, useCache: false });
    if (!found?.stream) return null;
    const body = new Uint8Array(await new Response(found.stream).arrayBuffer());
    return { body, version: strong(found.blob.etag) };
  },
  async write(body, version) {
    try {
      const options = version ? { allowOverwrite: true, ifMatch: version } : {};
      return (await put(FILE, Buffer.from(body), { access, contentType, ...options })).etag;
    } catch (e) {
      if (e instanceof BlobPreconditionFailedError) return null;
      // Creating it fails when another device just did.
      if (!version && (await exists())) return null;
      throw e;
    }
  },
  writtenAt: async () => (await exists())?.uploadedAt ?? null,
  async copyTo(name) {
    await copy(FILE, `chesstopia/kept/${name}`, { access, contentType, allowOverwrite: true });
  },
};

export const blobStore = () =>
  process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN ? blob : null;

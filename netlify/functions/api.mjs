/* ============================================================
   PEARL ANNIVERSARY PUBLIC DEMO  —  shared-state API
   One Netlify Function + Netlify Blobs. Everyone who has the
   site link reads and writes the same store: guest letters,
   seed-letter overrides, gallery memories, and featured ids.
   There is no auth — the link is the key.

   Storage layout (store "pearl-anniversary-public-demo", strong):
     letter:<id>     guest-added letter JSON
     override:<id>   edits to seed letters only (id /^seed-/)
     mem:<id>        guest-added gallery memory metadata
     photo:<pid>     JPEG bytes for guest uploads
     doc:featured    optional featuredIds array (null = reset)
     doc:meta        reserved
   ============================================================ */
import { getStore } from "@netlify/blobs";
import {
  LIMITS,
  safeId,
  createdFromId,
  sanitizeLetterFields,
  sanitizeMemoryFields,
  sanitizeFeatured,
  isSeedOverrideId,
  decodeDataURL,
} from "../../lib/sanitize.mjs";

export const config = { path: ["/api/state", "/api/photo/*"] };

const CORS = {};

const store = () =>
  getStore({ name: "pearl-anniversary-public-demo", consistency: "strong" });

export default async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const url = new URL(req.url);
  try {
    if (url.pathname.startsWith("/api/photo/")) {
      if (req.method !== "GET") return json({ error: "Method not allowed" }, 405);
      return await servePhoto(url);
    }
    if (url.pathname === "/api/state") {
      if (req.method === "GET") return json(await getState());
      if (req.method === "POST") return await applyOp(req, url);
      return json({ error: "Method not allowed" }, 405);
    }
    return json({ error: "Not found" }, 404);
  } catch (err) {
    console.error(err);
    return json({ error: "Something went wrong" }, 500);
  }
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...CORS },
  });
}

/* ------------------------- reads ------------------------- */

async function getState() {
  const db = store();
  const [letterKeys, memKeys, ovKeys, featured] = await Promise.all([
    db.list({ prefix: "letter:" }),
    db.list({ prefix: "mem:" }),
    db.list({ prefix: "override:" }),
    db.getWithMetadata("doc:featured", { type: "json" }),
  ]);
  const [letters, memories, ovValues] = await Promise.all([
    readAll(db, letterKeys.blobs),
    readAll(db, memKeys.blobs),
    readAll(db, ovKeys.blobs),
  ]);
  const out = {
    letters: sortByCreated(letters.filter(Boolean)),
    memories: sortByCreated(memories.filter(Boolean)),
    letterOverrides: {},
  };
  ovKeys.blobs.forEach((b, i) => {
    if (ovValues[i]) out.letterOverrides[b.key.slice("override:".length)] = ovValues[i];
  });
  // featured: omitted when never written; null when explicitly reset.
  if (featured) out.featured = featured.data;
  return out;
}

function readAll(db, blobs) {
  return Promise.all(blobs.map((b) => db.get(b.key, { type: "json" })));
}

function sortByCreated(items) {
  return items.sort(
    (a, b) => (a.createdAt || 0) - (b.createdAt || 0) || String(a.id).localeCompare(String(b.id))
  );
}

async function servePhoto(url) {
  const id = url.pathname.slice("/api/photo/".length);
  if (!/^[a-z0-9-]{1,80}$/.test(id)) return json({ error: "Bad photo id" }, 400);
  const bytes = await store().get("photo:" + id, { type: "arrayBuffer" });
  if (!bytes) return json({ error: "Not found" }, 404);
  return new Response(bytes, {
    headers: {
      "Content-Type": "image/jpeg",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "public, max-age=31536000, immutable",
      ...CORS,
    },
  });
}

/* ------------------------- writes ------------------------ */

async function applyOp(req, url) {
  const len = Number(req.headers.get("content-length") || 0);
  if (len > LIMITS.body) return json({ error: "Payload too large" }, 413);
  let body;
  try {
    const text = await req.text();
    if (text.length > LIMITS.body) return json({ error: "Payload too large" }, 413);
    body = JSON.parse(text);
  } catch {
    return json({ error: "Bad JSON" }, 400);
  }
  const { key, op } = body || {};
  const db = store();

  if (key === "featured" && op === "set") {
    const result = sanitizeFeatured(body.value);
    if (result.error) return json({ error: result.error }, 400);
    await db.setJSON("doc:featured", result.value);
    return json({ ok: true });
  }
  if (key === "letterOverrides" && op === "merge") {
    const id = safeId(body.id);
    if (!isSeedOverrideId(id)) return json({ error: "Bad id" }, 400);
    const { blobs } = await db.list({ prefix: "override:" });
    if (blobs.length >= LIMITS.overrides && !blobs.some((b) => b.key === "override:" + id))
      return json({ error: "Too many overrides" }, 409);
    await db.setJSON("override:" + id, sanitizeLetterFields(body.fields));
    return json({ ok: true });
  }
  if (key === "letters") return letterOp(db, op, body);
  if (key === "memories") return memoryOp(db, op, body, url);
  return json({ error: "Unknown operation" }, 400);
}

async function letterOp(db, op, body) {
  if (op === "add") {
    const id = safeId(body.item && body.item.id);
    if (!id) return json({ error: "Bad id" }, 400);
    const { blobs } = await db.list({ prefix: "letter:" });
    if (blobs.length >= LIMITS.letters && !blobs.some((b) => b.key === "letter:" + id))
      return json({ error: "The letter box is full" }, 409);
    const fields = sanitizeLetterFields(body.item);
    if (!fields.body) return json({ error: "Empty letter" }, 400);
    const item = Object.assign({ id, seed: false }, fields, {
      createdAt: createdFromId(id),
    });
    await db.setJSON("letter:" + id, item);
    return json({ ok: true, item });
  }
  if (op === "update") {
    const id = safeId(body.id);
    const current = id && (await db.get("letter:" + id, { type: "json" }));
    if (!current) return json({ error: "Letter not found" }, 404);
    const fields = sanitizeLetterFields(body.fields);
    const item = Object.assign({}, current, fields, { updatedAt: Date.now() });
    if (!item.body) return json({ error: "Empty letter" }, 400);
    await db.setJSON("letter:" + id, item);
    return json({ ok: true, item });
  }
  if (op === "remove") {
    const id = safeId(body.id);
    if (!id) return json({ error: "Bad id" }, 400);
    const current = await db.get("letter:" + id, { type: "json" });
    if (!current) return json({ error: "Letter not found" }, 404);
    await db.delete("letter:" + id);
    return json({ ok: true });
  }
  return json({ error: "Unknown operation" }, 400);
}

async function memoryOp(db, op, body, url) {
  if (op === "add") {
    const id = safeId(body.item && body.item.id);
    if (!id) return json({ error: "Bad id" }, 400);
    const { blobs } = await db.list({ prefix: "mem:" });
    if (blobs.length >= LIMITS.memories && !blobs.some((b) => b.key === "mem:" + id))
      return json({ error: "The wall is full" }, 409);
    const photo = decodeDataURL(body.item && body.item.src);
    if (!photo) return json({ error: "A photo is required" }, 400);
    if (photo.byteLength > LIMITS.photoBytes) return json({ error: "Photo too large" }, 413);
    const previous = await db.get("mem:" + id, { type: "json" });
    const photoId = id + "-" + Date.now().toString(36);
    await db.set("photo:" + photoId, photo);
    const item = Object.assign({ id, seed: false }, sanitizeMemoryFields(body.item), {
      photoId,
      src: photoURL(url, photoId),
      createdAt: createdFromId(id),
    });
    await db.setJSON("mem:" + id, item);
    if (previous && previous.photoId && previous.photoId !== photoId)
      await db.delete("photo:" + previous.photoId);
    return json({ ok: true, item });
  }
  if (op === "update") {
    const id = safeId(body.id);
    const current = id && (await db.get("mem:" + id, { type: "json" }));
    if (!current) return json({ error: "Photo not found" }, 404);
    const item = Object.assign({}, current, sanitizeMemoryFields(body.fields));
    const photo = decodeDataURL(body.fields && body.fields.src);
    if (photo) {
      if (photo.byteLength > LIMITS.photoBytes) return json({ error: "Photo too large" }, 413);
      const photoId = id + "-" + Date.now().toString(36);
      await db.set("photo:" + photoId, photo);
      item.photoId = photoId;
      item.src = photoURL(url, photoId);
    }
    await db.setJSON("mem:" + id, item);
    if (photo && current.photoId && current.photoId !== item.photoId)
      await db.delete("photo:" + current.photoId);
    return json({ ok: true, item });
  }
  if (op === "remove") {
    const id = safeId(body.id);
    if (!id) return json({ error: "Bad id" }, 400);
    const current = await db.get("mem:" + id, { type: "json" });
    if (!current) return json({ error: "Photo not found" }, 404);
    if (current.photoId) await db.delete("photo:" + current.photoId);
    await db.delete("mem:" + id);
    return json({ ok: true });
  }
  return json({ error: "Unknown operation" }, 400);
}

function photoURL(reqUrl, photoId) {
  const base = (globalThis.Netlify && Netlify.env.get("URL")) || reqUrl.origin;
  return base.replace(/\/$/, "") + "/api/photo/" + photoId;
}

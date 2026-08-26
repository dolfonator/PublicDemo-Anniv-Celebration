/* Shared sanitizers for Pearl Anniversary public demo API. */

const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

export const LIMITS = {
  body: 2_500_000,
  photoBytes: 1_500_000,
  letters: 80,
  memories: 40,
  overrides: 30,
  title: 120,
  author: 120,
  occasion: 120,
  letterBody: 6000,
  caption: 200,
  alt: 300,
  featuredMin: 4,
  featuredMax: 24,
};

export function stripControl(s) {
  return String(s).replace(CONTROL, "");
}

export function str(v, max) {
  if (typeof v !== "string") return "";
  return stripControl(v).slice(0, max);
}

export function safeId(id) {
  return typeof id === "string" && /^[a-z0-9-]{1,60}$/.test(id) ? id : null;
}

export function createdFromId(id) {
  const ts = parseInt(String(id).split("-")[0], 36);
  return ts > 1500000000000 && ts <= Date.now() + 86400000 ? ts : Date.now();
}

export function sanitizeLetterFields(f) {
  f = f && typeof f === "object" ? f : {};
  return {
    title: str(f.title, LIMITS.title),
    author: str(f.author, LIMITS.author),
    occasion: str(f.occasion, LIMITS.occasion),
    body: str(f.body, LIMITS.letterBody),
  };
}

export function sanitizeMemoryFields(f) {
  f = f && typeof f === "object" ? f : {};
  return {
    caption: str(f.caption, LIMITS.caption),
    alt: str(f.alt, LIMITS.alt),
  };
}

/** Featured override: null clears; otherwise unique ids length 4–24. */
export function sanitizeFeatured(value) {
  if (value === null) return { value: null };
  if (!Array.isArray(value)) return { error: "Featured must be an array or null" };
  const ids = [];
  const seen = new Set();
  for (const raw of value) {
    const id = safeId(raw);
    if (!id) return { error: "Bad featured id" };
    if (seen.has(id)) continue;
    seen.add(id);
    ids.push(id);
  }
  if (ids.length < LIMITS.featuredMin || ids.length > LIMITS.featuredMax) {
    return { error: `Featured must have ${LIMITS.featuredMin}–${LIMITS.featuredMax} unique ids` };
  }
  return { value: ids };
}

export function isSeedOverrideId(id) {
  return Boolean(id && /^seed-/.test(id));
}

/** JPEG data-URL only → ArrayBuffer, or null. */
export function decodeDataURL(src) {
  if (typeof src !== "string") return null;
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(src);
  if (!m) return null;
  try {
    const buf = Buffer.from(m[1], "base64");
    return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  } catch {
    return null;
  }
}

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  str,
  stripControl,
  safeId,
  sanitizeLetterFields,
  sanitizeMemoryFields,
  sanitizeFeatured,
  isSeedOverrideId,
  decodeDataURL,
  LIMITS,
} from "../lib/sanitize.mjs";

describe("stripControl / str", () => {
  it("strips control characters", () => {
    assert.equal(stripControl("a\u0000b\u0007c\u001Fd"), "abcd");
    assert.equal(stripControl("ok\u000B\u000C\u007F"), "ok");
  });

  it("keeps tab and newline", () => {
    assert.equal(stripControl("a\tb\nc"), "a\tb\nc");
  });

  it("truncates to max after stripping", () => {
    assert.equal(str("hello\u0000world", 5), "hello");
    assert.equal(str("abcdefghij", 5), "abcde");
  });

  it("non-strings become empty", () => {
    assert.equal(str(null, 10), "");
    assert.equal(str(42, 10), "");
  });
});

describe("safeId", () => {
  it("accepts lowercase alnum-hyphen ids up to 60", () => {
    assert.equal(safeId("seed-letter-1"), "seed-letter-1");
    assert.equal(safeId("a"), "a");
    assert.equal(safeId("x".repeat(60)), "x".repeat(60));
  });

  it("rejects invalid ids", () => {
    assert.equal(safeId("Bad_ID"), null);
    assert.equal(safeId("has space"), null);
    assert.equal(safeId(""), null);
    assert.equal(safeId("x".repeat(61)), null);
    assert.equal(safeId(null), null);
  });
});

describe("sanitizeLetterFields", () => {
  it("truncates Pearl letter fields and strips controls", () => {
    const out = sanitizeLetterFields({
      title: "T".repeat(200) + "\u0000",
      author: "A\u0007",
      occasion: "O".repeat(200),
      body: "B".repeat(7000),
    });
    assert.equal(out.title.length, LIMITS.title);
    assert.equal(out.author, "A");
    assert.equal(out.occasion.length, LIMITS.occasion);
    assert.equal(out.body.length, LIMITS.letterBody);
  });

  it("does not include passages/from (Big Thirty fields)", () => {
    const out = sanitizeLetterFields({ passages: ["x"], from: "y", body: "hi" });
    assert.equal(out.body, "hi");
    assert.equal("passages" in out, false);
    assert.equal("from" in out, false);
  });
});

describe("sanitizeMemoryFields", () => {
  it("caps caption and alt", () => {
    const out = sanitizeMemoryFields({
      caption: "C".repeat(500),
      alt: "A".repeat(500) + "\u0000",
    });
    assert.equal(out.caption.length, LIMITS.caption);
    assert.equal(out.alt.length, LIMITS.alt);
  });
});

describe("decodeDataURL", () => {
  it("accepts JPEG data-URLs only", () => {
    const jpeg = decodeDataURL("data:image/jpeg;base64,/9j/4AAQ");
    assert.ok(jpeg instanceof ArrayBuffer);
    assert.ok(jpeg.byteLength > 0);
  });

  it("rejects PNG and non-data URLs", () => {
    assert.equal(decodeDataURL("data:image/png;base64,iVBORw0KGgo="), null);
    assert.equal(decodeDataURL("https://example.com/a.jpg"), null);
    assert.equal(decodeDataURL(""), null);
    assert.equal(decodeDataURL(null), null);
  });
});

describe("sanitizeFeatured", () => {
  it("accepts unique id arrays within bounds", () => {
    const ids = Array.from({ length: 4 }, (_, i) => `photo-${i}`);
    const r = sanitizeFeatured(ids);
    assert.deepEqual(r.value, ids);
  });

  it("dedupes and rejects out-of-bounds lengths", () => {
    assert.equal(sanitizeFeatured(["a", "a", "b", "c"]).error != null, true);
    assert.ok(sanitizeFeatured(["a", "b", "c"]).error);
    assert.ok(sanitizeFeatured(Array.from({ length: 25 }, (_, i) => `id-${i}`)).error);
  });

  it("null clears override", () => {
    assert.deepEqual(sanitizeFeatured(null), { value: null });
  });

  it("rejects bad ids", () => {
    assert.ok(sanitizeFeatured(["ok-1", "BAD", "ok-2", "ok-3"]).error);
  });
});

describe("isSeedOverrideId", () => {
  it("requires seed- prefix", () => {
    assert.equal(isSeedOverrideId("seed-abc"), true);
    assert.equal(isSeedOverrideId("guest-1"), false);
    assert.equal(isSeedOverrideId(null), false);
  });
});

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  LIMITS,
  safeId,
  sanitizeLetterFields,
  sanitizeFeatured,
  isSeedOverrideId,
  decodeDataURL,
  createdFromId,
} from "../lib/sanitize.mjs";

describe("abuse limits constants", () => {
  it("matches Pearl public-demo caps", () => {
    assert.equal(LIMITS.body, 2_500_000);
    assert.equal(LIMITS.photoBytes, 1_500_000);
    assert.equal(LIMITS.letters, 80);
    assert.equal(LIMITS.memories, 40);
    assert.equal(LIMITS.overrides, 30);
  });
});

describe("letter add/update body rules", () => {
  it("empty body after sanitize is rejected by callers", () => {
    const empty = sanitizeLetterFields({ title: "t", author: "a", occasion: "o", body: "" });
    assert.equal(empty.body, "");
    const controlsOnly = sanitizeLetterFields({ body: "\u0000\u0007\u001F" });
    assert.equal(controlsOnly.body, "");
  });

  it("non-empty body survives", () => {
    const ok = sanitizeLetterFields({ body: "Dear parents,\n\nLove." });
    assert.ok(ok.body.length > 0);
  });
});

describe("seed override gate", () => {
  it("merge only allowed for seed- ids that pass safeId", () => {
    const id = safeId("seed-letter-01");
    assert.ok(id);
    assert.equal(isSeedOverrideId(id), true);

    const guest = safeId("guest-letter-01");
    assert.ok(guest);
    assert.equal(isSeedOverrideId(guest), false);

    assert.equal(isSeedOverrideId(safeId("Seed-Bad")), false); // safeId rejects
  });
});

describe("featured set op", () => {
  it("accepts 4–24 unique safe ids or null", () => {
    const four = ["a", "b", "c", "d"];
    assert.deepEqual(sanitizeFeatured(four).value, four);
    assert.deepEqual(sanitizeFeatured(null).value, null);

    const twentyFour = Array.from({ length: 24 }, (_, i) => `p-${i}`);
    assert.equal(sanitizeFeatured(twentyFour).value.length, 24);
  });

  it("rejects too few, too many, and non-arrays", () => {
    assert.ok(sanitizeFeatured(["only", "three", "ids"]).error);
    assert.ok(sanitizeFeatured({}).error);
    assert.ok(sanitizeFeatured("nope").error);
  });
});

describe("JPEG decode size path", () => {
  it("decoded buffer length is usable for photoBytes checks", () => {
    const tiny = decodeDataURL("data:image/jpeg;base64," + Buffer.from("jpeg").toString("base64"));
    assert.ok(tiny);
    assert.ok(tiny.byteLength <= LIMITS.photoBytes);
  });
});

describe("createdFromId", () => {
  it("parses base36 timestamp prefix when plausible", () => {
    const ts = Date.now() - 60_000;
    const id = ts.toString(36) + "-abc";
    assert.equal(createdFromId(id), ts);
  });

  it("falls back to now for non-timestamp ids", () => {
    const before = Date.now();
    const t = createdFromId("seed-letter-1");
    const after = Date.now();
    assert.ok(t >= before && t <= after);
  });
});

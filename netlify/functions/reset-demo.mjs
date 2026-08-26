/* Daily wipe of the Pearl Anniversary public demo blob store only. */
import { getStore } from "@netlify/blobs";

export const config = { schedule: "0 8 * * *" };

const PREFIXES = ["letter:", "override:", "mem:", "photo:", "doc:"];

export default async () => {
  const db = getStore({ name: "pearl-anniversary-public-demo", consistency: "strong" });
  let deleted = 0;
  const counts = {};

  for (const prefix of PREFIXES) {
    const { blobs } = await db.list({ prefix });
    let n = 0;
    for (const b of blobs) {
      await db.delete(b.key);
      n++;
      deleted++;
    }
    counts[prefix] = n;
    console.log(`reset-demo: deleted ${n} blobs with prefix ${prefix}`);
  }

  console.log(`reset-demo: total deleted ${deleted}`, counts);
  return new Response(JSON.stringify({ ok: true, deleted }), {
    status: 200,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
};

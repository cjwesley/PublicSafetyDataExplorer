import { expect, test, vi, afterEach } from "vitest";
import { gzipSync } from "node:zlib";
import { fetchDataBlob } from "./load.js";

afterEach(() => vi.unstubAllGlobals());

test("fetchDataBlob decompresses a gzipped response", async () => {
  const csv = "a,b\n1,2\n3,4\n";
  const gz = gzipSync(Buffer.from(csv));
  vi.stubGlobal("fetch", async () => new Response(gz));
  const blob = await fetchDataBlob("/data/stops.csv.gz");
  expect(await blob.text()).toBe(csv);
});

test("fetchDataBlob passes data through when the server already decompressed it", async () => {
  // Vite dev (and some CDNs) serve .gz with Content-Encoding: gzip, so the
  // browser hands us already-plain CSV. The helper must not double-decompress.
  const csv = "a,b\n1,2\n3,4\n";
  vi.stubGlobal("fetch", async () => new Response(csv));
  const blob = await fetchDataBlob("/data/stops.csv.gz");
  expect(await blob.text()).toBe(csv);
});

test("fetchDataBlob rejects on a non-OK response", async () => {
  vi.stubGlobal("fetch", async () => new Response("nope", { status: 404 }));
  await expect(fetchDataBlob("/data/stops.csv.gz")).rejects.toThrow("HTTP 404");
});

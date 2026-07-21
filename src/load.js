/* Fetch the pre-gzipped dataset and return it as a plain-CSV Blob that
   PapaParse can stream-parse like an uploaded File.

   Server behavior differs: GitHub Pages serves .gz as opaque binary (we must
   decompress), while Vite dev and some CDNs set Content-Encoding: gzip so the
   browser has already decompressed the payload. Response headers can't be
   trusted to tell these apart, so sniff the gzip magic bytes (0x1f 0x8b). */
export async function fetchDataBlob(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const blob = await res.blob();
  const head = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
  const isGzip = head.length === 2 && head[0] === 0x1f && head[1] === 0x8b;
  if (!isGzip) return blob;
  if (typeof DecompressionStream === "undefined") throw new Error("DecompressionStream unavailable");
  const ds = new DecompressionStream("gzip");
  return await new Response(blob.stream().pipeThrough(ds)).blob();
}

import { createReadStream, createWriteStream, mkdirSync, statSync } from "node:fs";
import { createGzip } from "node:zlib";
import { pipeline } from "node:stream/promises";

const SRC = "data/OAK_PARK_TRAFFIC_STOPS_2004_2022_ENRICHED.csv";
const OUT = "public/data/stops.csv.gz";
mkdirSync("public/data", { recursive: true });
await pipeline(createReadStream(SRC), createGzip({ level: 9 }), createWriteStream(OUT));
console.log(`${SRC} (${(statSync(SRC).size / 1e6).toFixed(1)} MB) -> ${OUT} (${(statSync(OUT).size / 1e6).toFixed(1)} MB)`);

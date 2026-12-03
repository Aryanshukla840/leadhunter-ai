import { readFile, writeFile, mkdir } from "node:fs/promises";
import { feature } from "topojson-client";
import { geoEquirectangular, geoPath } from "d3-geo";
import sharp from "sharp";

const W = 2048;
const H = 1024;
const topo = JSON.parse(
  await readFile(new URL("../node_modules/world-atlas/land-110m.json", import.meta.url)),
);
const land = feature(topo, topo.objects.land);
const projection = geoEquirectangular()
  .scale(W / (2 * Math.PI))
  .translate([W / 2, H / 2])
  .precision(0.1);
const d = geoPath(projection)(land);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <rect width="${W}" height="${H}" fill="#000"/><path d="${d}" fill="#fff"/></svg>`;
const png = await sharp(Buffer.from(svg)).greyscale().png({ compressionLevel: 9 }).toBuffer();
await mkdir("public/world", { recursive: true });
await writeFile("public/world/land-mask.png", png);
const mean = (await sharp(png).stats()).channels[0].mean / 255;
console.log(
  `land-mask.png ${(png.length / 1024).toFixed(0)} KB · land coverage ${(mean * 100).toFixed(1)}%`,
);
if (mean < 0.2 || mean > 0.45) {
  console.error("Land coverage outside 20–45%");
  process.exit(1);
}

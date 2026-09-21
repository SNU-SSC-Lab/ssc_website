import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

// Render the compact SSC mark at each browser and home-screen icon size.
// sharp is already installed with Next.js. Run from any working directory.
const source = new URL("../public/images/brand/ssc-icon.svg", import.meta.url);
const artwork = await sharp(fileURLToPath(source), { density: 768 }).png().toBuffer();
const sizes = [16, 32, 48, 64, 256];
const frames = await Promise.all(sizes.map((size) => sharp(artwork)
  .resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .png().toBuffer()));

// ICO container with standard PNG frames, including high-DPI sizes.
const directory = Buffer.alloc(6 + 16 * sizes.length);
directory.writeUInt16LE(1, 2);
directory.writeUInt16LE(sizes.length, 4);
let offset = directory.length;
frames.forEach((frame, index) => {
  const entry = 6 + index * 16;
  directory[entry] = sizes[index] === 256 ? 0 : sizes[index];
  directory[entry + 1] = directory[entry];
  directory.writeUInt16LE(1, entry + 4);
  directory.writeUInt16LE(32, entry + 6);
  directory.writeUInt32LE(frame.length, entry + 8);
  directory.writeUInt32LE(offset, entry + 12);
  offset += frame.length;
});

await writeFile(new URL("../app/favicon.ico", import.meta.url), Buffer.concat([directory, ...frames]));
await sharp(artwork)
  .resize(96, 96, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .png().toFile(fileURLToPath(new URL("../app/icon.png", import.meta.url)));
await sharp(artwork)
  .resize(180, 180, { fit: "contain", background: "white" })
  .flatten({ background: "white" })
  .png().toFile(fileURLToPath(new URL("../app/apple-icon.png", import.meta.url)));
console.log("Generated SSC browser and home-screen icons: app/favicon.ico, app/icon.png (96x96), app/apple-icon.png (180x180).");

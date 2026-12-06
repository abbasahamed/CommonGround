import { copyFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const vendor = new URL("../public/vendor/", import.meta.url);

await mkdir(vendor, { recursive: true });
await copyFile(
  require.resolve("pdfjs-dist/build/pdf.worker.min.mjs"),
  new URL("pdf.worker.min.mjs", vendor),
);
await copyFile(
  join(dirname(require.resolve("pdfjs-dist/package.json")), "LICENSE"),
  new URL("pdfjs-LICENSE.txt", vendor),
);

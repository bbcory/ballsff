// vite.lot.config.ts with a store of its own for the built packages, so that two chats can each run the Lot's page at
// once: with one store between them, whichever started last rebuilt it under the other and its pages stopped coming up.
//   bun --bun node_modules/vite/bin/vite.js --config scripts/park/vite.lot-own.config.ts --port 5296 --strictPort --host 127.0.0.1
import { tmpdir } from "node:os";
import { defineConfig, type UserConfig } from "vite";
import lot from "./vite.lot.config";
export default defineConfig({
  ...(lot as UserConfig),
  cacheDir: `${tmpdir()}/bb-park-lot-${process.env["LOT_STORE"] ?? "courts"}`,
});

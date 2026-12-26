// ONE ON ONE's stand-in page (never shipped): Park football's own page, with scripts/park/one-standin.tsx where Park's screen asks for the practice's screen.
//   bun --bun node_modules/vite/bin/vite.js --config scripts/park/vite.one.config.ts --port 5294 --strictPort --host 127.0.0.1
//   http://127.0.0.1:5294/lot.html?arcade=1&place=lot&own=1&practice=1&me=WR
import { fileURLToPath } from "node:url";
import { defineConfig, type UserConfig } from "vite";
import base from "./vite.lot.config";
const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));
const standIn = {
  name: "one-on-one-stand-in",
  enforce: "pre" as const,
  resolveId(source: string, importer?: string) {
    // (By the time it gets here the "@/" may already be a whole path.)
    if (/components[\\/]rebuild[\\/]gameday[\\/]air-practice(\.tsx)?$/.test(source) && importer && /park[\\/]football[\\/]game\.tsx/.test(importer)) return here("./one-standin.tsx");
    return null;
  },
};
const b = base as UserConfig;
export default defineConfig({ ...b, plugins: [standIn, ...(b.plugins ?? [])] });

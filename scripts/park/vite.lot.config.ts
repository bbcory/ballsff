// Park football's own page (scripts/athlete/lot.html): the played game, with the Lot standing where the stadium does. Never shipped.
//   bun --bun node_modules/vite/bin/vite.js --config scripts/park/vite.lot.config.ts --port 5294 --strictPort --host 127.0.0.1
//   http://127.0.0.1:5294/lot.html?arcade=1&place=lot&own=1&len=50&team=night
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { defineConfig, type UserConfig } from "vite";
import base from "../athlete/vite.career.config";
const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));
/** stage3d.ts asks for the stadium by a path of its own; here it gets Park courts' stand-in, which hands over the Lot. */
const standIn = {
  name: "park-field-stand-in",
  enforce: "pre" as const,
  resolveId(source: string, importer?: string) {
    if (source === "./arcade-stadium" && importer && /stage3d\.ts/.test(importer)) return here("./field-stand-in.ts");
    return null;
  },
};
const b = base as UserConfig;
export default defineConfig({ ...b, plugins: [standIn, ...(b.plugins ?? [])], cacheDir: `${tmpdir()}/bb-park-lot`, build: { target: "esnext" }, esbuild: { target: "esnext" }, server: { ...b.server, hmr: false } });

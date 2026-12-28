// NO RELOADING (hmr: false): a server that is already running can keep serving a file as it first read it. To compare two
// versions, start a NEW server after every change, or you compare a file with itself.
// The Park fields' bench: today's football on a Park field, or on the arena, from the football bench's own page
// (scripts/athlete/football/field.html), so the two are pictured and timed the same way. Never shipped.
//   bun --bun node_modules/vite/bin/vite.js --config scripts/park/vite.field.config.ts
//   http://127.0.0.1:5334/football/field.html?arcade=1&place=lot&hour=night&w=844&h=390&d=2&tag=lot&shots=pre,pocket,open
// Pictures go to BB Players/source/shots/field-<shot>-<wide|tall>-<tag>.png.
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { defineConfig, type UserConfig } from "vite";
import base from "../athlete/vite.lab.config";
const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));
/** stage3d.ts asks for the stadium by a path of its own; here it gets the stand-in, which can be either. */
const standIn = {
  name: "park-field-stand-in",
  enforce: "pre" as const,
  resolveId(source: string, importer?: string) {
    if (source === "./arcade-stadium" && importer && /stage3d\.ts/.test(importer))
      return here("./field-stand-in.ts");
    return null;
  },
};
const b = base as UserConfig;
export default defineConfig({
  ...b,
  plugins: [standIn, ...(b.plugins ?? [])],
  cacheDir: `${tmpdir()}/bb-park-fields`,
  build: { target: "esnext" },
  esbuild: { target: "esnext" },
  server: { ...b.server, port: 5334, strictPort: true, hmr: false },
});

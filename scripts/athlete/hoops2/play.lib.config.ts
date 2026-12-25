// The bench, with the game's rules read from another copy of the repository (PLAY=<its folder>): what is drawn is this copy's.
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import base from "../vite.anim.config";
const play = process.env.PLAY;
export default defineConfig({
  ...base,
  resolve: { alias: [...(play ? [{ find: "@/lib/rebuild/nba/play", replacement: `${play}/src/lib/rebuild/nba/play` }] : []), { find: "@", replacement: fileURLToPath(new URL("../../../src", import.meta.url)) }] },
  server: { ...(base as any).server, port: Number(process.env.PORT ?? 5331) }, // eslint-disable-line @typescript-eslint/no-explicit-any
});

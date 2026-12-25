// The whole app for checking every mode (modes.ts beside this): vite.gameday.config.ts with its own store of prepared
// packages, so it never touches the folder the copies of this project share. Start it with modes-server.sh, which also
// points every backend address at nothing.
import { tmpdir } from "node:os";
import { mergeConfig, type ConfigEnv } from "vite";
import base from "./vite.gameday.config";
/** ARCADE_RULES=1: online football is played by the arcade rules (no screen offers them yet). */
const rules = {
  name: "arcade-rules",
  enforce: "pre" as const,
  transform(code: string, id: string) {
    if (process.env["ARCADE_RULES"] !== "1" || !/gameday\/match-nfl\.tsx/.test(id)) return;
    const out = code.replace(/newMatch\(([^,()]+), ([^()]*(?:\([^()]*\))?[^()]*)\)/, "newMatch($1, { ...($2), arcade: true })");
    if (out === code) throw new Error("match-nfl.tsx: newMatch has changed");
    return out;
  },
};
export default async (env: ConfigEnv) => mergeConfig(typeof base === "function" ? await (base as (e: ConfigEnv) => unknown)(env) as object : await base as object, { plugins: [rules], cacheDir: `${tmpdir()}/bb-modes`, server: { host: "127.0.0.1", port: 5261, strictPort: true, hmr: false } });

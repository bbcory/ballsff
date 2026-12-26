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
/**
 * STRICT=0: without React's strict mode, which only a development server has. It runs every useMemo twice and keeps the first
 * answer; what players get never does that.
 */
const strict = {
  name: "no-strict-mode",
  enforce: "pre" as const,
  transform(code: string, id: string) {
    if (process.env["STRICT"] !== "0" || !/react-start.*default-entry.client\.tsx/.test(id.replace(/\\/g, "/"))) return;
    const out = code.replace(/<StrictMode>/g, "<>").replace(/<\/StrictMode>/g, "</>");
    console.log("strict mode taken out:", out !== code);
    return out;
  },
};
/** OPEN=1: Career's "New career" opens the open builder (career/open-create.tsx), which no screen offers yet. */
const openBuilder = {
  name: "open-builder",
  enforce: "pre" as const,
  transform(code: string, id: string) {
    if (process.env["OPEN"] !== "1" || !/components\/career\/tab\.tsx/.test(id.replace(/\\/g, "/"))) return;
    const out = code.replace('import { CreatePlayer } from "./create";', 'import { OpenCreate as CreatePlayer } from "./open-create";');
    if (out === code) throw new Error("career/tab.tsx: the way to a new career has changed");
    return out;
  },
};
export default async (env: ConfigEnv) => mergeConfig(typeof base === "function" ? await (base as (e: ConfigEnv) => unknown)(env) as object : await base as object, { plugins: [rules, strict, openBuilder], cacheDir: `${tmpdir()}/bb-modes`, server: { host: "127.0.0.1", port: 5261, strictPort: true, hmr: false } });

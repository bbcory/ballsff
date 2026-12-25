// The whole app for checking every mode (modes.ts beside this): vite.gameday.config.ts with its own store of prepared
// packages, so it never touches the folder the copies of this project share. Start it with modes-server.sh, which also
// points every backend address at nothing.
import { tmpdir } from "node:os";
import { mergeConfig, type ConfigEnv } from "vite";
import base from "./vite.gameday.config";
export default async (env: ConfigEnv) => mergeConfig(typeof base === "function" ? await (base as (e: ConfigEnv) => unknown)(env) as object : await base as object, { cacheDir: `${tmpdir()}/bb-modes`, server: { host: "127.0.0.1", port: 5261, strictPort: true, hmr: false } });

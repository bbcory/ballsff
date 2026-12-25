// The phone page while it is being worked on: nice bun --bun node_modules/vite/bin/vite.js --config scripts/athlete/phone/try.config.ts
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { mergeConfig } from "vite";
import base from "./vite.config";
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
export default mergeConfig(base, { publicDir: at("../../../public"), cacheDir: `${tmpdir()}/bb-lead-phone`, server: { host: "127.0.0.1", port: 5203, strictPort: true, hmr: false, fs: { strict: false }, watch: { ignored: ["**/node_modules/**", "**/public/**"] } } });

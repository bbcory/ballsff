// The football part of town, walked in (nothing in the app):  bun --bun node_modules/vite/bin/vite.js --config scripts/city/football.config.ts --port 5381 --strictPort
// then http://127.0.0.1:5381/football.html   hour=night | at=x,z (where you start) | w=844&h=390&pr=2 | still=1 (one picture, nobody walks)
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { mergeConfig } from "vite";
import career from "../athlete/vite.career.config";
import { crowd } from "./crowd-plugin";
export default mergeConfig(career, { root: fileURLToPath(new URL(".", import.meta.url)), publicDir: fileURLToPath(new URL("../../public", import.meta.url)), plugins: [crowd], cacheDir: `${tmpdir()}/bb-city-football`, optimizeDeps: { entries: ["football.html", "football-door.tsx"] } });

// The phone page's real games (?go=playnfl, ?go=playnba) from this copy, on a port of its own, with the bench's picture taker (POST /shot):
// nice bun --bun node_modules/vite/bin/vite.js --config scripts/athlete/hoops2/play.config.ts        and then thumbs.ts in that page
import { tmpdir } from "node:os";
import { mergeConfig } from "vite";
import base from "../phone/try.config";
import bench from "../vite.anim.config";
export default mergeConfig(base, { plugins: bench.plugins!, cacheDir: `${tmpdir()}/bb-hoops2-play`, server: { port: 5333 } });

// The career and game screens' test page (scripts/athlete/career.html) as a finished build, for timing the first open
// of a franchise game (go=cpu) or a career game (go=game, sport=nba|nfl) the way a phone gets it. Never shipped.
//   bash heavy.sh bun --bun node_modules/vite/bin/vite.js build --config scripts/park/vite.build-career.config.ts --outDir <folder>
//   PAGE="career.html?arcade=1&go=cpu" bun scripts/park/first-open.ts <folder> 20 40 1 <folder for pictures>
import { fileURLToPath } from "node:url";
import { mergeConfig } from "vite";
import career from "../athlete/vite.career.config";
export default mergeConfig(career, {
  build: {
    copyPublicDir: false,
    emptyOutDir: true,
    target: "esnext",
    // (HTML=lot.html: football Park's played game instead, the Lot with ten men; PAGE="lot.html?arcade=1&team=night".
    // HTML=catch-open.html: football Park's menu, for the tap on Catch practice.)
    rollupOptions: {
      input: fileURLToPath(
        new URL(`../athlete/${process.env["HTML"] ?? "career.html"}`, import.meta.url),
      ),
    },
  },
});

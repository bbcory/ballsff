// The lab's server, able to open the career and gameday screens too (career.html): the app's server calls answer nothing.
// bun x vite --config scripts/athlete/vite.career.config.ts --port 5221 --strictPort
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { mergeConfig } from "vite";
import lab from "./vite.lab.config";
export default mergeConfig(lab, {
  // Its own store of prepared packages, so it never touches the shared folder's.
  cacheDir: `${tmpdir()}/bb-career-lab`,
  resolve: { alias: [{ find: /^@\/lib\/auth$/, replacement: fileURLToPath(new URL("./no-server.ts", import.meta.url)) }, { find: /^@tanstack\/react-start(\/server)?$/, replacement: fileURLToPath(new URL("./no-server.ts", import.meta.url)) }] },
});

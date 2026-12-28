// Serves the basketball part of town here, with the app's own look for the game behind the Cage's door:
//   bun scripts/city/hoops-serve.ts [port=5396]   then http://127.0.0.1:5396/hoops.html?hour=day&fit=1&walk=1
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { createServer } from "vite";
import { crowd } from "./crowd-plugin";
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
export async function serveHoops(port: number) {
  const none = at("../athlete/no-server.ts");
  const v = await createServer({
    configFile: false, plugins: [crowd, react(), tailwindcss()], root: at("."), publicDir: at("../../public"), cacheDir: `${tmpdir()}/bb-city-hoops-${port}`,
    resolve: { alias: [{ find: /^@\/lib\/auth$/, replacement: none }, { find: /^@tanstack\/react-start(\/server)?$/, replacement: none }, { find: /^@\//, replacement: `${at("../../src")}/` }] },
    server: { host: "127.0.0.1", port, strictPort: true, hmr: false, fs: { strict: false } }, logLevel: "error",
  });
  await v.listen();
  // (Its cache is a folder per port, some 14 MB: it goes when the server is closed.)
  const close = v.close.bind(v);
  v.close = async () => {
    await close();
    rmSync(`${tmpdir()}/bb-city-hoops-${port}`, { recursive: true, force: true, maxRetries: 10 });
  };
  return v;
}
if (import.meta.main) {
  const port = Number(process.argv[2] ?? 5396);
  await serveHoops(port);
  console.log(`hoops at http://127.0.0.1:${port}/hoops.html?hour=day&fit=1&walk=1`);
}

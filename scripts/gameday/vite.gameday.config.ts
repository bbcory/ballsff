// Dev server for checking Gameday without a backend (two tabs = two people, ?as=sam):
// VITE_REBUILD_OPEN=1 bunx vite dev --config scripts/gameday/vite.gameday.config.ts --port 5199 --host 127.0.0.1
import { fileURLToPath } from "node:url";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
const mock = fileURLToPath(new URL("./mock.ts", import.meta.url));
export default defineConfig({
  tanstackStart: { server: { entry: "server" } },
  vite: {
    plugins: [
      {
        name: "fake-gameday",
        enforce: "pre",
        resolveId(id: string, from?: string) {
          if (!from || !/components\/gameday\//.test(from)) return null;
          if (/gameday\.functions$/.test(id) || /games-duel\.functions$/.test(id) || /lib\/auth$/.test(id) || /supabase\/client$/.test(id)) return mock;
          return null;
        },
      },
    ],
  },
});

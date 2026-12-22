// Dev server for checking leagues with friends without a backend:
// VITE_REBUILD_OPEN=1 bunx vite dev --config scripts/rebuild-nba/vite.friends.config.ts --port 5199 --host 127.0.0.1
import { fileURLToPath } from "node:url";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
const mock = fileURLToPath(new URL("./friends-mock.ts", import.meta.url));
export default defineConfig({
  tanstackStart: { server: { entry: "server" } },
  vite: {
    plugins: [
      {
        name: "fake-friends",
        enforce: "pre",
        resolveId(id: string, from?: string) {
          if (!from || !/nba-friends\.tsx/.test(from)) return null;
          if (/rebuild-friends\.functions(\.ts)?$/.test(id) || /lib\/auth(\.tsx)?$/.test(id)) return mock;
          return null;
        },
      },
    ],
  },
});

// The bench of football/sway.html: vite.lab.config.ts on a port of its own, with what it keeps in a folder of its own.
import { tmpdir } from "node:os";
import { defineConfig, mergeConfig } from "vite";
import lab from "../vite.lab.config";
export default mergeConfig(lab, defineConfig({ cacheDir: `${tmpdir()}/bb-sway-vite`, server: { port: Number(process.env.PORT ?? 5341), strictPort: true } }));

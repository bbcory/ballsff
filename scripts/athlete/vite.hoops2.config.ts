// Basketball moves 2's bench: vite.anim.config.ts on a port of its own.
import { defineConfig, mergeConfig } from "vite";
import base from "./vite.anim.config";
export default mergeConfig(base, defineConfig({ server: { port: Number(process.env.PORT ?? 5331), strictPort: true } }));

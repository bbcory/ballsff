// The bench of sway.html: vite.hoops2.config.ts with what it keeps in a folder of its own, so that other checkouts' servers aren't disturbed.
import { tmpdir } from "node:os";
import { defineConfig, mergeConfig } from "vite";
import base from "../vite.hoops2.config";
export default mergeConfig(base, defineConfig({ cacheDir: `${tmpdir()}/bb-sway-vite` }));

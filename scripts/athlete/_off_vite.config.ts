import { fileURLToPath } from "node:url";
import { mergeConfig } from "vite";
import play from "../gameday/arcade-play.config";
export default mergeConfig(play, { root: fileURLToPath(new URL(".", import.meta.url)), build: { copyPublicDir: false, emptyOutDir: true, target: "esnext", rollupOptions: { input: fileURLToPath(new URL("./_off.html", import.meta.url)) } } });

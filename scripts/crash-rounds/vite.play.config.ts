import { fileURLToPath } from "node:url";
import { mergeConfig } from "vite";
import play from "../gameday/arcade-play.config";
export default mergeConfig(play, { build: { copyPublicDir: false, emptyOutDir: true, target: "esnext", rollupOptions: { input: fileURLToPath(new URL("../gameday/arcade-play.html", import.meta.url)) } } });

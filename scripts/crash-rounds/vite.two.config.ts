import { fileURLToPath } from "node:url";
import { mergeConfig } from "vite";
import park from "../athlete/park/park.config";
export default mergeConfig(park, { build: { copyPublicDir: false, emptyOutDir: true, target: "esnext", rollupOptions: { input: fileURLToPath(new URL("../athlete/park/two.html", import.meta.url)) } } });

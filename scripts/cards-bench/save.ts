// Dev only: the bench posts pictures here and they land in BB Cards/source/shots, outside the repo.
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

const OUT = fileURLToPath(new URL("../../../source/shots/", import.meta.url));
export function savePictures(): Plugin {
  return {
    name: "cards-bench-save",
    configureServer(server) {
      server.middlewares.use("/__save", (req, res) => {
        const name = new URL(req.url ?? "", "http://x").searchParams.get("name") ?? "";
        if (req.method !== "POST" || !/^[\w-]+\.(png|jpg|webm|mp4)$/.test(name)) { res.statusCode = 400; res.end(); return; }
        const parts: Buffer[] = [];
        req.on("data", (b: Buffer) => parts.push(b));
        req.on("end", () => { mkdirSync(OUT, { recursive: true }); writeFileSync(OUT + name, Buffer.concat(parts)); res.end("ok"); });
      });
    },
  };
}

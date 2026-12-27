/** `import { shape, POSES } from "virtual:crowd"`: the courts' standing figures, taken as they are out of courts/people.ts, so pictures can't drift from them and the app's file stays as it is. */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
export const crowd = {
  name: "city-crowd",
  enforce: "pre" as const,
  resolveId: (id: string) => (id === "virtual:crowd" ? fileURLToPath(new URL("../../src/components/park/courts/_crowd.ts", import.meta.url)) : undefined),
  load: (id: string) => (id.replace(/\?.*$/, "").endsWith("_crowd.ts") ? readFileSync(fileURLToPath(new URL("../../src/components/park/courts/people.ts", import.meta.url)), "utf8") + "\nexport { shape, POSES };\n" : undefined),
};

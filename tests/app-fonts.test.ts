import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { APP_FONT_FACES, fontFaceCss, PRELOAD_FONTS } from "@/lib/app-fonts";

describe("self-hosted fonts", () => {
  const css = readFileSync("src/styles.css", "utf8");
  it("every listed face has its file in public/fonts and its rule in styles.css", () => {
    for (const f of APP_FONT_FACES) {
      expect(existsSync(`public/fonts/${f.file}`), f.file).toBe(true);
      expect(css).toContain(`font-family: "${f.family}"; font-style: normal; font-weight: ${f.weight}; font-display: swap; src: url("/fonts/${f.file}")`);
    }
    expect((css.match(/@font-face/g) ?? []).length).toBe(APP_FONT_FACES.length);
  });
  it("covers the five families at the weights the app uses", () => {
    const got = (family: string) => [...new Set(APP_FONT_FACES.filter((f) => f.family === family).map((f) => f.weight))].sort();
    expect(got("Barlow")).toEqual([400, 500, 600, 700]);
    expect(got("Barlow Condensed")).toEqual([600, 700]);
    expect(got("Bebas Neue")).toEqual([400]);
    expect(got("Bangers")).toEqual([400]);
    expect(got("JetBrains Mono")).toEqual([500, 600]);
  });
  it("nothing loads fonts from another site any more", () => {
    for (const file of ["src/routes/__root.tsx", "src/components/creator/stage.tsx", "src/styles.css"]) expect(readFileSync(file, "utf8")).not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
  });
  it("preloads only files that exist, and builds rules for inlining", () => {
    for (const file of PRELOAD_FONTS) expect(APP_FONT_FACES.some((f) => f.file === file)).toBe(true);
    const inlined = fontFaceCss((file) => `data:${file}`, APP_FONT_FACES.slice(0, 1));
    expect(inlined).toContain(`url("data:${APP_FONT_FACES[0]!.file}")`);
    expect(inlined).toContain("unicode-range");
  });
});

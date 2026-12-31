import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const look = vi.hoisted(() => ({ on: true }));
vi.mock("@/lib/rebuild/arcade", async (real) => ({ ...(await real<object>()), arcadeOn: () => look.on }));
import { AfterShow, EndScore } from "./after-show";

const card = <div className="w-[min(540px,96%)]">AKRO 50 · CARV 61</div>;
describe("the last card", () => {
  beforeEach(() => void (look.on = true));
  it("waits for the winners when there is a floor behind it", () => {
    const html = renderToStaticMarkup(<AfterShow>{card}</AfterShow>);
    expect(html).toContain("Skip to the final score");
    expect(html).not.toContain("AKRO");
  });
  it("without a floor (a finished game opened again) stands there at once, in the middle, in the floor's gold", () => {
    const html = renderToStaticMarkup(<AfterShow bare>{card}</AfterShow>);
    expect(html).toContain("AKRO 50 · CARV 61");
    expect(html).toContain("nbp-arcade");
    expect(html).not.toContain("after-show");
    expect(html).not.toContain("after-side");
  });
  it("with the new look off is the card and nothing else, either way", () => {
    look.on = false;
    const was = renderToStaticMarkup(card);
    expect(renderToStaticMarkup(<AfterShow>{card}</AfterShow>)).toBe(was);
    expect(renderToStaticMarkup(<AfterShow bare>{card}</AfterShow>)).toBe(was);
  });
});

describe("the score on it", () => {
  const text = (html: string) => html.replace(/<!-- -->|<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  const draw = () => renderToStaticMarkup(<EndScore us="WMHS" them="CARV" score={[128, 131]} />);
  beforeEach(() => void (look.on = true));
  it("is one line of words with the longest names, and each team is a piece of its own that can't break", () => {
    expect(text(draw())).toBe("WMHS 128 · CARV 131");
    expect(draw()).toContain("<span><span>WMHS</span> <span>128</span></span>");
    expect(draw()).toMatch(/<span>CARV<\/span> <span>131<\/span><\/span>/);
    const css = readFileSync(new URL("./after-show.css", import.meta.url), "utf8");
    expect(css).toMatch(/\.after-score \{ white-space: nowrap; \}/);
    expect(css).toMatch(/\.after-side \.after-score \{ display: grid;/);
  });
  it("with the new look off is as it was", () => {
    look.on = false;
    expect(draw()).toBe(renderToStaticMarkup(<>{"WMHS"} {128} <span className="text-muted-foreground">· {"CARV"} {131}</span></>));
  });
});

import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const look = vi.hoisted(() => ({ on: true }));
vi.mock("@/lib/rebuild/arcade", async (real) => ({ ...(await real<object>()), arcadeOn: () => look.on }));
import { AfterShow } from "./after-show";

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

/**
 * A long sim, a portion at a time, so the page goes on painting. The portions are the very same steps in the very same
 * order as one long loop, and nothing else can be tapped while they run, so the results are the same.
 */
export interface Portions {
  /** Do one portion. True = there is more to do. */
  step: () => boolean;
  /** How far it has got, 0 to 1. */
  part: () => number;
}

/** The thin line along the top, on a sheet that takes every tap. Returns how to move it and how to take it away. */
function line(): { at: (p: number) => void; off: () => void } {
  if (typeof document === "undefined") return { at: () => undefined, off: () => undefined };
  const sheet = document.createElement("div");
  sheet.style.cssText = "position:fixed;inset:0;z-index:2147483000;touch-action:none";
  const bar = document.createElement("div");
  bar.setAttribute("role", "progressbar");
  bar.style.cssText =
    "position:absolute;left:0;top:env(safe-area-inset-top,0px);height:4px;width:4%;background:var(--primary,#3b82f6);transition:width .2s linear";
  sheet.appendChild(bar);
  document.body.appendChild(sheet);
  return {
    at: (p) => (bar.style.width = `${Math.round(Math.max(0.04, Math.min(1, p)) * 100)}%`),
    off: () => sheet.remove(),
  };
}

/** The next turn, after the screen has had its chance to paint. (A hidden page paints nothing and is given no frame.) */
const afterPaint = (go: () => void) =>
  typeof requestAnimationFrame === "function" && !(typeof document !== "undefined" && document.hidden)
    ? void requestAnimationFrame(() => setTimeout(go, 0))
    : void setTimeout(go, 0);

/** Runs them and then `done`, once, also when a step throws: `ok` false then, and nothing half done is to be written down. */
export function inPortions(p: Portions, done: (ok: boolean) => void): void {
  const shown = line();
  const end = (ok: boolean) => {
    shown.off();
    done(ok);
  };
  const turn = () => {
    let more = false;
    try {
      more = p.step();
    } catch (e) {
      end(false);
      throw e;
    }
    if (!more) return end(true);
    shown.at(p.part());
    afterPaint(turn);
  };
  // The tapped button's own answer is painted before the first portion.
  afterPaint(turn);
}

/** The whole of it in one go: what the portions add up to. */
export function whole<T>(run: Generator<unknown, T>): T {
  let r = run.next();
  while (!r.done) r = run.next();
  return r.value;
}

/** Portions of about `ms` each out of work that says where it can stop. */
export function portionsOf(run: Iterator<unknown>, part: () => number, ms = 50): Portions {
  return {
    step: () => {
      const began = performance.now();
      do if (run.next().done) return false;
      while (performance.now() - began < ms);
      return true;
    },
    part,
  };
}

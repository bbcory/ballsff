/**
 * City · the words of a scene told in the town: what is said, line by line at a tap, his answers as buttons, "Later". Only that: who stands
 * where and what the camera does belongs to the place (cuts-tale.ts, street-tale.ts). What is said comes from the career, word for word.
 */
import type { Said, TaleShow } from "@/lib/career/tale/engine";

const CSS = `.tale{position:absolute;inset:0;z-index:3;cursor:pointer;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none;font-family:system-ui,sans-serif}
  .tale .words{position:absolute;left:50%;bottom:max(14px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(620px,calc(100vw - 32px));box-sizing:border-box;padding:10px 40px 12px 18px;border-radius:16px;background:#fff8ec;color:#20242c;font:600 17px/1.35 system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.35)}
  .tale .words b{display:block;font-size:12px;letter-spacing:.05em;color:#b8452f;margin-bottom:2px}
  .tale .words.told{background:rgba(27,18,15,.86);color:#f3e6cc;font-style:italic}
  .tale .next{position:absolute;right:14px;bottom:12px;width:10px;height:10px;border-right:3px solid currentColor;border-bottom:3px solid currentColor;transform:rotate(-45deg);opacity:.55}
  .tale .answers{position:absolute;left:50%;bottom:max(14px,env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;flex-direction:column;gap:8px;width:min(440px,calc(100vw - 32px))}
  .tale .answers button{min-height:48px;padding:8px 16px;border-radius:14px;border:3px solid #e8735a;background:#fff8ec;color:#20242c;font:700 16px/1.25 system-ui,sans-serif;text-align:left;cursor:pointer}
  .tale .answers button:active{background:#f7d9c9}
  @media (orientation:landscape){.tale .answers{left:auto;right:max(16px,env(safe-area-inset-right));bottom:auto;top:50%;transform:translateY(-50%);width:min(340px,42vw)}}
  .tale .later{position:absolute;left:max(8px,env(safe-area-inset-left));top:max(8px,env(safe-area-inset-top));min-width:64px;min-height:44px;padding:0 14px;border-radius:12px;border:0;background:#f3e6cc;color:#20242c;font:600 14px system-ui,sans-serif;cursor:pointer}`;

/** How long somebody's mouth moves for a line (seconds): about as long as it takes to say it. */
export const saysFor = (t: string): number => 0.4 + t.length / 15;

export interface Hooks {
  /** A line begins. */
  line(b: Said, at: number): void;
  /** He is asked: nobody speaks, the buttons are up. */
  asks(): void;
  /** He has been through it: kept the moment he answers, or, where nothing is asked, with the last line. */
  done(pick: string): void;
  /** Over, answered or put off. The words are gone. */
  ends(): void;
  /** Something must be seen first (a word being written). */
  holds?(): boolean;
}

export class TaleTalk {
  /** Seconds into this line. */
  since = 0;
  at = -1;
  asking = false;
  over = false;
  pick: string | null = null;
  private lines: Said[];
  private readonly el = document.createElement("div");
  constructor(to: HTMLElement | ShadowRoot, private readonly show: TaleShow, private readonly on: Hooks) {
    this.lines = show.tale.brief && show.choices?.length ? show.beats.slice(-1) : show.beats;
    const css = document.createElement("style");
    css.textContent = CSS;
    this.el.className = "tale";
    this.el.addEventListener("click", (e) => !(e.target as HTMLElement).closest("button") && this.tap());
    to.append(css, this.el);
    this.gone = () => (css.remove(), this.el.remove());
  }
  private readonly gone: () => void;
  get line(): Said | undefined {
    return this.lines[this.at];
  }
  /** Their mouth still moves. */
  get speaking(): boolean {
    return !!this.line && !this.asking && !this.over && this.line.id !== "narrator" && this.since < saysFor(this.line.t);
  }
  step(dt: number) {
    this.since += dt;
  }
  /** On with it. (Not in the first moment of a line: a tap that was meant for the one before is not lost on this one.) */
  private tap() {
    if (this.asking || this.over || this.since < 0.35 || this.on.holds?.()) return;
    this.next();
  }
  next() {
    this.at++;
    this.since = 0;
    const b = this.lines[this.at];
    if (b) return void (this.words(b), this.on.line(b, this.at));
    if (this.show.choices?.length && !this.pick) return this.ask();
    if (!this.show.choices?.length) this.on.done("");
    this.end();
  }
  private words(b: Said) {
    const p = document.createElement("div");
    const told = b.id === "narrator";
    p.className = told ? "words told" : "words";
    p.setAttribute("role", "status");
    if (!told) p.append(Object.assign(document.createElement("b"), { textContent: b.name.toUpperCase() }));
    p.append(b.t, Object.assign(document.createElement("i"), { className: "next" }));
    this.el.replaceChildren(p, this.later());
  }
  private later() {
    if (this.pick || !this.show.choices?.length) return "";
    const b = Object.assign(document.createElement("button"), { className: "later", type: "button", textContent: "Later" });
    b.onclick = () => this.end();
    return b;
  }
  private ask() {
    this.asking = true;
    const row = document.createElement("div");
    row.className = "answers";
    row.setAttribute("role", "group");
    for (const c of this.show.choices!) {
      const b = Object.assign(document.createElement("button"), { type: "button", textContent: c.t });
      b.dataset["pick"] = c.id;
      b.onclick = () => {
        if (this.pick) return;
        [this.pick, this.asking, this.lines, this.at] = [c.id, false, c.then ?? [], -1];
        // (Kept the moment he says it: closed now, it is still said.)
        this.on.done(c.id);
        this.next();
      };
      row.append(b);
    }
    this.el.replaceChildren(row, this.later());
    this.on.asks();
  }
  private end() {
    if (this.over) return;
    this.asking = false;
    this.over = true;
    this.gone();
    this.on.ends();
  }
}

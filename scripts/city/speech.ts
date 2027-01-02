/**
 * City · the street's speech bubbles as a game draws them (Cory, Dec 28: "the text bubbles need a lot of improvement"): warm paper, an
 * ink outline that is a little uneven, a tail that points at the speaker's mouth, the name on a colored tab in the City's lettering.
 * Shouted is jagged, whispered is dashed and small, asked has a "?" on its tab; far off there is only a small one with three dots.
 * HTML and SVG over the picture: no draw, and a frame costs no more than moving it. `split`, `kindOf`, `readTime`, `place` are pure.
 */
import { colorOf } from "@/lib/city/tab-colors";
import { HAND, SIGN } from "./corner-paint";
import { he } from "./notice";

// (Who has which color: one table for the street, its stories and the career's pages.)
export { colorOf };

export type Kind = "say" | "shout" | "whisper" | "ask" | "chip";
export type Box = readonly [number, number, number, number];
const INK = "#1b2233", PAPER = "#fff5df";
export const kindOf = (s: string): Kind => (/^\s*(\(|psst)/i.test(s) ? "whisper" : /!["”]?\s*$/.test(s) ? "shout" : /\?["”]?\s*$/.test(s) ? "ask" : "say");
/**
 * Up to three short lines stay one bubble. Longer: two, one after the other, cut where one would breathe (after a sentence or a comma,
 * else before a small word); cut inside a sentence, the first ends with "…" and the second begins with it.
 */
export function split(s: string, most = 72): string[] {
  if (s.length <= most) return [s];
  const mid = s.length / 2;
  const at = (re: RegExp, after: boolean) => [...s.matchAll(re)].map((m) => m.index + (after ? m[0].length : 0)).filter((i) => i > 12 && i < s.length - 8).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))[0];
  const whole = at(/[.!?…]\s+/g, true);
  if (whole !== undefined && Math.abs(whole - mid) < s.length * 0.3) return [s.slice(0, whole).trim(), s.slice(whole).trim()];
  const cut = at(/[,;:]\s+/g, true) ?? at(/\s+(?=(?:and|but|so|or|because|since|when|while|till|until|then|been|with|without|for|from|at|on|in|to|of|that|who|if)\b)/gi, false) ?? at(/\s+/g, false);
  return cut === undefined ? [s] : [`${s.slice(0, cut).trim().replace(/[,;:]$/, "")}…`, `…${s.slice(cut).trim()}`];
}
export const readTime = (s: string) => Math.max(3.6, 1.6 + s.length * 0.065);

/**
 * A calm street: fewer bubbles, and each worth reading. Who has just called something out to him doesn't again for a good while; nobody calls after somebody who shoots by on his
 * board; and the small mark for more is only by the one nearest to him, once he goes slowly enough to be asking. What he taps always comes. One for the street. Pure.
 */
export const AGAIN = 50, RUSH = 14, STROLL = 5;
export class Calm {
  private readonly said = new Map<string, number>();
  private picture = NaN;
  private now: { id: string; far: number } | null = null;
  private was: string | null = null;
  /** May they say this (`asked`: he tapped)? The second half of a long line comes with the first. */
  may(id: string, t: number, asked: boolean, speed: number, board: boolean): boolean {
    const last = this.said.get(id) ?? -Infinity;
    if (!asked && ((t - last > 12 && t - last < AGAIN) || (board && speed > RUSH))) return false;
    if (asked || t - last > 12) this.said.set(id, t);
    return true;
  }
  /** Is the mark by them the one that shows? `picture`: a number that changes with every picture; the nearest of the last one it is. */
  mark(id: string, far: number, picture: number, speed: number): boolean {
    if (picture !== this.picture) [this.picture, this.was, this.now] = [picture, this.now?.id ?? null, null];
    if (!this.now || far < this.now.far) this.now = { id, far };
    return speed < STROLL && this.was === id;
  }
}
const calm = new Calm();
/** Who is answering him just now: he tapped them, and their words are up. */
export const answering = new Set<string>();

/** All of him on the screen (the top of his head, his feet), as two boxes nothing may lie on: head and shoulders, then the rest with the board he carries. */
export function around(crown: readonly [number, number], feet: readonly [number, number]): Box[] {
  const tall = feet[1] - crown[1], l = crown[0] - tall * 0.25, r = crown[0] + tall * 0.25;
  return [[l, crown[1] - 8, r, feet[1]], [l, crown[1] + tall * 0.42, r, feet[1]]];
}
/** The speaker's own face (mouth, top of the head), so that their bubble or its small mark doesn't sit on it. */
export const inView = ([x, y]: readonly [number, number], W: number, H: number): boolean => x > W * 0.04 && x < W * 0.96 && y > 0 && y < H * 0.96;
export function faceBox(mouth: readonly [number, number], top: number): Box {
  const r = Math.max(10, (mouth[1] - top) * 0.6);
  return [mouth[0] - r, top, mouth[0] + r, mouth[1] + r * 0.5];
}

/** Where a bubble w by h goes (its left and top): over the head if it fits under the shop signs, else beside it; never over him, the stick or another. */
export function place(o: { mouth: [number, number]; head: number; signs: number; w: number; h: number; W: number; H: number; no: readonly Box[]; boards?: readonly Box[] | undefined; was?: number | undefined }): { x: number; y: number; side: number } {
  const [mx, my] = o.mouth, { w, h, W, H } = o;
  const him = o.no[0];
  const spots: [number, number][] = [
    [mx - w / 2, o.head - h - 18],
    [mx + 34, o.head - h * 0.65],
    [mx - 34 - w, o.head - h * 0.65],
    [mx - w * 0.15, o.head - h - 18],
    [mx - w * 0.85, o.head - h - 18],
    [mx - w / 2, (him ? him[1] : o.head) - h - 16],
    [mx - w / 2, my + 44],
    // (Just under the shop signs, beside them: on a narrow screen there is often no room above the head.)
    [mx + 34, o.signs],
    [mx - 34 - w, o.signs],
  ];
  // (Boards that name a street, name-signs.ts: nothing may lie on them, so there is a place over each, above the shop signs if need be.)
  const boards = o.boards ?? [], over = spots.length;
  spots.push(...boards.map((b): [number, number] => [mx - w / 2, b[1] - h - 14]));
  const narrow = W < H ? 4 : 1;
  const lap = (x: number, y: number, [l, t, r, b]: Box) => Math.max(0, Math.min(x + w, r) - Math.max(x, l)) * Math.max(0, Math.min(y + h, b) - Math.max(y, t));
  let best = { x: 0, y: 0, side: 0, cost: Infinity };
  spots.forEach(([sx, sy], side) => {
    const x = Math.max(8, Math.min(W - w - 8, sx)), y = Math.max(58, Math.min(H - h - 8, sy));
    let cost = Math.hypot(x - sx, y - sy) * 30 + Math.max(0, (side < over ? o.signs : y) - y) * w * 0.35 * narrow + side * 250 + (side === 6 ? 2500 : 0);
    if (him && lap(x, y, him) > 0) cost += 30000 + lap(x, y, him) * 20;
    for (const box of o.no) cost += lap(x, y, box) * 6;
    for (const box of boards) cost += lap(x, y, box) * 40;
    cost += lap(x, y, [0, H - 190, 180, H]) * 6;
    if (side === o.was) cost -= 1200;
    if (cost < best.cost) best = { x, y, side, cost };
  });
  return best;
}

/** From `foot` (a bubble's lower edge) down to the top of the first board under it, toward a mouth at x `mx`; Infinity: none in the way. */
export const tailRoom = (boards: readonly Box[], mx: number, foot: number): number => Math.min(Infinity, ...boards.filter(([l, t, r]) => mx > l - 30 && mx < r + 30 && t >= foot).map(([, t]) => t - foot));

/**
 * A bubble that is up stands where it was put: it never follows (Cory, Jan 1: "constant movement"). It goes instead, once its speaker has come this far
 * from where they were (screen pixels), is out of the picture, or he himself has walked under it; and it is put again only when the view is at rest.
 */
export const STRAY = 90, REST = 20;
export function strayed(put: { mx: number; my: number; x: number; y: number; w: number; h: number }, mouth: readonly [number, number], him: Box | undefined, W: number, H: number): boolean {
  if (Math.hypot(mouth[0] - put.mx, mouth[1] - put.my) > STRAY || !inView(mouth, W, H)) return true;
  if (!him) return false;
  const over = Math.max(0, Math.min(put.x + put.w, him[2]) - Math.max(put.x, him[0])) * Math.max(0, Math.min(put.y + put.h, him[3]) - Math.max(put.y, him[1]));
  return over > put.w * put.h * 0.25;
}

/** The outline: rounded with corners and edges not quite alike, or jagged. */
function outline(w: number, h: number, kind: Kind): string {
  if (kind === "shout") {
    const pts: string[] = [];
    const edge = (x0: number, y0: number, x1: number, y1: number, nx: number, ny: number) => {
      const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 24));
      for (let i = 0; i < n; i++) pts.push(`${x0 + ((x1 - x0) * i) / n},${y0 + ((y1 - y0) * i) / n}`, `${x0 + ((x1 - x0) * (i + 0.5)) / n + nx},${y0 + ((y1 - y0) * (i + 0.5)) / n + ny}`);
    };
    edge(2, 2, w - 2, 2, 0, -8);
    edge(w - 2, 2, w - 2, h - 2, 8, 0);
    edge(w - 2, h - 2, 2, h - 2, 0, 8);
    edge(2, h - 2, 2, 2, -8, 0);
    return `M${pts.join("L")}Z`;
  }
  const r = Math.min(17, h / 2 - 1);
  return `M${r} 1Q${w * 0.5} -2.5 ${w - r - 2} 0Q${w + 1} 0 ${w} ${r}Q${w + 2.5} ${h * 0.55} ${w - 1} ${h - r}Q${w - 1} ${h + 1} ${w - r} ${h}Q${w * 0.45} ${h + 2.5} ${r + 2} ${h - 1}Q0 ${h} 1 ${h - r}Q-2 ${h * 0.45} 0 ${r + 1}Q0 0 ${r} 1Z`;
}

const CSS = `.bbs{position:fixed;left:0;top:0;z-index:8;display:none;cursor:pointer;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;transition:opacity .25s}
.bbs.out{opacity:0;pointer-events:none}.bbs>div{position:relative;animation:bbpop .28s cubic-bezier(.2,1.7,.4,1)}
.bbs svg{position:absolute;left:0;top:0;overflow:visible;filter:drop-shadow(0 3px 0 rgba(20,24,38,.35))}
.bbs p{position:relative;margin:0;width:max-content;max-width:min(24ch,calc(100vw - 40px));padding:13px 14px 9px;font:${SIGN(19)};line-height:1.14;letter-spacing:.01em;color:${INK};text-align:center}
.bbs p i{font-style:normal;animation:bbword .12s both}.bbs b{position:absolute;left:12px;top:-12px;padding:2px 9px 1px;border:2.5px solid ${INK};border-radius:8px;transform:rotate(-2deg);font:${HAND(15)};letter-spacing:.05em;color:#fff;white-space:nowrap}
.bbs.whisper p{font-size:16px;color:#4a5068}.bbs.chip p{padding:4px 12px 6px;font-size:18px;letter-spacing:.12em}.bbs.chip b{display:none}
@keyframes bbpop{from{transform:scale(.5);opacity:0}}@keyframes bbword{from{opacity:0;transform:translateY(3px)}}`;

/**
 * The words' room, told again each time it changes: the letters' own face can arrive after the words were measured (they then run to a line
 * more, out of the paper), or the phone be turned. Nothing is told while they are not shown.
 */
export function sized(words: HTMLElement, take: (w: number, h: number) => void): void {
  if (typeof ResizeObserver === "undefined") return;
  new ResizeObserver(() => {
    if (words.offsetWidth > 0 && words.offsetHeight > 0) take(words.offsetWidth, words.offsetHeight);
  }).observe(words);
}

export class Speech {
  readonly el = document.createElement("div");
  private readonly body = document.createElement("div");
  private readonly svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  private readonly tab = document.createElement("b");
  private readonly words = document.createElement("p");
  private kind: Kind = "say";
  private size: [number, number] = [0, 0];
  private drawn = "";
  private hiding = 0;
  private was: number | undefined;
  /** Where it was put, and where its speaker's mouth was then. */
  private put: { x: number; y: number; side: number; mx: number; my: number; w: number; h: number } | null = null;
  /** It went because they left it; and for how many pictures the view has been at rest. */
  private left = false;
  private rest = 0;
  private last: readonly [number, number] = [0, 0];
  private who = "";
  /** He tapped it: what comes next is an answer to him. */
  private asked = false;
  /** They keep it to themselves just now (Calm). */
  private mute = false;
  constructor(tap: () => void) {
    if (!document.getElementById("bbs-css")) document.head.append(Object.assign(document.createElement("style"), { id: "bbs-css", textContent: CSS }));
    this.el.className = "bbs";
    this.body.append(this.svg, this.words, this.tab);
    this.el.append(this.body);
    // (A tap is down and up in one place. A thumb that goes off from here is walking him: you-walk.ts.)
    let at: [number, number] | null = null;
    this.el.onpointerdown = (e) => (e.stopPropagation(), void (at = [e.clientX, e.clientY]));
    this.el.onpointerup = (e) => {
      if (at && Math.hypot(e.clientX - at[0], e.clientY - at[1]) < 10) (this.asked = true), tap();
      at = null;
    };
    document.body.append(this.el);
    sized(this.words, (w, h) => {
      // (The paper is drawn again at the next picture, to the new size.)
      if (w !== this.size[0] || h !== this.size[1]) [this.size, this.drawn] = [[w, h], ""];
    });
  }
  /** New words; null: the small one with three dots, which says there is more for a tap. */
  say(id: string, name: string, line: string | null) {
    this.kind = line === null ? "chip" : kindOf(line);
    this.who = id;
    if (line === null) (this.mute = this.asked = false), answering.delete(id);
    else if (this.asked) answering.add(id);
    if (line !== null && (!this.mute || this.asked)) (this.mute = !calm.may(id, performance.now() / 1000, this.asked, Math.hypot(he.vx, he.vz), he.board)), (this.asked = false);
    this.el.className = `bbs ${this.kind}`;
    this.tab.textContent = this.kind === "ask" ? `${name} ?` : name;
    this.tab.style.background = colorOf(id);
    [this.put, this.left] = [null, false];
    this.words.replaceChildren(...(line === null ? ["•••"] : line.split(" ").flatMap((word, i) => [Object.assign(document.createElement("i"), { textContent: word, style: i < 4 ? "animation:none" : `animation-delay:${(i - 3) * 55}ms` }), " "])));
    // (The pop again for new words.)
    this.body.style.animation = "none";
    this.show();
    void this.body.offsetWidth;
    this.body.style.animation = "";
    const tab = line === null ? 0 : this.tab.offsetWidth + 30;
    this.words.style.minWidth = `${Math.max(0, tab - 28)}px`;
    this.size = [this.words.offsetWidth, this.words.offsetHeight];
    this.drawn = "";
  }
  private show() {
    window.clearTimeout(this.hiding);
    this.hiding = 0;
    this.el.style.display = "block";
    this.el.classList.remove("out");
  }
  /** Goes softly. */
  hide() {
    answering.delete(this.who);
    if (this.el.style.display !== "block" || this.hiding) return;
    this.el.classList.add("out");
    this.hiding = window.setTimeout(() => ((this.el.style.display = "none"), (this.hiding = 0), (this.was = undefined), (this.put = null), (this.left = false)), 250);
  }
  /** Each picture: beside the speaker, its tail at their mouth. Gives back the room it takes. */
  at(mouth: [number, number], head: number, signs: number, no: readonly Box[], boards: readonly Box[] = []): Box {
    const [w, h] = this.size;
    const chip = this.kind === "chip", him = no[0], W = window.innerWidth, H = window.innerHeight;
    this.rest = Math.hypot(mouth[0] - this.last[0], mouth[1] - this.last[1]) < 1.5 ? this.rest + 1 : 0;
    this.last = [mouth[0], mouth[1]];
    if (this.put && strayed(this.put, mouth, him, W, H)) ([this.put, this.left] = [null, true]), this.el.classList.add("out");
    // (Faded where it stood: it takes no room, and comes again only once they and the view are still.)
    if (this.left && this.rest < REST) return [0, 0, 0, 0];
    this.left = false;
    this.show();
    if (this.mute || (chip && he.on && !calm.mark(this.who, him ? Math.hypot(mouth[0] - (him[0] + him[2]) / 2, mouth[1] - (him[1] + him[3]) / 2) : 0, he.at, Math.hypot(he.vx, he.vz)))) return (this.el.style.visibility = "hidden"), [0, 0, 0, 0];
    const p = this.put ?? { ...place({ mouth, head, signs, w, h: h + 10, W, H, no, boards, was: this.was }), mx: mouth[0], my: mouth[1], w, h: h + 10 };
    this.was = p.side;
    // (A small one that would lie on another stays away: the words come first.)
    if (chip && [...no, ...boards].some(([l, t, r, b]) => p.x < r && p.x + w > l && p.y < b && p.y + h > t)) return (this.el.style.visibility = "hidden"), [0, 0, 0, 0];
    this.el.style.visibility = "";
    this.put = p;
    // (Its tail too is drawn for where they were: it stands as still as the paper.)
    mouth = [p.mx, p.my];
    const x = Math.round(p.x), y = Math.round(p.y) + 10;
    this.el.style.transform = `translate(${x}px,${y}px)`;
    const tx = Math.round((mouth[0] - x) / 3) * 3, ty = Math.round((mouth[1] - y) / 3) * 3;
    // (How far down the tail may go before it would run across a board: there it stops short.)
    const low = tailRoom(boards, mouth[0], y + h - 4);
    const key = `${tx},${ty},${Math.round(low / 3)}`;
    if (key !== this.drawn) {
      this.drawn = key;
      const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
      const off = mouth[0] < 0 || mouth[0] > window.innerWidth || mouth[1] < 0 || mouth[1] > window.innerHeight;
      // The tail leaves from the side the mouth is further out of, so it is never a sliver along an edge.
      const dx = tx < 0 ? -tx : tx > w ? tx - w : 0, dy = ty < 0 ? -ty : ty > h ? ty - h : 0;
      const flat = dy >= dx;
      const out = flat ? (ty < h / 2 ? -1 : 1) : tx < w / 2 ? -1 : 1;
      const edge = flat ? (out < 0 ? 4 : h - 4) : out < 0 ? 4 : w - 4;
      const along = flat ? clamp(tx, 28, w - 28) : clamp(ty, 16, h - 16);
      const pt = (a: number, b: number): [number, number] => (flat ? [a, b] : [b, a]);
      const base = [pt(along - 11, edge), pt(along + 11, edge)];
      let reach = clamp((flat ? dy : dx) - 5, chip ? 9 : 15, chip ? 14 : 40) + 4;
      if (flat && out > 0) reach = Math.max(6, Math.min(reach, low - 2));
      const lean = clamp((flat ? tx : ty) - along, -reach, reach);
      const tip = pt(along + lean, edge + out * reach);
      const tail = `M${base[0]}L${tip}L${base[1]}`;
      const dash = this.kind === "whisper" ? ' stroke-dasharray="7 6"' : "";
      const pen = `fill="${PAPER}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"${dash}`;
      this.svg.setAttribute("width", `${w}`);
      this.svg.setAttribute("height", `${h}`);
      const body = `<path d="${outline(w, h, this.kind)}" ${pen}/>`;
      // (Out of the picture: a small arrow off the edge says which way, not a tail to nobody.)
      const arrow = `<path d="M${pt(along - 8, edge + out * 11)}L${pt(along, edge + out * 22)}L${pt(along + 8, edge + out * 11)}Z" fill="${INK}" stroke="${PAPER}" stroke-width="2"/>`;
      // (The paper again over the root of the tail, so no ink runs across it.)
      const [sx, sy] = pt(0, -out * 2.5);
      this.svg.innerHTML = off ? body + arrow : `<path d="${tail}Z" ${pen}/>${body}<path d="${tail}Z" fill="${PAPER}" transform="translate(${sx} ${sy})"/>`;
    }
    return [x, y - 12, x + w, y + h];
  }
}

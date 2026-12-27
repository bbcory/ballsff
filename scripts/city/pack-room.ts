// City · PACK DAY inside, drawn (a trial): pack.html. One room seen from the customer's side of a glass counter. The keeper slides a pack across; a finger across its top tears it
// where the finger goes; five cards come out face down and each is turned with a tap. Looks only (pack-day.ts).
import { dayOf, five, HAND, tear, TORN, waits, type Card } from "./pack-day";
import { roomSound } from "@/components/rebuild/gameday/audio/rooms";

const CSS = `
*{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent;user-select:none}
#room{height:100%;overflow:hidden;background:#0d1320;font:600 14px system-ui,sans-serif;color:#f6efe0;touch-action:none}
#room{position:relative;display:flex;flex-direction:column}
.back{flex:0 0 36%;min-height:0;position:relative;background:linear-gradient(#1b2440,#232d4d);overflow:hidden}
.shelf{position:absolute;left:0;right:0;height:11px;background:#8a6236;box-shadow:0 5px 12px #0007}
.binder{position:absolute;bottom:11px;border-radius:3px 3px 0 0}
.keeper{position:absolute;left:8%;bottom:0;width:120px;height:82%}
.keeper i{position:absolute;display:block}
.sign{position:absolute;right:3%;top:8%;max-width:44%;background:#f6efe0;color:#27324f;border-radius:4px;padding:8px 10px;text-align:center;transform:rotate(2deg);box-shadow:0 4px 10px #0008;font-size:13px;line-height:1.25}
.sign small{display:block;margin-top:5px;font-size:11px;font-weight:600;color:#5b6482}
.lamp{position:absolute;left:50%;top:-40px;width:120px;height:70px;margin-left:-60px;border-radius:0 0 60px 60px;background:#f0b84a;box-shadow:0 30px 90px 30px #f0b84a44}
.counter{flex:1;min-height:0;position:relative;background:linear-gradient(#cfe9f2 0 6px,#2a4a63 6px,#1a3146 70%,#13202f);border-top:3px solid #e8f6ff}
.under{position:absolute;inset:auto 0 6px 0;display:flex;justify-content:space-around;opacity:.34;pointer-events:none}
.under i{display:block;width:34px;height:46px;border-radius:3px;border:2px solid #fff}
.stage{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:8px}
.say{font-size:15px;text-align:center;min-height:20px;text-shadow:0 2px 6px #000}
.pack{position:relative;width:min(46vw,160px);aspect-ratio:2/3;max-height:74%;animation:slide .45s cubic-bezier(.2,.8,.3,1)}
@keyframes slide{from{transform:translateY(-70vh) rotate(-14deg)}}
.foil,.flap{position:absolute;left:0;right:0;background:linear-gradient(115deg,#1f8f95,#7fd3d8 34%,#1f8f95 52%,#27324f);box-shadow:0 10px 24px #0009}
.foil{top:18%;bottom:0;border-radius:0 0 10px 10px;display:flex;align-items:center;justify-content:center;text-align:center;font:800 25px/1.05 system-ui;letter-spacing:.03em}
.flap{top:0;height:18%;border-radius:10px 10px 0 0;border-bottom:3px dashed #fff9}
.cut{position:absolute;top:18%;left:0;height:5px;margin-top:-4px;background:#fff;box-shadow:0 0 12px #fff}
/* Upright three and two, so a card is big enough to read; sideways all five in a row. */
.cards{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:10px;width:100%;max-width:380px;perspective:900px}
.card{position:relative;flex:0 0 min(29%,112px);min-width:0;aspect-ratio:5/7;border:0;background:none;color:inherit;font:inherit;transform-style:preserve-3d;transition:transform .32s;animation:deal .3s backwards;cursor:pointer}
@keyframes deal{from{opacity:0;translate:0 -40px}}
.card.up{transform:rotateY(180deg)}
.card span{position:absolute;inset:0;border-radius:8px;backface-visibility:hidden;-webkit-backface-visibility:hidden;overflow:hidden;box-shadow:0 8px 18px #000a}
.down{background:repeating-linear-gradient(45deg,#27324f 0 8px,#2f3b5e 8px 16px);border:3px solid #f6efe0;display:flex;align-items:center;justify-content:center;font:800 22px system-ui;color:#f0b84a}
.face{transform:rotateY(180deg);border:3px solid #f6efe0;display:flex;flex-direction:column;align-items:center}
.face img{width:100%;flex:1;min-height:0;object-fit:cover;object-position:50% 20%}
.face b{margin:auto 0 5px;font-size:13px;line-height:1.1;text-align:center;padding:0 2px;overflow-wrap:anywhere}
.face em{font:800 20px system-ui;font-style:normal;color:#fff;text-shadow:0 2px 4px #000}
.btn{position:absolute;bottom:max(10px,env(safe-area-inset-bottom));min-height:44px;border:0;border-radius:12px;padding:0 18px;font:700 14px system-ui;cursor:pointer}
.leave{left:max(10px,env(safe-area-inset-left));background:#0d1320cc;color:#f6efe0;z-index:2}
.more{right:max(10px,env(safe-area-inset-right));background:#f6efe0;color:#27324f;z-index:2}
/* A short phone: less shop, so the two lower cards clear the buttons. */
@media (orientation:portrait) and (max-height:700px){.back{flex-basis:27%}.stage{padding-bottom:58px}}
@media (orientation:landscape){.back{flex-basis:30%}.pack{width:auto;height:64%}.cards{max-width:620px;flex-wrap:nowrap}.card{flex:0 1 104px}}
/* A short phone held sideways: a thin strip of shop, and the cards stand clear of the two buttons. */
@media (orientation:landscape) and (max-height:420px){.back{flex-basis:22%}.stage{padding:4px 8px 56px;gap:4px}.card{flex:0 1 88px}.pack{height:88%;max-height:none}.say{font-size:13px}}
@media (prefers-reduced-motion:reduce){.pack,.card{animation:none;transition:none}}
`;
const el = (tag: string, cls = "", text = ""): HTMLElement => Object.assign(document.createElement(tag), { className: cls, textContent: text });
/**
 * The room, opened inside `host` (a page of its own: pack-page.ts; from the street: corner.ts), in a sealed box so its looks touch nothing
 * outside. `out`: he tapped Back. The answer closes the room again.
 */
export function packDay(host: HTMLElement, out: () => void): () => void {
const box = document.createElement("div");
box.style.cssText = "position:fixed;inset:0;z-index:30;background:#0d1320";
const sh = box.attachShadow({ mode: "open" });
const room = el("div");
room.id = "room";
sh.append(Object.assign(document.createElement("style"), { textContent: CSS }), room);
host.append(box);
const back = el("div", "back"), counter = el("div", "counter"), stage = el("div", "stage"), say = el("p", "say"), under = el("div", "under");
say.setAttribute("role", "status");

// The shop behind the counter: binders on two shelves, the lamp, the handwritten sign, and the keeper, who counts cards without looking.
back.append(el("div", "lamp"));
for (const y of [44, 82]) {
  const shelf = el("div", "shelf");
  shelf.style.top = `${y}%`;
  for (let i = 0, x = 1; x < 98; i++) {
    const b = el("i", "binder"), w = 2.4 + ((i * 7) % 5) * 0.5;
    b.style.cssText = `display:block;left:${x}%;width:${w}%;height:${30 + ((i * 11) % 4) * 7}px;background:${["#e8735a", "#1f8f95", "#f0b84a", "#27324f", "#c79a62"][(i * 3 + y) % 5]}`;
    shelf.append(b);
    x += w + 0.7;
  }
  back.append(shelf);
}
const keeper = el("div", "keeper"), part = (css: string) => {
  const p = el("i");
  p.style.cssText = css;
  keeper.append(p);
  return p;
};
part("left:27px;bottom:0;width:70px;height:62%;border-radius:26px 26px 0 0;background:#3f6b4a");
part("left:43px;bottom:0;width:38px;height:44%;border-radius:6px 6px 0 0;background:#c79a62");
part("left:41px;bottom:60%;width:42px;height:44px;border-radius:48%;background:#8d5a3c");
part("left:41px;bottom:calc(60% + 30px);width:42px;height:17px;border-radius:20px 20px 4px 4px;background:#d8d2c4");
for (const x of [50, 66]) part(`left:${x}px;bottom:calc(60% + 21px);width:8px;height:3px;background:#1a1010`);
const hand = part("left:30px;bottom:24%;width:30px;height:20px;border-radius:10px;background:#8d5a3c"), other = part("left:66px;bottom:24%;width:30px;height:20px;border-radius:10px;background:#8d5a3c"), held = part("left:50px;bottom:calc(24% + 8px);width:24px;height:31px;border-radius:3px;background:#f6efe0;border:2px solid #27324f");
const counting = [
  held.animate([{ transform: "translateX(-9px) rotate(-10deg)" }, { transform: "translateX(9px) rotate(10deg)" }], { duration: 420, iterations: Infinity, direction: "alternate" }),
  hand.animate([{ transform: "translateY(0)" }, { transform: "translateY(-4px)" }], { duration: 420, iterations: Infinity, direction: "alternate" }),
  other.animate([{ transform: "translateY(-4px)" }, { transform: "translateY(0)" }], { duration: 420, iterations: Infinity, direction: "alternate" }),
];
const sign = el("div", "sign", "No returns on opened packs. Obviously.");
sign.append(el("small", "", "These are for looking. Cards in the app cost BB Points, not BB Coins."));
back.append(keeper, sign);

for (let i = 0; i < 7; i++) under.append(el("i"));
counter.append(under, stage);
const leave = el("button", "btn leave", "Back"), more = el("button", "btn more", "Another pack");
leave.onclick = () => out();
room.append(back, counter, leave);

const face = (c: Card): HTMLElement => {
  const f = el("span", "face");
  // (His team's color fills the card: the face stands on it.)
  f.style.background = `linear-gradient(${c.c} 55%,#0d1320)`;
  f.style.borderColor = c.c2;
  const img = Object.assign(document.createElement("img"), { src: (window as { PICS?: Record<string, string> }).PICS?.[`${c.id}.webp`] ?? `park/men/${c.id}.webp`, alt: "" }), num = el("em", "", c.j);
  f.append(img, num, el("b", "", c.n));
  return f;
};
let again = 0;
function lay() {
  more.remove();
  counting.forEach((a) => a.play());
  const pack = el("div", "pack"), flap = el("div", "flap"), cut = el("div", "cut");
  pack.append(el("div", "foil", "PACK DAY"), flap, cut);
  pack.setAttribute("role", "button");
  pack.tabIndex = 0;
  pack.setAttribute("aria-label", "A pack. Drag across its top to tear it open.");
  say.textContent = "Drag across the top";
  stage.replaceChildren(say, pack);
  let torn = 0, open = false;
  const show = () => {
    cut.style.width = `${torn * 100}%`;
    flap.style.clipPath = `polygon(${torn * 100}% 0,100% 0,100% 100%,${torn * 100}% 100%)`;
    if (torn >= TORN && !open) (open = true), deal(five(dayOf(new Date()), again));
  };
  const at = (e: PointerEvent) => {
    const r = pack.getBoundingClientRect();
    // (Anywhere on the upper half of it, or a little over: a thumb is not a knife.)
    if (e.clientY > r.top + r.height * 0.55 || e.clientY < r.top - 40) return;
    const was = torn;
    torn = tear(torn, (e.clientX - r.left) / r.width);
    if (torn > was) roomSound("tear", (torn - 0.5) * 0.6);
    show();
  };
  pack.onpointerdown = (e) => {
    if (!torn) roomSound("slide");
    pack.setPointerCapture(e.pointerId);
    at(e);
  };
  pack.onpointermove = (e) => e.buttons && at(e);
  pack.onkeydown = (e) => (e.key === "Enter" || e.key === " ") && ((torn = 1), show());
}
function deal(cards: Card[]) {
  const row = el("div", "cards");
  let turned = 0;
  say.textContent = "Tap a card";
  cards.forEach((c, i) => {
    const b = el("button", "card");
    b.style.animationDelay = `${i * 70}ms`;
    b.setAttribute("aria-label", "A card, face down");
    b.append(el("span", "down", "BB"), face(c));
    let taken = false;
    b.onclick = () => {
      if (taken) return;
      taken = true;
      roomSound("flip", (i - 2) / 4);
      const wait = waits(turned++);
      setTimeout(() => {
        b.classList.add("up");
        b.setAttribute("aria-label", `${c.n}, number ${c.j}, ${c.team}`);
        if (turned === HAND && row.querySelectorAll(".up").length === HAND) {
          counting.forEach((a) => a.pause());
          say.textContent = "That's the pack";
          room.append(more);
        }
      }, wait);
    };
    row.append(b);
  });
  stage.replaceChildren(say, row);
}
more.onclick = () => {
  again++;
  lay();
};
lay();
return () => {
  counting.forEach((a) => a.cancel());
  box.remove();
};
}

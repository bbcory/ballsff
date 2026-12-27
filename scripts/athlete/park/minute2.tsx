// The first minute as somebody new has it, for the other two games: park/minute2.html?door=three|foot&name=m3 : Park's page with nothing kept, the game tapped, and a person
// who does only what the screen tells him, a moment after it is there (nothing is said: he drags and taps what he sees, after &lost=8 seconds). A picture of every moment something new
// is there (&pics=0: none, only the time to the first basket, with a new player's thumb: up to 0.15 s off; the game stands still while it is taken); until his first basket or catch. (The Cage's: minute.tsx.)
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { ParkPlay } from "@/components/park/play";
import { FootballPark } from "@/components/park/football/page";
import { ParkGame } from "@/lib/park/game/game";
import { edges } from "./edges";
import { AirPractice } from "@/lib/rebuild/play/air-practice";
const q = new URLSearchParams(location.search), lot = q.get("door") === "lot", cage = q.get("door") === "cage", foot = q.get("door") === "foot" || lot, name = q.get("name") ?? "m2", upTo = Number(q.get("for") ?? 40), lost = Number(q.get("lost") ?? 8);
if (sessionStorage.getItem("once") !== location.search) { sessionStorage.setItem("once", location.search); for (const k of Object.keys(localStorage)) localStorage.removeItem(k); localStorage.setItem("bb-arcade", "1"); if (q.has("old")) localStorage.setItem("bb-park-first-basket", JSON.stringify(Object.fromEntries(["three", "cage", "one", "hoops"].map((k) => [k, "done"])))); if (q.get("knows")) localStorage.setItem("bb-hoop-thumb", JSON.stringify(Object.fromEntries(q.get("knows")!.split(",").map((k) => [k, 9])))); location.reload(); await new Promise(() => undefined); }
let sim: ParkGame["sim"] | null = null, air: AirPractice | null = null, balls = 0, lastEnd = ""; const step0 = ParkGame.prototype.step, air0 = AirPractice.prototype.step;
ParkGame.prototype.step = function (this: ParkGame) { if (q.has("win") && sim !== this.sim) this.sim.score[0] = Number(q.get("win")); sim = this.sim; if (!frozen) step0.call(this); };
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms)); let n = 0, paused = 0, t0 = 0, frozen = false;
const word = () => document.querySelector("[role=status].absolute .font-display")?.textContent ?? "";
const sent: Record<string, number> = {};
AirPractice.prototype.step = function (this: AirPractice) {
  if (frozen) return; if (air !== this) (air = this), balls++, (sent["run"] = sent["jump"] = sent["take"] = 0);
  // (Football's thumb goes to the engine: he reads the word, and 0.7 s later he does it; the first time it takes him 1.2.)
  const w = word(), k = /^Caught/.test(w) ? "take" : /^Run/.test(w) ? "run" : /^Jump/.test(w) ? "jump" : ""; if (k) sent[k] = (sent[k] ?? 0) + 1 / 60;
  const b = this.free.ball as { aim: { x: number; y: number; t: number } } | null, m = this.me;
  if ((sent["take"] ?? 0) > 0.5 && this.carry) this.thumb(0, 1);
  else if (b && (sent["run"] ?? 0) > (balls > 1 ? 0.5 : 1.0)) { const [dx, dy] = [b.aim.x - m.x, b.aim.y - m.y], d = Math.hypot(dx, dy); this.thumb(...(d > 0.5 ? [dx / d, dy / d] : [0, 0]) as [number, number]); }
  if (k === "jump" && (sent["jump"] ?? 0) > 0.3 && !m.leap) this.press("jump");
  air0.call(this);
  const e = this.end ? `${balls}: ${this.end.kind}` : ""; if (e && e !== lastEnd) (lastEnd = e), console.log("BALL", e, "at", sec());
};
const sec = () => ((performance.now() - t0 - paused) / 1000).toFixed(1);
const snap = async (why: string) => { if (q.has("edges")) edges(why); if (q.get("pics") === "0") return; const t = performance.now(); frozen = true; document.title = `snap:${name}-${String(++n).padStart(2, "0")}`; while (document.title !== "snapped") await wait(20); frozen = false; paused += performance.now() - t; console.log(`PIC ${n} at ${sec()} s: ${why}`); };
Element.prototype.setPointerCapture = () => undefined;
const send = (el: Element, type: string, x: number, y: number, id: number) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, clientX: x, clientY: y, pointerType: "touch", isPrimary: true }));
const drag = async (x: number, y: number, dx: number, dy: number, id: number, hold = 0) => { const el = document.elementFromPoint(x, y)!; send(el, "pointerdown", x, y, id); for (let i = 1; i <= 6; i++) (send(el, "pointermove", x + (dx * i) / 6, y + (dy * i) / 6, id), await wait(16)); if (hold) await wait(hold); send(el, "pointerup", x + dx, y + dy, id); };
const button = (re: RegExp) => [...document.querySelectorAll("button")].find((b) => re.test(b.getAttribute("aria-label") ?? b.textContent ?? "") && b.getBoundingClientRect().width > 60);
if (!foot) {
  const off = () => (q.get("pics") === "0" ? Math.round((Math.random() - 0.5) * 300) : 0); let busy = false, held = (q.get("knows") ?? "").split(",").includes("shoot"), idle = performance.now(), turn = 0;
  setInterval(() => void (async () => {
    if (busy || !sim || !t0 || /Loading the court/.test(document.body.textContent ?? "")) return void (idle = performance.now() * (busy ? 0 : 1) || idle); const k = document.querySelector<HTMLElement>("[data-lesson]")?.dataset["lesson"];
    if (!k && performance.now() - idle < lost * 1000) return; busy = true; await wait(k === "steal" ? 450 : k ? 1200 : 0); const W = innerWidth, H = innerHeight;
    if (k === "attack" || k === "block" || k === "cut") await drag(W * 0.7, H * 0.7, 0, -90, 7);
    else if (k === "cross" || k === "stay") await drag(W * 0.7, H * 0.6, 90, 0, 7);
    else if (k === "back") await drag(W * 0.7, H * 0.5, 0, 90, 7);
    else if (k === "steal" || k === "take") { const b = button(/^Steal$/i); if (b) { const r = b.getBoundingClientRect(); send(b, "pointerdown", r.x + 30, r.y + 30, 6); await wait(80); send(b, "pointerup", r.x + 30, r.y + 30, 6); } }
    else if (k === "pass" || k === "call") await drag(W * 0.7, H * 0.55, 0, 0, 7);
    else if (k === "walk") await drag(140, H * 0.65, 50, -20, 5, 500);
    else if (k === "guard") await drag(140, H * 0.65, 30, -40, 5, 900);
    // (He holds it, and lets go when the light is in the gold: near enough.)
    else if (k === "shoot") { const b = button(/^Shoot$/i); if (b) { const r = b.getBoundingClientRect(); send(b, "pointerdown", r.x + 40, r.y + 40, 6); await wait(400); if (!held) (held = true), await snap("he holds SHOOT"); await wait(200 + off()); send(b, "pointerup", r.x + 40, r.y + 40, 6); } }
    // (Nothing said: a drag on the left, then a tap on the biggest button.)
    else if (turn++ % 2 === 0) await drag(140, H * 0.65, 50, -20, 5, 700);
    else { const b = button(/^(Shoot|Contest|Steal)$/i); if (b) { const r = b.getBoundingClientRect(); send(b, "pointerdown", r.x + 40, r.y + 40, 6); if (q.has("lets") && b.getAttribute("aria-label") === "Shoot") { const him = sim!.ents.find((e) => sim!.park!.people.has(e.i))!; for (let i = 0; i < 100 && !him.shot; i++) await wait(30); for (let i = 0; i < 900 && him.shot && him.shot.rel < 0 && him.shot.t < him.shot.ideal + Number(q.get("lets")); i++) await wait(12); } else await wait(held && b.getAttribute("aria-label") === "Shoot" ? 600 + off() : 120); send(b, "pointerup", r.x + 40, r.y + 40, 6); } }
    console.log("DID", k ?? "something of his own", "at", sec()); await wait(700); idle = performance.now() - (k ? 0 : lost * 1000 - 1500); busy = false;
  })(), 100);
}
// (&old=1: the wide gold of a first game is over.)
// (&lets=3: he lets go so many steps after the top of the jump, by the game's own clock: on a slow machine 0.6 s of ours is nothing.)
// (&door=lot: five on five at the Lot, a play picked whenever he is asked; &door=cage; &win=19: so many points already; &pause=1: and the pause menu at the end.)
if (lot) setInterval(() => { const b = document.querySelector<HTMLElement>('[aria-label="Pick a play"] button, [aria-label^="Pick"] button'); if (/Loading the field/.test(document.body.textContent ?? "")) return void delete document.body.dataset["asked"]; if (!b && Math.random() < 0.06) { const c = document.querySelectorAll("canvas"), el = document.elementFromPoint(innerWidth * 0.5, innerHeight * 0.5) ?? c[0]!; send(el, "pointerdown", innerWidth * 0.5, innerHeight * 0.5, 9); setTimeout(() => send(el, "pointerup", innerWidth * 0.5, innerHeight * 0.5, 9), 60); } if (b && performance.now() - Number(document.body.dataset["asked"] ?? (document.body.dataset["asked"] = String(performance.now()))) > 2500) (b.click(), delete document.body.dataset["asked"]); }, 200);
if (q.get("foe") === "red") { const st = document.createElement("style"); st.textContent = "[data-foe-bar]{--primary:var(--destructive)}"; document.head.append(st); } // (&foe=red: the other man's bar in red, to compare.)
const root = createRootRoute({ component: () => (foot ? <FootballPark onClose={() => undefined} /> : <ParkPlay onClose={() => undefined} />) }), router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ["/"] }) });
createRoot(document.getElementById("root")!).render(<div className="rebuild gmd"><RouterProvider router={router as never} /></div>);
const card = () => [...document.querySelectorAll("button")].find((b) => ((foot && !lot) || cage ? /^One on one/i.test(b.getAttribute("aria-label") ?? "") : /^Play$/.test((b.textContent ?? "").trim()))); for (let i = 0; !card() && i < 200; i++) await wait(50); await wait(1500); if (!card()) console.log("BUTTONS", [...document.querySelectorAll("button")].map((b) => b.textContent).join(" | "));
t0 = performance.now(); await snap("Park's page, never played"); paused = 0; t0 = performance.now(); card()!.click();
const read = () => new Set([...document.querySelectorAll<HTMLElement>("#root *, body > div *")].filter((e) => [...e.children].every((x) => x.tagName === "svg") && e.textContent?.trim() && !e.closest("style,script")).filter((e) => { const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; if (r.width < 2 || x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false; for (let p: HTMLElement | null = e; p; p = p.parentElement) { const c = getComputedStyle(p); if (c.visibility === "hidden" || c.display === "none" || Number(c.opacity) < 0.15) return false; } return true; }).map((e) => e.textContent!.trim().replace(/\s+/g, " ").slice(0, 60)));
const since = new Map<string, string>(), seen = new Set<string>(); let last = 0, over = false;
while (Number(sec()) < upTo && !over) {
  const now = read(), fresh = [...now].filter((w) => !since.has(w)); for (const w of fresh) since.set(w, sec());
  for (const [w, at] of since) if (!now.has(w)) { if (!/^\d+(\.\d)?$/.test(w)) console.log(`READ ${at} to ${sec()} s: ${w}`); since.delete(w); }
  const fresh2 = fresh.filter((w) => !/^\d+(\.\d)?$/.test(w) && !seen.has(w)); fresh2.forEach((w) => seen.add(w));
  if (fresh2.length || Number(sec()) - last > (lot ? 1.5 : 4)) { await wait(120); last = Number(sec()); await snap(fresh2.join(" | ").slice(0, 160) || "as before"); }
  // (&soon=1: a picture of a ring that is half full, and of the same button gold.)
  if (q.has("soon")) for (const b of document.querySelectorAll<HTMLElement>(".nbp-shoot")) { const f = Number(b.style.getPropertyValue("--soon")), i = b.dataset["in"], k = `${b.textContent} ${i}`; if ((i === "best" || (i === "soon" && f > 0.4)) && !seen.has(k)) (seen.add(k), await snap(k)); }
  // (&shots=1: his shot and the other man's, near and far, and each a moment after.)
  if (q.has("shots") && sim) for (const e of sim.ents) { const sh = e.shot, d = sh && sim.ents[e.man], me = sim.ents.find((m) => sim!.park!.people.has(m.i)); if (!sh || !d || !me || sh.rel >= 0 || sh.kind !== "jumper" || sh.t < sh.ideal * 0.55 || (e.team === 1 ? d !== me : e !== me)) continue; const far = Math.hypot(e.x - d.x, e.y - d.y), k = `${e.team ? "his" : "mine"} ${far < 4.5 ? "near" : "far"}`; if (!seen.has(k)) { seen.add(k); await snap(`SHOT ${k} ${far.toFixed(1)} ft`); for (let i = 0; i < 400 && e.shot && e.shot.rel < 0; i++) await wait(16); await wait(260); await snap(`AFTER ${k}`); } }
  // (&mate=1: a teammate steals it, then dunks, as the game would tell it: to see what stands over him.)
  if (q.has("mate") && sim && Number(sec()) > 9 && !document.body.dataset["mate"]) { document.body.dataset["mate"] = "1"; const m = sim.ents.find((e) => e.team === 0 && e.i !== sim!.ctrl[0] && e.i !== sim!.ctrl[1])!; sim.events.push({ k: "steal", n: sim.n, by: m.i, e: sim.ents.find((e) => e.team === 1)!.i, how: "strip" } as never); await wait(260); await snap("a teammate's steal"); }
  if (q.has("shots") && ["mine near", "mine far", "his near", "his far"].filter((k) => seen.has(k)).length >= Number(q.get("shots"))) break;
  over = lot ? false : foot ? !!air?.carry?.over : !q.has("on") && !!sim && sim.score[0] > 0; await wait(q.has("soon") || q.has("shots") ? 16 : 60);
}
if (q.has("pause")) { document.querySelector<HTMLElement>('[aria-label="Pause"]')?.click(); await wait(400); await snap("paused"); }
await wait(500); await snap(foot ? `ball ${lastEnd}` : `score ${sim?.score.join(" to ")}`); for (const [w, at] of since) console.log(`READ ${at} on: ${w}`);
console.log(`MINUTE: ${over ? "first basket or catch" : "nothing yet"} at ${sec()} s, ${n} pictures`); document.title = "done";

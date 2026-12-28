// The story's faces, to look at: /moods.html?arcade=1&who=bell,manny,mom (a row each, every mood), or &scene=1 (two people talk; window.GO(seconds) goes on and draws).
// Made and drawn by the career's own view, so what is seen here is what the story shows. Nothing of the app.
import { loadPrints, loadStreet, piecesOf } from "@/components/park/clothes/wear";
import { type Mood, MOODS } from "@/components/rebuild/athlete/mood";
import { want } from "@/components/rebuild/athlete/packs";
import { modelOf } from "@/components/career/tale/people";
import { lookPatch, PlayerView } from "@/components/career/player3d-view";
import { faceOf, type TaleFace } from "@/lib/career/tale/faces";
import * as WHO from "@/lib/career/tale/who";

const q = new URLSearchParams(location.search), scene = q.get("scene") === "1";
const page = document.getElementById("c") as HTMLCanvasElement, x = page.getContext("2d")!;
const [W, H] = [(page.width = innerWidth), (page.height = innerHeight)];
page.style.width = `${W}px`;
const plain = { c: "#4a5262", c2: "#d6d9df", word: "" };
const people = (q.get("who") ?? "bell,manny,dana").split(",").map((id) => {
  const f = faceOf(id) ?? (Object.values(WHO).flat() as TaleFace[]).find((o) => o && typeof o === "object" && o.id === id);
  if (!f) throw new Error(`nobody called ${id}`);
  return f;
});
// (A sheet is of moods, not of a blink that happened to come.)
if (!scene) Object.assign(globalThis, { ARCADE_STILL: true });
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
await want("nba-talk");
const SIZE = 560, view = new PlayerView(SIZE) as Any;
for (const [i, f] of people.entries()) {
  const m = modelOf({ id: f.id, name: f.name, seed: 7 + i, skin: f.look.skin, mate: false, who: { face: f, outfit: f.wear["usual"], mate: false, sport: "nba" } } as Any, { sport: "nba", num: "1", age: 20, body: { ht: 76, wt: 200 } } as Any, plain, true);
  const g = m.model.gear["home"] ?? {};
  await Promise.all([loadPrints().catch(() => undefined), loadStreet(0, piecesOf({ top: g["clTop"], low: g["clLow"], chain: g["clChain"], shoes: g["clShoes"], bag: g["clBag"] } as Any)).catch(() => undefined)]);
  await view.bring(f.id, { id: f.id, last: "", num: "1", ht: f.ht, wt: f.wt, look: lookPatch(m.model as Any, g), colors: m.colors, sport: "nba", wear: g }, (i * 0.37) % 1);
}
/** One picture of somebody, `dt` on. */
const shoot = (id: string, dt: number, turn: number, close: boolean) => {
  if (view.talker !== view.cast.get(id).talker) view.turnOf(id, turn);
  if (close) view.to = [0.955, Number(q.get("near") ?? 0.74)], (view.at = [...view.to]);
  view.turnTo = view.turn = turn;
  view.draw(dt);
};
const label = (t: string, px: number, py: number) => ((x.font = "600 13px system-ui"), (x.fillStyle = "#fff"), (x.textAlign = "center"), x.fillText(t, px, py));

if (!scene) {
  const only = (q.get("moods")?.split(",") ?? MOODS) as Mood[], w = W / only.length, h = H / people.length;
  for (const [row, f] of people.entries()) for (const [col, m] of only.entries()) {
    view.turnOf(f.id), view.feel(`${m}:10`), view.faced.still();
    for (let i = 0; i < 6; i++) shoot(f.id, 0.03, Number(q.get("turn") ?? 0.22), true);
    const k = Math.min(1, w / h), s = SIZE;
    x.fillStyle = "#c9b7a4", x.fillRect(col * w, row * h, w - 2, h - 2);
    x.drawImage(view.canvas, (s - s * k) / 2, 0, s * k, s, col * w, row * h, w - 2, h - 2);
    label(row ? m : `${m}`, col * w + w / 2, row * h + h - 8);
  }
  Object.assign(window, { READY: true });
} else {
  type Line = [who: number, mood: Mood, says: string, reacts: Mood];
  const LINES: Line[] = [
    [1, "smile", "Oh, hello! I brought you a towel.", "surprised"],
    [0, "thinking", "A towel. It's not even raining.", "smile"],
    [1, "laugh", "It will be, once Coach sees your free throws!", "annoyed"],
    [0, "annoyed", "That's not funny, Manny.", "worry"],
    [1, "worry", "You okay? You look tired.", "sad"],
    [0, "sad", "My grandma's in the hospital.", "sad"],
    [1, "surprised", "What? Why didn't you say something?", "calm"],
    [0, "smile", "I just did. Thanks for the towel.", "smile"],
  ];
  const long = (t: string) => Math.max(1.2, t.split(/\s+/).length * 0.34), pics = people.slice(0, 2).map(() => Object.assign(document.createElement("canvas"), { width: SIZE, height: SIZE }));
  let [n, t] = [-1, 9];
  const GO = (dt: number) => {
    t += dt;
    if (n < 0 || t > long(LINES[n]![2]) + 0.7) {
      n = (n + 1) % LINES.length, (t = 0);
      const [who, mood, says, reacts] = LINES[n]!;
      view.cast.get(people[who]!.id).faced.feels(mood);
      view.cast.get(people[who]!.id).talker.speaks(true), view.cast.get(people[1 - who]!.id).talker.speaks(false);
      view.cast.get(people[1 - who]!.id).faced.listens(reacts, 0.6);
    }
    const [who, , says] = LINES[n]!;
    if (t > long(says)) view.cast.get(people[who]!.id).talker.speaks(false);
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#6f5a4a"), g.addColorStop(1, "#c9a583"), (x.fillStyle = g), x.fillRect(0, 0, W, H);
    people.slice(0, 2).forEach((f, i) => {
      shoot(f.id, dt, i ? -0.42 : 0.42, true);
      const c = pics[i]!.getContext("2d")!;
      c.clearRect(0, 0, SIZE, SIZE), c.drawImage(view.canvas, 0, 0);
      const s = H * 1.0;
      x.drawImage(pics[i]!, i ? W - s : 0, H - s, s, s);
    });
    x.fillStyle = "rgba(20,22,30,.82)", x.fillRect(0, H - 62, W, 62);
    x.font = "700 13px system-ui", (x.fillStyle = "#f0b84a"), (x.textAlign = "left"), x.fillText(people[who]!.name.toUpperCase(), 22, H - 40);
    x.font = "600 19px system-ui", (x.fillStyle = "#fff"), x.fillText(says.slice(0, Math.ceil(t * 26)), 22, H - 16);
  };
  GO(1 / 60);
  Object.assign(window, { GO, READY: true });
  if (q.get("still") !== "1") {
    let last = performance.now();
    const run = (at: number) => (requestAnimationFrame(run), GO(Math.min(0.05, (at - last) / 1000)), (last = at));
    requestAnimationFrame(run);
  }
}
document.title = "done";

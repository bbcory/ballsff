// The creator's own view of him, close and full: /view.html?s=nba&skin=8d5a3c&hair=short&beard=stubble&shots=full,head
// name=x saves the picture (source/shots/x.png); err shows what went wrong.
import { PlayerView, type Shot } from "@/components/career/player3d-view";
const q = new URLSearchParams(location.search);
const sport = (q.get("s") ?? "nba") as "nba" | "nfl";
const shots = (q.get("shots") ?? "full,body,head").split(",") as Shot[];
const cs: HTMLCanvasElement[] = [];
const views = shots.map((shot) => {
  const c = document.createElement("canvas");
  c.style.width = `${q.get("w") ?? 430}px`;
  document.body.append(c);
  cs.push(c);
  const v = new PlayerView(c);
  if (q.get("turn")) v.spin(Number(q.get("turn")));
  void v.show({ id: "lab1", last: "HOLLOWAY", num: "4", ht: 78, wt: sport === "nfl" ? 225 : 210, sport, look: { skin: `#${q.get("skin") ?? "8d5a3c"}`, hair: { style: (q.get("hair") ?? "short") as never, color: "#15100d" }, face: { style: (q.get("beard") ?? "stubble") as never, color: "#15100d" }, shoe: "#f4f4f2" }, colors: { c: "#8a1538", c2: "#f4f4f2", word: "MORRIS" }, wear: JSON.parse(q.get("wear") ?? "{}") }).then(() => (v.look(shot), q.get("turn") && v.spin(Number(q.get("turn")))));
  return v;
});
const save = () => requestAnimationFrame(() => {
  const o = document.createElement("canvas");
  o.width = cs.reduce((a, c) => a + c.width, 0);
  o.height = cs[0]!.height;
  const x = o.getContext("2d")!;
  x.fillStyle = "#23262d";
  x.fillRect(0, 0, o.width, o.height);
  let at = 0;
  for (const c of cs) (x.drawImage(c, at, 0), (at += c.width));
  o.toBlob(async (b) => (await fetch(`/shot?name=${q.get("name") ?? "view"}`, { method: "POST", body: b }), (document.title = "done")));
});
const t = setInterval(() => {
  if (!views.every((v) => v.ready)) return;
  clearInterval(t);
  setTimeout(save, Number(q.get("wait") ?? 2600));
}, 100);

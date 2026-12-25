// A pack's contact sheet: every move, six moments, on a slim man and a heavy one, with what the bar said. To be looked through by eye.
// sheet.html?pack=nba-dunks&from=0&n=12 -> source/shots/sheets/nba-dunks-0.png. &turn=0.5 which side (radians), &only=d_axe,d_pike, &k=8 moments.
// &core=nba&re=^l_ does it for core moves instead.
import { Show } from "./phone/moves";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { ARCADE as HOOPS } from "@/components/rebuild/athlete/arcade-moves-data";
import { footballRows } from "@/components/rebuild/athlete/football-set";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { packNames, want, type PackId } from "@/components/rebuild/athlete/packs";
localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search), N = (k: string, d: number) => Number(q.get(k) ?? d);
const core = q.get("core"), pack = q.get("pack") ?? `core-${core}`, sport = (core ?? pack.slice(0, 3)) as "nba" | "nfl";
await Promise.all([loadAthletes(sport), loadHero(1, sport === "nfl"), core ? null : want(pack as PackId)]);
const why = (await fetch(`/phone/bar/${pack}.json`).then((r) => r.json()).catch(() => ({}))) as Record<string, string[]>;
const re = new RegExp(q.get("re") ?? ".");
let list: [string, string][] = core ? Object.keys(sport === "nba" ? HOOPS : footballRows()).filter((x) => re.test(x)).map((x) => [x, ""]) : packNames(pack as PackId).filter(([, n]) => n);
if (q.has("only")) list = list.filter(([id]) => q.get("only")!.split(",").includes(id));
const from = N("from", 0), rows = list.slice(from, from + N("n", 12)), K = N("k", 6);
const cv = document.getElementById("c") as HTMLCanvasElement;
const [w, h] = [190, 230], top = 20;
const out = document.createElement("canvas");
[out.width, out.height] = [w * K * 2 + 8, rows.length * (h + top)];
const g = out.getContext("2d")!;
g.fillStyle = "#111"; g.fillRect(0, 0, out.width, out.height);
rows.forEach(([id, name], r) => {
  for (const [side, size] of [[0, 0], [1, 2]] as const) {
    const s = new Show(cv, sport, id, size, false) as any;
    s.turn = N("turn", 0.55);
    const T = s.secs(), start = s.men.length > 1 ? 0 : 0.35;
    let t = 0;
    for (let k = 0; k < K; k++) {
      const to = start + 0.04 + (T - 0.06) * ((k + 0.35) / (K - 0.3));
      while (t < to) (s.frame(1 / 60), (t += 1 / 60));
      s.frame(1e-4);
      g.drawImage(cv, side * (w * K + 8) + k * w, r * (h + top) + top, w, h);
    }
    s.end();
  }
  const bad = why[id] ?? [];
  g.font = "600 14px system-ui"; g.fillStyle = bad.length ? "#ffb454" : "#cfe3ff";
  g.fillText(`${id}  ${name}  ${bad.join("; ")}`.slice(0, 260), 6, r * (h + top) + 15);
});
await fetch(`/shot?name=sheets/${pack}-${q.get("tag") ?? from}`, { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((b) => ok(b!))) });
document.title = `done ${list.length}`;

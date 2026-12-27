// TWO ON TWO as somebody new has it: park/two-minute.html?name=tm&for=300 : football's Park page with nothing kept, the card tapped, and a thumb that goes the way it is shown, a little late,
// and tries to get free after it. A picture of every moment something new stands there, until the first drive is over. (&good=1: a better thumb. &old=1: he has played it before.)
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { FootballPark } from "@/components/park/football/page";
import { TwoOnTwo } from "@/lib/rebuild/play/two-on-two";
const q = new URLSearchParams(location.search), name = q.get("name") ?? "tm", upTo = Number(q.get("for") ?? 300), wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
if (sessionStorage.getItem("once") !== location.search) { sessionStorage.setItem("once", location.search); for (const k of Object.keys(localStorage)) localStorage.removeItem(k); localStorage.setItem("bb-arcade", "1"); if (q.has("old")) localStorage.setItem("bb.park.two", JSON.stringify({ row: 2, best: 3, played: true })), localStorage.setItem("bb.park.one.best", "14"); location.reload(); await new Promise(() => undefined); }
let frozen = false, n = 0, sim: TwoOnTwo | null = null, leg = 0, up = false, till = 0, wild: [number, number] = [0, 0], cut = -9, lunges = 0; const step0 = TwoOnTwo.prototype.step;
TwoOnTwo.prototype.step = function (this: TwoOnTwo) {
  if (frozen) return; if (sim !== this) (sim = this), (leg = 0), (up = false), (till = 0), (cut = -9), (lunges = 0);
  const m = this.me, b = this.free.ball, good = q.has("good");
  if (this.carry && !this.carry.over && this.wr === m) { const l = this.free.events.filter((e) => e.startsWith("lunge:")).length; if (l > lunges) (lunges = l), (cut = this.t + 0.3); const c = this.t >= cut && this.t < cut + 0.24; this.thumb(c ? (m.x < 9 ? 1 : -1) : 0, c ? 0.2 : 1); }
  else if (this.flying && b && this.wr === m) { const left = b.aim.t - this.free.t, dx = b.aim.x - m.x, dy = b.aim.y - 0.3 - m.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / Math.max(0.1, left) / m.top + 0.03); this.thumb((dx / d) * k, (dy / d) * k); if (!up && left <= 0.29) (up = true), this.press("jump"); }
  else if (!this.end && this.gone0 && this.phase !== "pre") { const y = this.ways.you, p = y[Math.min(leg + 1, y.length - 1)]!, d = Math.hypot(p[0] - m.x, p[1] - m.y) || 1; if (leg < y.length - 1) { if (d < 1) leg++; this.thumb((p[0] - m.x) / d, (p[1] - m.y) / d); } else { if (this.t > till) (till = this.t + (good ? 0.8 : 1.2)), (wild = [(this.cb1.x > m.x ? -1 : 1) * (m.x < 6 ? -1 : m.x > 47 ? 1 : 1), 0.2]); this.thumb(...wild); } }
  else this.thumb(0, 0);
  step0.call(this);
};
const snap = async (why: string) => { frozen = true; await wait(50); document.title = `snap:${name}-${String(++n).padStart(2, "0")}`; while (document.title !== "snapped") await wait(20); frozen = false; console.log(`PIC ${n}: ${why}`); };
const root = createRootRoute({ component: () => <FootballPark onClose={() => undefined} /> }), router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ["/"] }) });
createRoot(document.getElementById("root")!).render(<div className="rebuild gmd"><RouterProvider router={router as never} /></div>);
const card = () => [...document.querySelectorAll("button")].find((b) => /^Two on two/i.test(b.getAttribute("aria-label") ?? "")); for (let i = 0; !card() && i < 400; i++) await wait(50); await wait(1500);
await snap("the page"); if (q.has("page")) { document.title = "done"; await wait(1e6); } card()!.click();
const face = () => [...document.querySelectorAll("button")].find((b) => b.hasAttribute("aria-pressed")); for (let i = 0; !face() && i < 100; i++) await wait(50); if (face()) { await wait(600); await snap("who throws"); face()!.click(); }
const read = () => [...document.querySelectorAll<HTMLElement>("[role=status], .one-word, [data-way]")].filter((e) => { const c = getComputedStyle(e); return c.visibility !== "hidden" && e.getBoundingClientRect().width > 2; }).map((e) => (e.textContent ?? "").trim().replace(/\s+/g, " ")).filter(Boolean);
const seen = new Set<string>(), t0 = performance.now(); let stood = false, gold = false, opened = false, later = 0;
while (performance.now() - t0 < upTo * 1000) {
  const now = read().filter((w) => !seen.has(w) && !/Loading|Getting/.test(w)); now.forEach((w) => seen.add(w));
  if (now.length) { await wait(140); await snap(now.join(" | ")); }
  const s = sim as TwoOnTwo | null; if (s && !stood && s.phase === "pre" && !/Loading the field/.test(document.body.innerText)) (stood = true), await wait(250), await snap("they stand there"); if (s && !gold && s.seesMe) (gold = true), await snap("GOLD"); if (s && !opened && s.phase !== "pre" && s.gone0 && s.t > 1.1 && !s.seesMe) (opened = true), await snap("he isn't open");
  const next = [...document.querySelectorAll("button")].find((b) => /^(Next one|Again)/.test(b.getAttribute("aria-label") ?? "")); if (next) { if (++later > 60) { await snap("the end"); break; } }
  await wait(16);
}
document.title = "done";

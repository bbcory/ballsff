// The Park's shot bar on paper (Cory, Dec 26: the gold's size is his rating, what is let go in it goes in, a man on him shrinks it; the same for the other man's shot):
// shot-paper.html?on=<picture>&x=55&y=60&gold=20&was=40&fill=60&who=me|him|him2&word=CONTESTED&line=52 . All in % of the picture and of the bar. Never in the app.
import "@/styles.css";
import { createRoot } from "react-dom/client";
const q = new URLSearchParams(location.search), n = (k: string, d: number) => Number(q.get(k) ?? d), who = q.get("who") ?? "me", mid = 76, gold = n("gold", 34), was = n("was", gold), fill = n("fill", 50), line = q.has("line") ? n("line", 0) : null;
const c = who === "him2" ? "#ff7a2f" : "#f2b41f", H = 132;
/** The bar as it is in the game; new is the hollow part: how big the gold was before somebody got to him. */
const Bar = () => <div style={{ position: "absolute", left: `${n("x", 50)}%`, top: `${n("y", 50)}%`, transform: "translate(-50%,-50%)", width: 26, height: H, borderRadius: 8, overflow: "hidden", background: "rgb(8 11 20 / .92)", border: `3px solid ${line === null ? "#fff" : line >= mid - gold / 2 && line <= mid + gold / 2 ? c : "#e5484d"}`, boxShadow: "0 2px 10px rgb(0 0 0 / .6)" }}>
  {was > gold && <i style={{ position: "absolute", left: 0, right: 0, bottom: `${mid - was / 2}%`, height: `${was}%`, border: `2px dashed ${c}`, opacity: 0.75, borderRadius: 3, background: `repeating-linear-gradient(135deg, transparent 0 5px, ${c}33 5px 8px)` }} />}
  <i style={{ position: "absolute", left: 0, right: 0, bottom: `${mid - gold / 2}%`, height: `${gold}%`, background: c, boxShadow: `0 0 0 2px #080b14, 0 0 10px ${c}` }} />
  <i style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: `${line ?? fill}%`, background: "rgb(255 255 255 / .42)", borderTop: "5px solid #fff" }} />
</div>;
const word = q.get("word");
createRoot(document.getElementById("root")!).render(<div className="rebuild gmd relative overflow-hidden" style={{ width: 844, height: 390, background: `url(/pic/${q.get("on")}.png) center/100% 100%` }}><Bar />
  {word && <span className="absolute whitespace-nowrap font-display leading-none" style={{ left: `${n("wx", n("x", 50))}%`, top: `${n("wy", n("y", 50) - 26)}%`, transform: "translate(-50%,-50%)", fontSize: 34, color: "#fff", textShadow: "0 2px 5px #000, 0 0 2px #000" }}>{word}</span>}</div>);
setTimeout(() => (document.title = "done"), 1500);

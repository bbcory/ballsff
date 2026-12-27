// One scene of the story as the career shows it (components/career/tale/tale-view.tsx), alone, with whoever speaks live: tale-ui.html?kind=talk|faceoff[&sport=nfl][&place=home].
import "@/styles.css";
import { useState } from "react";
import { createRoot } from "react-dom/client";
localStorage.setItem("bb-arcade", "1");
const { TaleView } = await import("@/components/career/tale/tale-view");
const q = new URLSearchParams(location.search), sport = q.get("sport") === "nfl" ? "nfl" : "nba", face = q.get("kind") === "faceoff";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const look = { skin: "#8d5a3c", head: "", face: {}, hair: { style: "short", color: "#17120f" }, beard: { style: "none", color: "#17120f" }, brow: { style: 1, color: "#17120f" }, eye: "#3a2718", frame: "", flesh: {}, marks: {}, shape: {}, tattoos: {} };
const save = { seed: 11, player: { id: "me-1", sport, first: "Jordan", last: "Rivers", num: "7", age: 17, body: { ht: 76, wt: 205, hand: "right" }, look, gear: {} }, story: { step: 1, log: [], queue: [] }, tale: { v: 1, people: { bell: { id: "bell", name: "Bell", where: "team" }, manny: { id: "manny", name: "Manny", where: "team" } } } } as Any;
const b = (id: string, name: string, t: string, mood?: string) => ({ who: id === "me" ? "me" : "anon", ...(id === "me" ? {} : { id }), name, t, ...(mood ? { mood } : {}) });
const talk = [b("bell", "Bell", "I don't know. Coach had me on the second team all week.", "hurt"), b("me", "Jordan", "Yeah. I saw the sheet."), b("manny", "Manny", "Thirty-one points last night and he still says box out.", "proud"), b("bell", "Bell", "We'll see on Friday.", "tense")];
const scene = { id: "nba.bell.test", kind: "scene", from: "anon", name: "Bell", place: q.get("place") ?? "gym", title: "After practice", at: 1, when: "This week", beats: face ? [b("bell", "Bell", "You know who's guarding you tonight.", "tense")] : talk, choices: face ? [{ id: "a", t: "Good. I was hoping." }, { id: "b", t: "Say it after the game." }] : undefined, tale: { kind: face ? "faceoff" : "talk", thread: "bell", with: face ? ["bell"] : ["bell", "manny"] } } as Any;
const App = () => { const [on, set] = useState(true); return on ? <TaleView scene={scene} save={save} colors={{ c: "#1f5fae", c2: "#f0b84a", word: "HAR" }} more={0} onDone={() => set(false)} onLater={() => set(false)} /> : <p style={{ padding: 40 }}>THE END</p>; };
createRoot(document.getElementById("root")!).render(<App />); document.title = "up";

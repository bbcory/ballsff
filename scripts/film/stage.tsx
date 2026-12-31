/** A story scene with two people in it, for a picture. Never shipped. */
/* eslint-disable @typescript-eslint/no-explicit-any */
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { StoryView } from "@/components/career/story-view";
import { CHARACTER_BADGES } from "@/lib/career/character";
import { newCareer } from "@/lib/career/core";
import { blankBuild, setCeil, tableOfTest } from "@/lib/career/math-test-help";
import { attrsOf } from "@/lib/career/math";
import { mockEngine, mockWorld } from "@/lib/career/mock";
import { loadScenes } from "@/lib/career/story";

localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search), sport = "nfl" as const;
const e = mockEngine(sport), k: any = { engine: { ...e, badges: [...e.badges, ...CHARACTER_BADGES] }, world: mockWorld(sport), scenes: await loadScenes(sport) };
const t = tableOfTest(k, sport);
let b = blankBuild(t);
for (const a of attrsOf(t)) b = setCeil(t, b, a, 84);
const LOOK: any = { skin: "#a87450", head: "a", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} };
const save = newCareer(k, sport, 0, { first: "Test", last: "Player", num: "7", town: "Morristown", origin: "smalltown", build: b, look: LOOK, gear: {} }, 2026, 7, 0);
const scene: any = { id: "x", kind: "scene", from: "coach", name: "Coach Reyes", place: q.get("place") ?? "locker", title: "After practice", at: 0, when: "Week 3", beats: [{ who: "coach", name: "Coach Reyes", t: "You were early again. I noticed." }], choices: [{ id: "a", t: "I want the job." }, { id: "b", t: "Just doing my work." }] };
createRoot(document.getElementById("root")!).render(<RouterProvider router={createRouter({ routeTree: createRootRoute({ component: () => <div className="rebuild gmd"><StoryView scene={scene} save={save} me={save.player} colors={{ c: "#fb4f14", c2: "#f4f4f2", word: "CIN" }} onDone={() => undefined} onSkipAll={() => undefined} more={0} /></div> }), history: createMemoryHistory() })} />);

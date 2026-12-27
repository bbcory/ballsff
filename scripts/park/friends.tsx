// Park with friends on one computer: no app, no backend, no service. Never shipped.
//   /friends.html?name=Cory             one "phone". Open it again in another tab or window (?name=Sam) and they find each other.
//   /friends.html?phones=2              two phones side by side on one page (3 for three); sideways=1 lays them on their side.
//   ms=150&lost=0.2                     a bad line between them: delay each way, share of messages lost.
// The phones talk through the browser itself (src/lib/park/net/local-wire.ts). For scripts: `__room` is what the page shows.
import { parkSquad } from "@/lib/park/game/squad";
import { stand } from "@/lib/park/football/lot/game";
import { manOut } from "@/lib/park/net/man";
import "@/styles.css";
import { createRoot } from "react-dom/client";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { FootFriends } from "@/components/park/foot-friends";
import { ParkFriends } from "@/components/park/friends";
import { localWire } from "@/lib/park/net/local-wire";
import { TWO, type TwoDuel } from "@/lib/park/net/one-two";
import { TwoOne } from "@/components/park/friends-one";
import { TwoMates } from "@/components/park/friends-two";
import type { MateDrive } from "@/lib/park/net/two-mates";
import { hand } from "./two-mates-thumbs";
import { makeRng } from "@/lib/games/rng";
import type { ParkSetup } from "@/lib/park/game/game";
import type { ParkPhone } from "@/lib/park/net/phone";
import { parkBench } from "@/lib/park/net/table";
import { useEffect } from "react";
import { newThumb, thumbs } from "./one-two-thumbs";

const q = new URLSearchParams(location.search);
try {
  localStorage.setItem("bb-arcade", "1");
} catch {
  /* private mode */
}
const NAMES = ["Cory", "Sam", "Jo"];

// ?men=1: each pretend phone brings a player of its own, plainly different from the other's. ?bent=high | long | nolook
// bends what Sam's phone says: ratings nobody may have, a text of 5,000 letters, no look at all.
function testCard(name: string): unknown {
  if (q.get("men") !== "1") return undefined;
  const [guard, , big] = parkSquad();
  if (name === "Cory")
    return manOut({
      ...big!,
      j: "44",
      ht: 83,
      wt: 265,
      look: {
        skin: "#4a2f1d",
        hair: { style: "afro", color: "#15110f" },
        face: { style: "full", color: "#15110f" },
        band: { kind: "wide", color: "#ffffff" },
      },
    });
  const card = manOut({
    ...guard!,
    j: "3",
    ht: 72,
    wt: 175,
    look: {
      skin: "#e3b995",
      hair: { style: "longdreads", color: "#b48a55" },
      face: { style: "goatee", color: "#b48a55" },
      goggles: true,
    },
  }) as unknown as Record<string, unknown>;
  const bent = q.get("bent");
  if (bent === "high")
    card["a"] = Object.fromEntries(Object.keys(card["a"] as object).map((k) => [k, 99]));
  if (bent === "long") card["note"] = "x".repeat(5000);
  if (bent === "nolook") delete card["look"];
  return card;
}

function Phones({ n }: { n: number }) {
  const side = q.get("sideways") === "1";
  const [w, h] = side ? [844, 390] : [390, 844];
  const rest = `ms=${q.get("ms") ?? 0}&lost=${q.get("lost") ?? 0}${q.get("versus") === "1" ? "&versus=1" : ""}${q.get("to") ? `&to=${q.get("to")}` : ""}${q.get("foot") ? "&foot=1" : ""}${q.get("one") ? "&one=1" : ""}${q.get("two") ? "&two=1" : ""}${q.get("mates") ? "&mates=1" : ""}${q.get("cage1") ? "&cage1=1" : ""}${q.get("auto") ? `&auto=${q.get("auto")}` : ""}${q.get("back") ? `&back=${q.get("back")}` : ""}${q.get("nocard") ? "&nocard=1" : ""}${q.get("men") ? "&men=1" : ""}${q.get("gym") ? "&gym=1" : ""}${q.get("easy") ? "&easy=1" : ""}${q.get("bent") ? `&bent=${q.get("bent")}` : ""}`;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 12, padding: 12, background: "#111" }}>
      {NAMES.slice(0, n).map((name) => (
        <iframe
          key={name}
          title={name}
          src={`friends.html?name=${name}&${rest}`}
          style={{ width: w, height: h, border: "1px solid #444", borderRadius: 18 }}
        />
      ))}
    </div>
  );
}

// ?foot=1&men=1: each pretend phone brings a football player of its own (number, size, a few ratings).
function footMan(name: string) {
  const p = stand();
  const sam = name === "Sam";
  return {
    ...p,
    j: sam ? "88" : "7",
    ht: sam ? 77 : 71,
    wt: sam ? 228 : 188,
    a: { ...p.a, cth: (p.a.cth ?? 0) + (sam ? 6 : -2), spd: (p.a.spd ?? 0) + (sam ? -3 : 5) },
  };
}

// ?one=1: football's ONE ON ONE for two (Cory catches first, Sam covers). auto=1: the computer's thumbs on both phones. back=0: a
// press counts as it arrives. For scripts: `__two` is the game on this phone.
const oneWire = localWire({ ms: Number(q.get("ms") ?? 0), lost: Number(q.get("lost") ?? 0) });
function One() {
  useEffect(() => {
    if (q.get("auto") !== "1") return;
    const t = newThumb(Math.random);
    const id = setInterval(() => {
      const b = (window as unknown as { __two?: TwoDuel }).__two?.ball;
      if (b) thumbs(t, b);
    }, 16);
    return () => clearInterval(id);
  }, []);
  return <TwoOne seat={q.get("name") === "Sam" ? 1 : 0} wire={oneWire} channel="one-two-test" onLeave={() => location.reload()} onDuel={keep} />;
}
const keep = (d: TwoDuel) => void ((window as unknown as { __two?: TwoDuel }).__two = d);
if (q.get("back")) TWO.back = Number(q.get("back"));

// ?two=1: football's TWO ON TWO for two friends (both receivers, the computer throws; Cory's phone runs the downs, Sam is the friend).
// auto=1: the computer's thumbs on both phones. For scripts: `__mates` is the game on this phone.
function Mates() {
  return <TwoMates seat={q.get("name") === "Sam" ? 1 : 0} wire={oneWire} channel="two-mates-test" onLeave={() => location.reload()} onGame={(g) => void ((window as unknown as { __mates?: MateDrive }).__mates = g)} />;
}

// (auto=1, auto=slow, auto=still: the computer's thumbs, also when the game was opened through the room, ?foot=1&mates=1.)
if (q.get("auto") && (q.get("two") === "1" || q.get("mates") === "1")) {
  const st = { of: null, leg: 0, up: false }, how = q.get("auto") === "slow" || q.get("auto") === "still" ? (q.get("auto") as "slow" | "still") : "good";
  setInterval(() => {
    const b = (window as unknown as { __mates?: MateDrive }).__mates?.ball;
    if (b) hand(st, b, (window as unknown as { __how?: "good" | "slow" | "still" }).__how ?? how);
  }, 16);
}

// (cage1=1&auto=1: the table's good thumb on both phones, each looking only at what its own phone draws.)
if (q.get("auto") && q.get("cage1") === "1") {
  const bench = parkBench({} as ParkSetup), rng = makeRng(q.get("name") === "Sam" ? 77 : 55);
  let of: unknown = null, press: (() => void) | null = null;
  setInterval(() => {
    const held = (window as unknown as { __parkPhone?: [ParkPhone, number] }).__parkPhone;
    if (!held) return;
    const [p, seat] = held, view = p.role === "host" ? p.game : p.copy;
    if (!view || p.state().over) return;
    if (view !== of) (of = view), (press = bench.thumb(seat, p, view, rng, () => undefined));
    press?.();
  }, 16);
}

function Page() {
  if (q.get("one") === "1") return <One />;
  if (q.get("two") === "1") return <Mates />;
  // ?foot=1: football Park for two.
  if (q.get("foot") === "1")
    return (
      <FootFriends
        two={q.get("mates") === "1"}
        onClose={() => location.reload()}
        makeWire={() => {
          const wire = localWire({
            ms: Number(q.get("ms") ?? 0),
            lost: Number(q.get("lost") ?? 0),
          });
          // ?nocard=1: Sam's phone never hears anybody's player, so it can't build the same game.
          if (q.get("nocard") !== "1" || q.get("name") !== "Sam") return wire;
          return {
            ...wire,
            join: (channel: string, hear: (m: unknown) => void) =>
              wire.join(channel, (m: unknown) => {
                if (!(m && typeof m === "object" && (m as { y?: unknown }).y === "M")) hear(m);
              }),
          };
        }}
        name={q.get("name") ?? "Player"}
        {...(q.get("to") ? { to: Number(q.get("to")) } : {})}
        {...(q.get("men") === "1" ? { me: footMan(q.get("name") ?? "") } : {})}
      />
    );
  return (
    <ParkFriends
      onClose={() => location.reload()}
      makeWire={() => localWire({ ms: Number(q.get("ms") ?? 0), lost: Number(q.get("lost") ?? 0) })}
      name={q.get("name") ?? "Player"}
      versus={q.get("versus") === "1"}
      one={q.get("cage1") === "1"}
      {...(q.get("to") ? { to: Number(q.get("to")) } : {})}
      testCard={testCard(q.get("name") ?? "")}
      testGym={q.get("gym") === "1"}
      testEasy={q.get("easy") === "1"}
    />
  );
}

const phones = Number(q.get("phones") ?? 0);
if (phones > 0)
  createRoot(document.getElementById("root")!).render(<Phones n={Math.min(3, phones)} />);
else {
  const router = createRouter({
    routeTree: createRootRoute({ component: Page }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  });
  createRoot(document.getElementById("root")!).render(<RouterProvider router={router as never} />);
}

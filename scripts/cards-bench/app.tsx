// The app's own card components with made-up data: what members' screens are built from. ?what=mix|binder|level
import "@/styles.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { setCards4Preview } from "@/lib/cards4";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { PlayerCardArt, MomentArt } from "@/components/cards/card-art-view";
import { MultiplierArt, PackArt, SetCardArt, packSpec } from "@/components/cards/set-card-art";
import { GateBackdrop } from "@/components/cards/gate-backdrop";
import { ShelfBox } from "@/components/cards/shelf-box";
import { PackThumb } from "@/components/cards/live-box";
import { boxSpec } from "@/components/cards/box-opening";
import { LAB_SETS, labSpec } from "@/components/cards/look-extras";
import type { CardSetInfo } from "@/lib/packs";
import { FINISHES, insertSpec, momentSpec, playerSpec } from "./gallery";

// a hidden test browser never says what is on screen: treat everything as visible
delete (window as unknown as Record<string, unknown>)["IntersectionObserver"];
// ?noart=1: every art file is missing, as on a dropped connection
if (new URLSearchParams(location.search).has("noart")) { const real = window.fetch.bind(window); window.fetch = (u, o) => (String(u).includes("/cards-art/") ? Promise.resolve(new Response("", { status: 404 })) : real(u, o)); }
const what = new URLSearchParams(location.search).get("what") ?? "mix";
const sets = LAB_SETS.map((s) => ({ ...s, id: s.design, startsOn: "2026-12-01", endsOn: "2026-12-31" }) as unknown as CardSetInfo);
function Level() {
  const [token, set] = useState(0);
  (window as unknown as Record<string, unknown>)["levelUp"] = () => set((n) => n + 1);
  return <div className="mx-auto w-[300px] pt-8"><PlayerCardArt spec={playerSpec(3)} width={300} levelUp={token ? { from: "silver", token } : undefined} /></div>;
}
function Page() {
  if (what === "level") return <Level />;
  if (what === "binder") return <div className="grid grid-cols-3 gap-2 p-3">{Array.from({ length: 48 }, (_, i) => <SetCardArt key={i} spec={i % 9 === 8 ? insertSpec(["city", "boom", "milestone", "rookie", "duo", "holiday"][i % 6]!, i) : labSpec(i % 6, i, FINISHES[(i * 7) % 10]!)} width={118} interactive={false} />)}</div>;
  return (
    <div className="relative min-h-screen">
      <div className="pointer-events-none fixed inset-0"><GateBackdrop color="#ff7a1a" /></div>
      <div className="relative space-y-5 p-3">
        <div className="grid grid-cols-3 gap-2">{sets.map((s) => <PackArt key={s.name} spec={packSpec(s, "nfl_off")} width={118} interactive={false} />)}</div>
        <div className="grid grid-cols-2 gap-8 px-8 py-6">{sets.slice(0, 4).map((s) => <ShelfBox key={s.name} spec={boxSpec(s, "nfl_off", 10, null)} width={112} />)}</div>
        <div className="flex gap-2">{sets.slice(0, 5).map((s) => <PackThumb key={s.name} spec={boxSpec(s, "nfl_off", 10, null)} width={62} />)}</div>
        <div className="grid grid-cols-2 gap-3"><SetCardArt spec={labSpec(0, 3, "gold")} width={176} /><PlayerCardArt spec={playerSpec(5)} width={176} /></div>
        <MomentArt spec={momentSpec("signature")} width={366} />
        <div className="grid grid-cols-2 gap-3"><MultiplierArt spec={{ sport: "nfl", stat: "rec_yd", finish: "goldfoil", strength: 2, setColor: "#ff7a1a" }} width={176} /><MultiplierArt spec={{ sport: "nba", stat: "blk", finish: "holo", strength: 1.5, setColor: "#5ee7ff" }} width={176} /></div>
      </div>
    </div>
  );
}
(window as unknown as Record<string, unknown>)["setCards4Preview"] = setCards4Preview;
createRoot(document.getElementById("root")!).render(<QueryClientProvider client={new QueryClient()}><Page /></QueryClientProvider>);

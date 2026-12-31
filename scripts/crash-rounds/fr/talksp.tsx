// The football contract talk alone, with made-up clubs, to tap through once. Never shipped.
import "@/styles.css";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { TalksScreen } from "@/components/career/talks-screen";
import type { Act, Club, Facts, Rules } from "@/lib/career/talks";

localStorage.setItem("bb-arcade", "1");
const rules: Rules = { kind: "open", min: 1000, max: 60000, years: [1, 5], gtdMax: 1, step: 100 };
const clubs: Club[] = [["Green Bay", "#1f5c3f"], ["New Orleans", "#8a7433"], ["Chicago", "#14213d"]].map(([name, color], t) => ({ t, name: name!, color: color!, own: t === 0, need: 0.8 - t * 0.2, room: 0.7, standing: 1 + t }));
const facts = { seed: Number(new URLSearchParams(location.search).get("seed") ?? 5), price: 14000, share: 0.45, form: 0.4, age: 26, hurt: 0, awards: 0, waited: 0, askedTrade: false, clubs } as unknown as Facts;
function Page() {
  const [acts, setActs] = useState<Act[]>([]);
  return <div className="rebuild gmd"><TalksScreen facts={facts} rules={rules} acts={acts} onActs={setActs} onSigned={() => undefined} onBack={() => undefined} me={{ id: "me", first: "Jay", last: "Rivers" } as never} agent="Dana Cole" /></div>;
}
createRoot(document.getElementById("root")!).render(<Page />);

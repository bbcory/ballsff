/** Career's front door: your careers in each sport, or starting one. Admin only while it's being built (lib/career/access.ts). */
import { useEffect, useState } from "react";
import { CAREER_SPORTS, type CareerSport } from "@/lib/career/contract";
import { loadEngine, loadWorld } from "@/lib/career/registry";
import { SPORTS } from "@/lib/rebuild/app";

export function CareerTab() {
  const [ready, setReady] = useState<Partial<Record<CareerSport, [boolean, boolean]>>>({});
  useEffect(() => {
    for (const s of CAREER_SPORTS) void Promise.all([loadEngine(s), loadWorld(s)]).then(([e, w]) => setReady((r) => ({ ...r, [s]: [!!e, !!w] })), () => undefined);
  }, []);
  return (
    <div className="flex flex-1 flex-col justify-center">
      <h1 className="font-display text-[3.2rem] leading-[0.9]">Career</h1>
      <p className="mt-2 text-[15px] leading-snug text-muted-foreground">One player, from senior year of high school to the Hall of Fame. It's being built now, and only you can see this tab.</p>
      <ul className="rx-panel rx-rows mt-5">
        {CAREER_SPORTS.map((s) => (
          <li key={s} className="flex min-h-14 items-center justify-between px-4 text-[15px]">
            <span className="font-semibold">{SPORTS[s].name}</span>
            <span className="text-[13px] text-muted-foreground">
              Games {ready[s]?.[0] ? "in" : "not in yet"}, world {ready[s]?.[1] ? "in" : "not in yet"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

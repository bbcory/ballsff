/**
 * Rebuild NBA — more ways to play, on the front door: start in a past season, or start with one
 * player and follow his career. Leagues with friends live in nba-friends.tsx.
 */
import { useMemo, useState } from "react";
import { BookOpen, ChevronRight, History, Search } from "lucide-react";
import { toast } from "sonner";
import { Sheet } from "../kit";
import { Empty, Ghost, Plate } from "../ui";
import { FriendsDoor } from "./nba-friends";
import { NbBadge, NbCta, NbFace, NbSection, NbTabs, nbVars } from "./nba-ui";
import { freshSeed } from "@/lib/games/rng";
import { seasonText } from "@/lib/rebuild/nba/cba";
import { ERA_FIRST, ERA_LAST, eraFrom, eraLabel, eraPack, ERAS, eraStyle, loadGamesData } from "@/lib/rebuild/nba/era";
import { newSave } from "@/lib/rebuild/nba/league";
import type { NbaPack, PackPlayer } from "@/lib/rebuild/nba/pack";
import type { FutureMan } from "@/lib/rebuild/nba/save";
import { startStory } from "@/lib/rebuild/nba/story";
import { loadNbaBios, writeNbaSave, type NbaSaveMeta, newBlocks, newFouls } from "@/lib/rebuild/nba/store";
import { fullName, type NPlayer } from "@/lib/rebuild/nba/types";

interface Props {
  pack: NbaPack | null;
  saves: (NbaSaveMeta | null)[] | null;
  onStarted: (slot: number) => void;
}

export function NbaExtras({ pack, saves, onStarted }: Props) {
  const [open, setOpen] = useState<"era" | "story" | null>(null);
  const free = saves ? saves.findIndex((s) => !s) : -1;
  const go = (k: "era" | "story") => {
    if (saves && free < 0) toast.error("All three save slots are full. Delete a franchise to start another.");
    else setOpen(k);
  };
  return (
    <>
      <FriendsDoor pack={pack} />
      <NbSection title="More ways to play">
        <div className="space-y-2">
          {(
            [
              ["era", History, "Past eras", `Start on opening night of any season from ${eraLabel(ERA_FIRST)} on, with the real rosters and the real draft classes to come.`],
              ["story", BookOpen, "One player's story", "Pick a player, take over his team, and steer his career: targets, his work, and the calls he brings to you."],
            ] as const
          ).map(([k, Icon, t, x]) => (
            <button key={k} type="button" onClick={() => go(k)} className="flex w-full items-center gap-3 rounded-lg border border-border bg-surface p-3.5 text-left">
              <Icon className="h-5 w-5 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1">
                <span className="block font-display text-lg leading-tight">{t}</span>
                <span className="mt-0.5 block text-[12px] leading-snug text-muted-foreground">{x}</span>
              </span>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
            </button>
          ))}
        </div>
      </NbSection>
      {open === "era" && pack && free >= 0 && <EraSheet pack={pack} slot={free} onStarted={onStarted} onClose={() => setOpen(null)} />}
      {open === "story" && pack && free >= 0 && <StoryStart pack={pack} slot={free} onStarted={onStarted} onClose={() => setOpen(null)} />}
    </>
  );
}

interface Era {
  y: number;
  pack: NbaPack;
  future: FutureMan[];
  style: { off: number; slow: number };
  rec: Map<string, [number, number]>;
}

function EraSheet({ pack, slot, onStarted, onClose }: { pack: NbaPack; slot: number; onStarted: (slot: number) => void; onClose: () => void }) {
  const [era, setEra] = useState<Era | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [team, setTeam] = useState<number | null>(null);
  const [going, setGoing] = useState(false);
  const pick = (y: number) => {
    setBusy(y);
    Promise.all([loadGamesData(), loadNbaBios()])
      .then(([data, bios]) => {
        if (!Object.keys(bios).length) throw new Error("The history data didn't load. Check your connection and try again.");
        const built = eraPack(data, bios, pack, y);
        setTeam(null);
        setEra({ y, ...built, style: eraStyle(data, y), rec: new Map(data.ts.filter((t) => t.s === y).map((t) => [t.n, [t.w, t.l]])) });
      })
      .catch((e: Error) => toast.error(e.message))
      .finally(() => setBusy(null));
  };
  const start = () => {
    if (!era || team === null) return;
    setGoing(true);
    setTimeout(() => {
      const save = eraFrom(era.pack, era.future, { slot, team, seed: freshSeed(), year: era.y, style: era.style });
      writeNbaSave(save)
        .then(() => onStarted(slot))
        .catch(() => {
          setGoing(false);
          toast.error("Couldn't save on this device.");
        });
    }, 30);
  };
  const teams = useMemo(() => {
    if (!era) return [];
    return era.pack.teams
      .map((t, i) => {
        const top = era.pack.players.filter((p) => p.t === i).sort((a, b) => b.ovr - a.ovr);
        return { t, i, top, rec: era.rec.get(`${t.city} ${t.n}`) };
      })
      .sort((a, b) => (b.rec?.[0] ?? 0) - (a.rec?.[0] ?? 0));
  }, [era]);

  return (
    <div className="nb" style={era && team !== null ? nbVars(era.pack.teams[team]) : undefined}>
      <Sheet title={era ? eraLabel(era.y) : "Pick a season"} onClose={onClose}>
        {!era ? (
          <>
            <div className="space-y-2">
              {ERAS.map((e) => (
                <button key={e.y} type="button" disabled={busy !== null} onClick={() => pick(e.y)} className="flex w-full items-start gap-3 rounded-lg border border-border p-3 text-left disabled:opacity-60">
                  <span className="nb-num w-[4.5rem] shrink-0 text-xl leading-tight">{eraLabel(e.y)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{busy === e.y ? "Building the league…" : e.t}</span>
                    <span className="block text-[12px] leading-snug text-muted-foreground">{e.x}</span>
                  </span>
                </button>
              ))}
            </div>
            <NbSection title="Any season">
              <div className="grid grid-cols-4 gap-1.5">
                {Array.from({ length: ERA_LAST - ERA_FIRST + 1 }, (_, i) => ERA_FIRST + i).map((y) => (
                  <button key={y} type="button" disabled={busy !== null} onClick={() => pick(y)} className="h-10 rounded-md border border-border text-[13px] font-semibold disabled:opacity-60">
                    {busy === y ? "…" : eraLabel(y)}
                  </button>
                ))}
              </div>
            </NbSection>
            <p className="mt-3 text-[11px] leading-snug text-muted-foreground">
              Rosters, ratings and draft classes come from real stats. Contracts are made up to fit, and money uses today's cap so the rules stay familiar. History won't repeat exactly: players can turn out better or worse than they did.
            </p>
          </>
        ) : (
          <>
            <p className="text-[12px] leading-snug text-muted-foreground">Records are how each team really finished. Every team starts 0-0 for you.</p>
            <ul className="nb-list mt-2">
              {teams.map(({ t, i, top, rec }) => (
                <li key={i} className={team === i ? "-mx-2 rounded-md bg-surface-2 px-2" : ""}>
                  <button type="button" onClick={() => setTeam(i)} className="flex w-full items-center gap-2.5 py-2 text-left">
                    <NbBadge team={t} size={34} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{fullName(t)}</span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {top
                          .slice(0, 3)
                          .map((p) => p.n.split(" ").slice(1).join(" ") || p.n)
                          .join(", ")}
                      </span>
                    </span>
                    {rec && (
                      <span className="nb-num shrink-0 text-lg">
                        {rec[0]}-{rec[1]}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
            <div className="sticky bottom-0 mt-3 space-y-2 bg-background pb-2 pt-2">
              <NbCta disabled={team === null || going} onClick={start}>
                {going ? "Setting up the league…" : team === null ? "Pick a team" : `Take the ${era.pack.teams[team]!.n} job`}
              </NbCta>
              <Ghost className="w-full" onClick={() => setEra(null)}>
                Different season
              </Ghost>
            </div>
          </>
        )}
      </Sheet>
    </div>
  );
}

function StoryStart({ pack, slot, onStarted, onClose }: { pack: NbaPack; slot: number; onStarted: (slot: number) => void; onClose: () => void }) {
  const [view, setView] = useState<"young" | "stars" | "long">("young");
  const [q, setQ] = useState("");
  const [man, setMan] = useState<PackPlayer | null>(null);
  const [going, setGoing] = useState(false);
  const age = (p: PackPlayer) => pack.season - Math.floor(p.bd / 10_000) - 1;
  const list = useMemo(() => {
    const all = pack.players.filter((p) => p.t >= 0).sort((a, b) => b.ovr - a.ovr);
    const t = q.trim().toLowerCase();
    if (t) return all.filter((p) => p.n.toLowerCase().includes(t)).slice(0, 30);
    if (view === "stars") return all.slice(0, 30);
    if (view === "young") return all.filter((p) => p.exp <= 2).slice(0, 30);
    // Playing real minutes, not a name yet.
    return all.filter((p) => p.exp >= 1 && p.exp <= 5 && p.ovr <= 75 && p.ovr >= 68).slice(0, 30);
  }, [pack, q, view]);
  const start = (when: "today" | "opening") => {
    if (!man) return;
    setGoing(true);
    setTimeout(() => {
      const save = newSave(pack, { slot, team: man.t, seed: freshSeed(), start: when });
      if (newBlocks()) save.blk2 = 1;
      if (newFouls()) save.ft2 = 1;
      startStory(save, man.id);
      writeNbaSave(save)
        .then(() => onStarted(slot))
        .catch(() => {
          setGoing(false);
          toast.error("Couldn't save on this device.");
        });
    }, 30);
  };
  const team = man ? pack.teams[man.t] : undefined;
  return (
    <div className="nb" style={team ? nbVars(team) : undefined}>
      <Sheet title={man ? man.n : "Whose story?"} onClose={onClose}>
        {man && team ? (
          <>
            <div className="flex items-center gap-3">
              <NbFace p={man as unknown as NPlayer} team={team} size={72} className="ring-2 ring-[var(--tm-ink)]" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">{fullName(team)}</div>
                <div className="text-[12px] text-muted-foreground">
                  {age(man)} years old · {man.exp === 0 ? "Rookie" : `${man.exp} season${man.exp === 1 ? "" : "s"}`}
                </div>
              </div>
              <Plate v={man.ovr} size="xl" />
            </div>
            <p className="mt-3 text-sm leading-snug text-muted-foreground">You run the {team.n}, and his career runs through everything: his targets for the season, what he works on between games, and the decisions he brings to you. If he's traded or signs elsewhere, you can go with him.</p>
            <NbCta className="mt-4" disabled={going} onClick={() => start("opening")}>
              {going ? "Setting up the league…" : "Start on opening night"}
            </NbCta>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Ghost disabled={going} onClick={() => start("today")}>
                Start from today
              </Ghost>
              <Ghost onClick={() => setMan(null)}>Someone else</Ghost>
            </div>
          </>
        ) : (
          <>
            <label className="flex h-11 items-center gap-2 rounded-md border border-border px-3">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find any player" className="min-w-0 flex-1 bg-transparent text-base outline-none" />
            </label>
            {!q && (
              <NbTabs
                className="mt-3"
                value={view}
                onChange={setView}
                options={[
                  { v: "young", label: "Just starting" },
                  { v: "stars", label: "Stars" },
                  { v: "long", label: "Long shots" },
                ]}
              />
            )}
            <ul className="nb-list mt-2">
              {list.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => setMan(p)} className="flex w-full items-center gap-2.5 py-2 text-left">
                    <NbFace p={p as unknown as NPlayer} team={pack.teams[p.t]} size={38} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{p.n}</span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {p.p} · {pack.teams[p.t]!.n} · {age(p)}
                      </span>
                    </span>
                    <Plate v={p.ovr} size="sm" />
                  </button>
                </li>
              ))}
            </ul>
            {!list.length && <Empty title="Nobody by that name" hint={`Only players on a roster in ${seasonText(pack.season)} are listed.`} />}
          </>
        )}
      </Sheet>
    </div>
  );
}

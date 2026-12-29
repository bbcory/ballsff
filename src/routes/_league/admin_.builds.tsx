import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { toast } from "sonner";

import { AdminTabs } from "@/components/admin/admin-shell";
import { LoadingLine } from "@/components/loading";
import { PageHeader } from "@/components/league/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth";
import { describe, takes, type BuildCopy, type Op } from "@/lib/career/admin";
import { ratedWith, stepsTo } from "@/lib/career/admin-edit";
import { adminCareerBuilds, adminCareerLog, adminCareerPeople, adminCareerSend, adminCareerUndo } from "@/lib/career/admin.functions";
import { RARITIES, type CareerPlayer, type Tier } from "@/lib/career/contract";
import type { Kit } from "@/lib/career/core";
import { loadKit } from "@/lib/career/kit";
import { animOpen, canHave } from "@/lib/career/math";

export const Route = createFileRoute("/_league/admin_/builds")({
  head: () => ({ meta: [{ title: "Player builds — BB Sports" }, { name: "description", content: "Career builds, for the site admin." }] }),
  component: BuildsPage,
});

const SPORT = { nfl: "Football", nba: "Basketball" } as const;
const day = (s: string) => new Date(s).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const Ovr = ({ n }: { n: number }) => <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary text-xl font-extrabold text-primary-foreground">{n}</span>;
const Box = ({ children }: { children: React.ReactNode }) => <div className="panel divide-y divide-border px-3">{children}</div>;
const Head = ({ children }: { children: React.ReactNode }) => <h2 className="mt-4 text-xs uppercase tracking-wider text-muted-foreground">{children}</h2>;
function Row({ title, note, lead, children, onClick }: { title: React.ReactNode; note?: string; lead?: React.ReactNode; children?: React.ReactNode; onClick?: () => void }) {
  const body = (
    <>
      {lead}
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[15px] font-semibold">{title}</span>
        {note && <span className="block text-xs text-muted-foreground">{note}</span>}
      </span>
      {children}
    </>
  );
  return onClick ? (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 py-2.5">
      {body}
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
    </button>
  ) : (
    <div className="flex items-center gap-3 py-2.5">{body}</div>
  );
}
function Step({ value, changed, name, down, up }: { value: React.ReactNode; changed?: boolean; name: string; down: () => void; up: () => void }) {
  return (
    <span className="flex shrink-0 items-center gap-2">
      <Button variant="secondary" className="h-11 w-11 text-xl" aria-label={`${name} down`} onClick={down}>−</Button>
      <b className={`w-9 text-center text-lg ${changed ? "text-success" : ""}`}>{value}</b>
      <Button variant="secondary" className="h-11 w-11 text-xl" aria-label={`${name} up`} onClick={up}>+</Button>
    </span>
  );
}

function BuildsPage() {
  const { ready, isSiteAdmin } = useAuth();
  const [q, setQ] = useState("");
  const [who, setWho] = useState<{ userId: string; name: string } | null>(null);
  const [build, setBuild] = useState<BuildCopy | null>(null);
  const peopleFn = useServerFn(adminCareerPeople);
  const buildsFn = useServerFn(adminCareerBuilds);
  const people = useQuery({ queryKey: ["admin", "careers", "people", q], queryFn: () => peopleFn({ data: { q } }), enabled: ready && isSiteAdmin, retry: false });
  const builds = useQuery({ queryKey: ["admin", "careers", "builds", who?.userId], queryFn: () => buildsFn({ data: { userId: who!.userId } }), enabled: isSiteAdmin && !!who, retry: false });
  if (!ready) return <LoadingLine>Loading…</LoadingLine>;
  if (!isSiteAdmin) return <p className="p-6 text-sm text-muted-foreground">Site admin only.</p>;
  if (who && build) return <Career who={who} build={build} back={() => setBuild(null)} />;
  return (
    <div className="space-y-3">
      <PageHeader eyebrow="Site admin" title="Player builds" />
      <AdminTabs />
      <label className="relative block">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input value={q} onChange={(e) => (setQ(e.target.value), setWho(null))} placeholder="Search a person" className="pl-9" />
      </label>
      {people.error ? <p className="text-sm text-destructive">{people.error.message}</p> : !people.data ? <LoadingLine>Loading…</LoadingLine> : (
        <>
          <Head>People</Head>
          {people.data.length ? (
            <Box>
              {people.data.map((p) => (
                <Row key={p.userId} title={p.name || p.username} note={`@${p.username} · ${p.careers} ${p.careers === 1 ? "career" : "careers"} · ${day(p.last)}`} onClick={() => setWho({ userId: p.userId, name: p.name || p.username })} />
              ))}
            </Box>
          ) : (
            <p className="text-sm text-muted-foreground">Nobody yet. People show up once they play Career signed in, with the new version.</p>
          )}
        </>
      )}
      {who && (
        <>
          <Head>{who.name}&apos;s careers</Head>
          {builds.error ? <p className="text-sm text-destructive">{builds.error.message}</p> : !builds.data ? <LoadingLine>Loading…</LoadingLine> : (
            <Box>
              {builds.data.map((b) => (
                <Row key={b.careerId} lead={<Ovr n={b.ovr} />} title={b.name} note={`${SPORT[b.sport]} · ${b.player.pos} · ${b.team} · ${b.line}`} onClick={() => setBuild(b)} />
              ))}
            </Box>
          )}
        </>
      )}
      <p className="text-xs text-muted-foreground">A copy updates as they play. Story text and chats are never sent.</p>
    </div>
  );
}

type Draft = { by: Record<string, number>; points: number; set: Record<string, Op> };
const NONE: Draft = { by: {}, points: 0, set: {} };

function Career({ who, build, back }: { who: { userId: string; name: string }; build: BuildCopy; back: () => void }) {
  const [tab, setTab] = useState<"ratings" | "give" | "log">("ratings");
  const [d, setD] = useState<Draft>(NONE);
  const [want, setWant] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const kit = useQuery({ queryKey: ["career-kit", build.sport], queryFn: () => loadKit(build.sport), staleTime: Infinity });
  const logFn = useServerFn(adminCareerLog);
  const sendFn = useServerFn(adminCareerSend);
  const undoFn = useServerFn(adminCareerUndo);
  const cache = useQueryClient();
  const key = ["admin", "careers", "log", build.careerId];
  const log = useQuery({ queryKey: key, queryFn: () => logFn({ data: { userId: who.userId, careerId: build.careerId } }), retry: false });
  const k: Kit | null | undefined = kit.data;
  const p = build.player, t = k?.engine.tables[p.pos];
  const after = useMemo(() => (t ? ratedWith(t, p, d.by) : null), [t, p, d.by]);
  if (!k || !t || !after) return kit.isError || kit.data === null ? <p className="p-6 text-sm">That sport&apos;s data didn&apos;t load.</p> : <LoadingLine>Loading…</LoadingLine>;

  const names = (r: string) => t.attrName[r] ?? r;
  const ops: Op[] = [
    ...(Object.values(d.by).some(Boolean) ? [{ t: "ratings" as const, by: d.by }] : []),
    ...(d.points ? [{ t: "points" as const, by: d.points }] : []),
    ...Object.values(d.set),
  ];
  const lines = [...(after.ovr !== build.ovr ? [`Overall ${build.ovr} → ${after.ovr}`] : []), ...ops.map((o) => describe(o, names, RARITIES))];
  const short = want !== null && want !== after.ovr ? after.ovr : null;
  const reset = () => (setD(NONE), setWant(null));
  const overall = (to: number) => {
    const goal = Math.max(25, Math.min(99, to));
    setWant(goal);
    setD({ ...d, by: stepsTo(t, p, goal).by });
  };
  const rating = (r: string, by: number) => {
    const to = Math.max(25, Math.min(99, (after.now[r] ?? 25) + by));
    setWant(null);
    setD({ ...d, by: { ...d.by, [r]: to - (p.now[r] ?? 25) } });
  };
  const put = (op: Extract<Op, { t: "badge" | "gear" | "move" }>) => setD({ ...d, set: { ...d.set, [`${op.t}:${op.id}`]: op } });
  const run = async (f: () => Promise<unknown>, said: string) => {
    setBusy(true);
    try {
      await f();
      toast.success(said);
      reset();
      await cache.invalidateQueries({ queryKey: key });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That didn't go through.");
    } finally {
      setBusy(false);
    }
  };
  const send = () => run(() => sendFn({ data: { userId: who.userId, sport: build.sport, slot: build.slot, careerId: build.careerId, summary: lines.join(", ").slice(0, 200), ops } }), "Sent. It arrives when they open the career.");

  const badgeNow = (id: string): number => {
    const op = d.set[`badge:${id}`];
    return op?.t === "badge" && op.to !== null ? op.to : (p.admin?.badges?.[id] ?? p.badges[id]?.tier ?? 0);
  };
  const flag = (kind: "gear" | "move", id: string, was: boolean) => {
    const op = d.set[`${kind}:${id}`];
    return op && op.t === kind && op.to !== null ? op.to : was;
  };
  const gear = (k.world.gear ?? []).flatMap((s) => (s.options ?? []).filter((o) => o.locked).map((o) => ({ id: `${s.k}:${o.id}`, name: o.name, slot: s.name, locked: o.locked! })));
  const moves = k.engine.anims.filter((a) => !a.free && ((a as { positions?: string[] }).positions ?? [p.pos]).includes(p.pos));

  return (
    <div className="space-y-3 pb-32">
      <button type="button" onClick={back} className="flex min-h-11 items-center gap-1 text-sm font-semibold text-muted-foreground">
        <ChevronLeft className="h-4 w-4" aria-hidden /> {who.name}
      </button>
      <div className="panel flex items-center gap-3 p-3">
        <Ovr n={build.ovr} />
        <div className="min-w-0">
          <p className="text-[15px] font-semibold">{build.name} · {p.pos} · {Math.floor(p.body.ht / 12)}&apos;{p.body.ht % 12}&quot;</p>
          <p className="text-xs text-muted-foreground">{SPORT[build.sport]} · spot {build.slot + 1} · {build.team} · {build.line} · played {day(new Date(build.updated).toISOString())}</p>
        </div>
      </div>
      <div role="tablist" className="grid grid-cols-3 gap-1.5">
        {([["ratings", "Ratings"], ["give", "Give and take"], ["log", "History"]] as const).map(([v, label]) => (
          <Button key={v} role="tab" aria-selected={tab === v} variant={tab === v ? "default" : "secondary"} className="h-11" onClick={() => setTab(v)}>{label}</Button>
        ))}
      </div>

      {tab === "ratings" && (
        <>
          <Box>
            <Row title="Overall" note="Moves every rating together">
              <Step name="Overall" value={after.ovr} changed={after.ovr !== build.ovr} down={() => overall((want ?? after.ovr) - 1)} up={() => overall((want ?? after.ovr) + 1)} />
            </Row>
            <Row title="Skill points" note="To spend on ratings">
              <Step name="Skill points" value={p.points + d.points} changed={!!d.points} down={() => setD({ ...d, points: Math.max(-p.points, d.points - 1) })} up={() => setD({ ...d, points: d.points + 1 })} />
            </Row>
          </Box>
          {short !== null && <p className="text-sm text-warning">Overall {want} can&apos;t be reached: this player tops out at {short}. Ratings stop at 99, and a build&apos;s own top holds too.</p>}
          <Head>Single ratings (25 to 99)</Head>
          <Box>
            {Object.keys(p.now).map((r) => (
              <Row key={r} title={names(r)} {...(after.now[r] !== p.now[r] ? { note: `was ${p.now[r]}` } : {})}>
                <Step name={names(r)} value={after.now[r]} changed={after.now[r] !== p.now[r]} down={() => rating(r, -1)} up={() => rating(r, 1)} />
              </Row>
            ))}
          </Box>
        </>
      )}

      {tab === "give" && (
        <>
          <Head>Badges</Head>
          <Box>
            {k.engine.badges.filter((b) => canHave(b, p)).map((b) => {
              const v = badgeNow(b.id);
              const to = (n: number) => put({ t: "badge", id: b.id, name: b.name, to: Math.max(0, Math.min(5, n)) as Tier });
              return (
                <Row key={b.id} title={b.name} note={v ? RARITIES[v - 1]! : "Not earned"}>
                  {v || d.set[`badge:${b.id}`] ? <Step name={b.name} value={v} changed={!!d.set[`badge:${b.id}`]} down={() => to(v - 1)} up={() => to(v + 1)} /> : <Button variant="secondary" className="h-11" onClick={() => to(1)}>Give</Button>}
                </Row>
              );
            })}
          </Box>
          {!!gear.length && (
            <>
              <Head>Clothes and gear</Head>
              <Box>
                {gear.map((g) => {
                  const has = flag("gear", g.id, !!p.admin?.gear?.[g.id]);
                  return (
                    <Row key={g.id} title={`${g.name} (${g.slot.toLowerCase()})`} note={has ? "Has it" : `Locked: ${g.locked.toLowerCase()}`}>
                      <Button variant="secondary" className="h-11" onClick={() => put({ t: "gear", id: g.id, name: g.name, to: !has })}>{has ? "Take back" : "Give"}</Button>
                    </Row>
                  );
                })}
              </Box>
            </>
          )}
          <Head>Moves</Head>
          <Box>
            {moves.map((a) => {
              const open = flag("move", a.id, animOpen(a, p as CareerPlayer));
              return (
                <Row key={a.id} title={a.name} note={`${a.slotName} · ${open ? "Unlocked" : "Locked"}`}>
                  <Button variant="secondary" className="h-11" onClick={() => put({ t: "move", id: a.id, name: a.name, to: !open })}>{open ? "Lock" : "Unlock"}</Button>
                </Row>
              );
            })}
          </Box>
        </>
      )}

      {tab === "log" &&
        (log.error ? <p className="text-sm text-destructive">{log.error.message}</p> : !log.data ? <LoadingLine>Loading…</LoadingLine> : log.data.length ? (
          <Box>
            {log.data.map((x) => (
              <Row key={x.id} title={x.summary} note={`${day(x.created_at)} · ${x.undone_at ? (x.applied_at ? "undone" : "called off") : x.applied_at ? "arrived" : "waiting for them to open the career"}`}>
                {!x.undone_at && !x.undoes && <Button variant="secondary" className="h-11" disabled={busy} onClick={() => void run(() => undoFn({ data: { id: x.id } }), "Undone.")}>Undo</Button>}
              </Row>
            ))}
          </Box>
        ) : (
          <p className="text-sm text-muted-foreground">Nothing changed on this career yet.</p>
        ))}

      {!!ops.length && (
        <div className="fixed inset-x-0 bottom-[calc(4.5rem+var(--safe-bottom,0px))] z-30 mx-auto max-w-lg border-t border-border bg-background p-3">
          <p className="mb-2 line-clamp-2 text-xs text-muted-foreground">{lines.join(", ")}</p>
          <div className="flex gap-2">
            <Button variant="secondary" className="h-11" onClick={reset}>Reset</Button>
            <Button className="h-11 flex-1" disabled={busy} onClick={() => void send()}>{takes(ops) ? "Send to" : "Give it to"} {who.name}</Button>
          </div>
        </div>
      )}
    </div>
  );
}

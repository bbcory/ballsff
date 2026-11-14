/**
 * Site admin only: gift packs. Pick one or more people and give them any pack — any
 * sport (or let them pick), Regular / Team / Player, with an optional guaranteed finish
 * for the best card or every card (a 1/1 pack, a Molten pack, an all-Gold pack…). The
 * person gets a notification and the pack waits on their Packs page; it's free and
 * never uses a daily pack. Unopened gifts can be taken back. Every server call
 * re-checks the admin role.
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Gift, Loader2, Search, Sparkles, Trash2, User, X } from "lucide-react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { adminGiftPacks, adminRecentGifts, adminRevokeGift, getPackTeams, searchCardUsers } from "@/lib/packs.functions";
import { searchScores } from "@/lib/scores-search.functions";
import { isCardSport } from "@/lib/cards";
import { FINISH_LABEL, GIFT_FLOORS, PACK_KIND_LABEL, giftPackName, giftPackPromise, type GiftFloor, type PackKind } from "@/lib/packs";
import { PACK_TYPE_LABEL } from "@/lib/pack-types";

type Person = { userId: string; username: string; displayName: string };
type GiftType = "regular" | "team" | "player";

const COUNTS = [1, 2, 3, 5, 10];
const PRESETS: Array<{ label: string; floor: GiftFloor | null; all: boolean }> = [
  { label: "1/1 pack", floor: "black", all: false },
  { label: "Moment pack", floor: "moment", all: false },
  { label: "Molten pack", floor: "molten", all: false },
  { label: "All-Gold pack", floor: "goldfoil", all: true },
  { label: "Nebula pack", floor: "nebula", all: false },
  { label: "Free pack", floor: null, all: false },
];

function useDebounced(v: string, ms = 300) {
  const [d, setD] = useState(v);
  useEffect(() => { const t = setTimeout(() => setD(v), ms); return () => clearTimeout(t); }, [v, ms]);
  return d;
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      className={`h-8 rounded-full border px-3 text-[12px] font-semibold ${on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface-2 text-muted-foreground"}`}>
      {children}
    </button>
  );
}

function Label({ children }: { children: ReactNode }) {
  return <p className="mb-1.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">{children}</p>;
}

const name = (p: Person) => (p.username ? `@${p.username}` : p.displayName || "Someone");

export function GiftPacksSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const qc = useQueryClient();
  const { user, profile } = useAuth();
  const me: Person | null = user ? { userId: user.id, username: profile?.username ?? "", displayName: profile?.display_name ?? "" } : null;
  const [who, setWho] = useState<Person[]>([]);
  const [term, setTerm] = useState("");
  const q = useDebounced(term.trim());
  const [count, setCount] = useState(1);
  const [type, setType] = useState<GiftType>("regular");
  const [kind, setKind] = useState<PackKind | null>(null);
  const [team, setTeam] = useState<string>("");
  const [player, setPlayer] = useState<{ id: string; name: string; sport: "nba" | "nfl" } | null>(null);
  const [playerSport, setPlayerSport] = useState<"nba" | "nfl">("nba");
  const [pTerm, setPTerm] = useState("");
  const pq = useDebounced(pTerm.trim());
  const [floor, setFloor] = useState<GiftFloor | null>("black");
  const [all, setAll] = useState(false);
  const [note, setNote] = useState("");

  const people = useQuery({ queryKey: ["cards", "gift-user-search", q], queryFn: () => searchCardUsers({ data: { q } }), enabled: open && q.length >= 2, staleTime: 30_000 });
  const recent = useQuery({ queryKey: ["cards", "gifts-admin"], queryFn: () => adminRecentGifts(), enabled: open, staleTime: 10_000 });
  const teamKind: PackKind = kind ?? "nba";
  const teams = useQuery({ queryKey: ["cards", "pack-teams", teamKind], queryFn: () => getPackTeams({ data: { kind: teamKind } }), enabled: open && type === "team", staleTime: 10 * 60_000 });
  const players = useQuery({ queryKey: ["cards", "search", pq], queryFn: () => searchScores({ data: { q: pq } }), enabled: open && type === "player" && pq.length >= 2, staleTime: 5 * 60_000 });
  const playerHits = (players.data?.hits ?? []).filter((h) => h.kind === "player" && isCardSport(h.sport) && h.sport === playerSport).slice(0, 8);

  const add = (p: Person) => { setWho((w) => (w.some((x) => x.userId === p.userId) ? w : [...w, p])); setTerm(""); };
  const setPackType = (t: GiftType) => {
    setType(t);
    setTeam("");
    setPlayer(null);
    if (t === "team" && !kind) setKind("nba");
  };

  const targetLabel = type === "team" ? team : type === "player" ? player?.name ?? "" : "";
  const packName = giftPackName({ floor, allFloor: all, type, targetLabel });
  const ready = who.length > 0 && (type === "regular" || (type === "team" && Boolean(team) && Boolean(kind)) || (type === "player" && Boolean(player)));

  const send = useMutation({
    mutationFn: () => adminGiftPacks({
      data: {
        userIds: who.map((p) => p.userId),
        count,
        kind: type === "player" ? (player?.sport === "nba" ? "nba" : "nfl_off") : kind,
        type,
        target: type === "team" ? team : type === "player" ? player?.id ?? "" : "",
        floor,
        allFloor: Boolean(floor) && all,
        note,
      },
    }),
    onSuccess: (r) => {
      toast.success(`Sent ${r.created} ${r.created === 1 ? "pack" : "packs"} to ${who.length === 1 ? name(who[0]!) : `${who.length} people`}`);
      setNote("");
      void qc.invalidateQueries({ queryKey: ["cards"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const revoke = useMutation({
    mutationFn: (giftId: string) => adminRevokeGift({ data: { giftId } }),
    onSuccess: () => { toast.success("Gift taken back"); void qc.invalidateQueries({ queryKey: ["cards"] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  const recentRows = useMemo(() => recent.data?.gifts ?? [], [recent.data]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[94dvh] overflow-y-auto pb-[max(1.25rem,var(--safe-bottom))]">
        <SheetHeader><SheetTitle className="flex items-center gap-2 font-display text-2xl uppercase"><Gift className="h-5 w-5 text-primary" /> Gift packs</SheetTitle></SheetHeader>
        {recent.data && !recent.data.ready ? (
          <p className="mt-3 rounded-xl bg-surface-2 p-3 text-[13px] text-muted-foreground">Ask Lovable to "apply pending database migrations" to turn gift packs on.</p>
        ) : (
        <div className="mt-3 space-y-4">
          <section>
            <Label>Who gets it</Label>
            {who.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {who.map((p) => (
                  <span key={p.userId} className="flex h-8 items-center gap-1 rounded-full bg-primary/15 pl-3 pr-1.5 text-[12px] font-semibold text-primary">
                    {name(p)}{p.userId === me?.userId ? " (you)" : ""}
                    <button type="button" onClick={() => setWho((w) => w.filter((x) => x.userId !== p.userId))} aria-label={`Remove ${name(p)}`} className="rounded-full p-0.5"><X className="h-3.5 w-3.5" /></button>
                  </span>
                ))}
              </div>
            )}
            <div className="flex gap-2">
              {me && !who.some((x) => x.userId === me.userId) && <Button type="button" variant="outline" className="h-10 shrink-0" onClick={() => add(me)}><Sparkles className="h-4 w-4" /> Me</Button>}
              <label className="flex h-10 flex-1 items-center gap-2 rounded-xl border border-border bg-surface-2 px-3">
                <Search className="h-4 w-4 text-muted-foreground" />
                <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Add a username" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
                {people.isFetching && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
              </label>
            </div>
            {q.length >= 2 && (people.data ?? []).length > 0 && (
              <ul className="mt-1.5 divide-y divide-border rounded-xl border border-border">
                {people.data!.map((p) => (
                  <li key={p.userId}><button type="button" onClick={() => add(p)} className="flex w-full items-center justify-between px-3 py-2 text-left text-sm"><span className="font-semibold">{name(p)}</span><span className="truncate pl-2 text-[12px] text-muted-foreground">{p.displayName}</span></button></li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <Label>Quick picks</Label>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <Chip key={p.label} on={floor === p.floor && all === p.all && type === "regular"} onClick={() => { setPackType("regular"); setFloor(p.floor); setAll(p.all); }}>{p.label}</Chip>
              ))}
            </div>
          </section>

          <section>
            <Label>Pack</Label>
            <div className="flex flex-wrap gap-1.5">
              {(["regular", "team", "player"] as const).map((t) => <Chip key={t} on={type === t} onClick={() => setPackType(t)}>{PACK_TYPE_LABEL[t]}</Chip>)}
            </div>
          </section>

          {type !== "player" && (
            <section>
              <Label>Sport</Label>
              <div className="flex flex-wrap gap-1.5">
                {type === "regular" && <Chip on={kind === null} onClick={() => setKind(null)}>They pick</Chip>}
                {(["nba", "nfl_off", "nfl_def"] as const).map((k) => <Chip key={k} on={kind === k} onClick={() => { setKind(k); setTeam(""); }}>{PACK_KIND_LABEL[k]}</Chip>)}
              </div>
            </section>
          )}

          {type === "team" && (
            <section>
              <Label>Team</Label>
              {teams.isLoading ? <p className="flex items-center gap-2 text-[12px] text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading teams…</p> : (
                <div className="flex flex-wrap gap-1.5">
                  {(teams.data ?? []).map((t) => <Chip key={t.code} on={team === t.code} onClick={() => setTeam(t.code)}>{t.code}</Chip>)}
                  {(teams.data ?? []).length === 0 && <p className="text-[12px] text-muted-foreground">No teams have enough games yet.</p>}
                </div>
              )}
            </section>
          )}

          {type === "player" && (
            <section>
              <Label>Player</Label>
              <div className="mb-2 flex gap-1.5">
                {(["nba", "nfl"] as const).map((s) => <Chip key={s} on={playerSport === s} onClick={() => { setPlayerSport(s); setPlayer(null); }}>{s.toUpperCase()}</Chip>)}
              </div>
              {player ? (
                <div className="flex items-center justify-between rounded-xl bg-surface-2 px-3 py-2">
                  <span className="flex items-center gap-2 text-sm font-semibold"><User className="h-4 w-4 text-muted-foreground" /> {player.name}</span>
                  <button type="button" onClick={() => setPlayer(null)} className="text-[12px] font-semibold text-primary">Change</button>
                </div>
              ) : (
                <>
                  <label className="flex h-10 items-center gap-2 rounded-xl border border-border bg-surface-2 px-3">
                    <Search className="h-4 w-4 text-muted-foreground" />
                    <input value={pTerm} onChange={(e) => setPTerm(e.target.value)} placeholder={`Search any ${playerSport.toUpperCase()} player`} className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
                    {players.isFetching && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
                  </label>
                  {pq.length >= 2 && (
                    <ul className="mt-1.5 divide-y divide-border rounded-xl border border-border">
                      {!players.isFetching && playerHits.length === 0 && <li className="p-3 text-[12px] text-muted-foreground">No players match.</li>}
                      {playerHits.map((h) => (
                        <li key={h.id}><button type="button" className="flex w-full items-center gap-2 px-3 py-2 text-left" onClick={() => { setPlayer({ id: String(h.id), name: h.name, sport: playerSport }); setPTerm(""); }}>
                          <span className="min-w-0 flex-1 truncate text-sm font-semibold">{h.name}</span><span className="truncate text-[11px] text-muted-foreground">{h.subtitle}</span>
                        </button></li>
                      ))}
                    </ul>
                  )}
                </>
              )}
              <p className="mt-1 text-[11px] text-muted-foreground">NFL players open as an Offense or Defense pack by position.</p>
            </section>
          )}

          <section>
            <Label>Guaranteed finish</Label>
            <div className="flex flex-wrap gap-1.5">
              <Chip on={floor === null} onClick={() => setFloor(null)}>Normal odds</Chip>
              {[...GIFT_FLOORS].reverse().map((f) => <Chip key={f} on={floor === f} onClick={() => setFloor(f)}>{f === "black" || f === "moment" ? FINISH_LABEL[f] : `${FINISH_LABEL[f]}+`}</Chip>)}
            </div>
            {floor && (
              <label className="mt-2 flex items-center justify-between gap-3 rounded-xl bg-surface-2 px-3 py-2.5">
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold">Every card</span>
                  <span className="block text-[11px] text-muted-foreground">{all ? `All 3 Set Cards are ${FINISH_LABEL[floor]} or better.` : `Only the best card is guaranteed; the others roll normal odds.`}</span>
                </span>
                <Switch checked={all} onCheckedChange={setAll} aria-label="Every card" />
              </label>
            )}
            {floor === "black" || floor === "moment" || floor === "super" ? (
              <p className="mt-1.5 text-[11px] text-muted-foreground">Numbered finishes have limited copies per game. If every copy is gone (or there's no Moment to pull), the card drops to the next rarest one left.</p>
            ) : null}
          </section>

          <section>
            <Label>How many each</Label>
            <div className="flex flex-wrap gap-1.5">{COUNTS.map((n) => <Chip key={n} on={count === n} onClick={() => setCount(n)}>{n}</Chip>)}</div>
          </section>

          <section>
            <Label>Note (shown to them)</Label>
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} placeholder="e.g. Thanks for joining early" className="h-10 w-full rounded-xl border border-border bg-surface-2 px-3 text-sm outline-none focus:border-primary" />
          </section>

          <div className="rounded-xl border border-primary/40 bg-primary/5 p-3">
            <p className="text-[13px] font-bold">{count > 1 ? `${count}× ` : ""}{packName}{type === "regular" ? (kind ? ` · ${PACK_KIND_LABEL[kind]}` : " · they pick the sport") : type === "team" && kind ? ` · ${PACK_KIND_LABEL[kind]}` : ""}</p>
            <p className="text-[11px] text-muted-foreground">{giftPackPromise({ floor, allFloor: all })} Free, never uses a daily pack, skips the guarantees and boosts.</p>
          </div>
          <Button type="button" className="h-12 w-full" disabled={!ready || send.isPending} onClick={() => send.mutate()}>
            {send.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Gift className="h-4 w-4" />}
            {who.length === 0 ? "Pick who gets it" : !ready ? (type === "team" ? "Pick a team" : "Pick a player") : `Send to ${who.length === 1 ? name(who[0]!) : `${who.length} people`}`}
          </Button>

          <section>
            <Label>Recent gifts</Label>
            {recent.isLoading && <p className="text-[12px] text-muted-foreground">Loading…</p>}
            {!recent.isLoading && recentRows.length === 0 && <p className="text-[12px] text-muted-foreground">No gifts yet.</p>}
            <ul className="space-y-1.5">
              {recentRows.map((g) => (
                <li key={g.id} className={`flex items-center gap-2 rounded-xl border border-border px-3 py-2 ${g.openedAt ? "opacity-60" : ""}`}>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-bold">{g.username ? `@${g.username}` : g.displayName || "Someone"} · {giftPackName(g)}{g.kind ? ` · ${PACK_KIND_LABEL[g.kind]}` : ""}</span>
                    <span className="block truncate text-[11px] text-muted-foreground">{g.openedAt ? `Opened ${new Date(g.openedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : "Waiting to be opened"} · sent {new Date(g.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}{g.note ? ` · "${g.note}"` : ""}</span>
                  </span>
                  {!g.openedAt && (
                    <button type="button" onClick={() => revoke.mutate(g.id)} disabled={revoke.isPending} className="text-muted-foreground" aria-label="Take back this gift"><Trash2 className="h-4 w-4" /></button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

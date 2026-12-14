import { useState } from "react";
import { ShareButton } from "@/components/chat/share-button";
import { StubPhoto } from "@/components/stubs/stub-photo";
import { useAuth } from "@/lib/auth";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Armchair, Loader2, MapPin, Pencil, Radio, StickyNote, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { APP_NAME } from "@/lib/app-config";
import { isSportKey } from "@/lib/sports-config";
import { deleteStub, getStub, updateStub } from "@/lib/stubs.functions";
import { eventWinner, isEventStub, stubDate, stubFinal, stubResult, stubTitle, stubWinner, type Stub, type StubSide } from "@/lib/stubs";
import { Button } from "@/components/ui/button";
import { ShareStubButton } from "@/components/stubs/stubs-extras";
import { Input } from "@/components/ui/input";
import { ResultPill, SideChip, sportLabel, StageChip, stageOptions, StubsShell, TeamMark } from "@/components/stubs/stubs-ui";

export const Route = createFileRoute("/stubs/$id")({
  head: () => ({
    meta: [
      { title: `Game Stub | ${APP_NAME}` },
      { name: "description", content: "A game you were at: score, result, seat and notes." },
      { property: "og:title", content: `Game Stub | ${APP_NAME}` },
      { property: "og:description", content: "One game from your Stubs log." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: StubDetail,
});

function StubDetail() {
  const { id } = Route.useParams();
  const q = useQuery({ queryKey: ["stub", id], queryFn: () => getStub({ data: { id } }), staleTime: 30_000 });
  const [editing, setEditing] = useState(false);
  const { user } = useAuth();
  const stub = q.data?.stub;

  if (q.isLoading) {
    return <StubsShell title="Stub" back><div className="h-64 animate-pulse rounded-2xl bg-surface-2/50" /></StubsShell>;
  }
  if (!stub) {
    return <StubsShell title="Stub" back><p className="rounded-xl border border-border bg-surface-1 p-4 text-sm text-muted-foreground">This stub isn't available.</p></StubsShell>;
  }

  const result = stubResult(stub);
  const winner = stubWinner(stub);
  const myTeam = stub.side === "home" ? stub.home_team : stub.side === "away" ? stub.away_team : null;
  const seen = stub.side === "away" ? q.data!.seenCounts.away : q.data!.seenCounts.home;
  const facts: string[] = [];
  const event = isEventStub(stub);
  if (event) for (const l of stub.leaders.slice(0, 3)) facts.push(`${l.label}: ${l.player}${l.stat ? ` · ${l.stat}` : ""}`);
  if (!event && stubFinal(stub)) facts.push(`Final: ${stub.away_team} ${stub.away_score}, ${stub.home_team} ${stub.home_score}`);
  if (winner) facts.push(winner === "Tie" ? "Ended in a tie" : `${winner} won`);
  if (myTeam && result) facts.push(result === "W" ? `You saw ${myTeam} win` : result === "L" ? `You saw ${myTeam} lose` : `You saw ${myTeam} tie`);
  if (!event) for (const l of stub.leaders.slice(0, 2)) facts.push(`${l.player} (${l.team}) · ${l.stat}`);
  if (myTeam && seen > 1) facts.push(`You've seen ${myTeam} ${seen} times`);
  else if (!myTeam && !event) {
    const n = Math.max(q.data!.seenCounts.home, q.data!.seenCounts.away);
    if (n > 1) facts.push(`You've seen ${q.data!.seenCounts.home >= q.data!.seenCounts.away ? stub.home_team : stub.away_team} ${n} times`);
  }

  return (
    <StubsShell title={stubTitle(stub)} subtitle={stubDate(stub.game_date)} back>
      {/* Hero ticket */}
      <section className="relative overflow-hidden rounded-2xl border border-border bg-surface-1">
        <div className="flex items-center justify-between border-b-2 border-dashed border-border/80 px-4 py-2.5 text-[10px] font-bold uppercase tracking-[0.2em]">
          <span className="text-primary">{sportLabel(stub.sport)} · Admit one</span>
          {stub.status === "in" ? <span className="flex items-center gap-1 text-destructive"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-destructive" />Live</span>
            : <span className="text-muted-foreground">{stubFinal(stub) ? "Final" : stub.status === "pre" ? "Upcoming" : "No score"}</span>}
        </div>
        {event ? (
          <div className="px-4 py-5 text-center">
            <p className="font-display text-2xl uppercase leading-tight">{stub.home_team}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">{stub.away_team}</p>
            {eventWinner(stub) ? <p className="mt-2 text-sm font-semibold text-primary">{eventWinner(stub)}</p> : null}
          </div>
        ) : (
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 py-5">
          {(["away", "home"] as const).map((k, i) => {
            const name = k === "home" ? stub.home_team : stub.away_team;
            const team = (
              <div key={k} className={`flex flex-col items-center gap-1.5 text-center ${stub.side === k ? "" : "opacity-85"}`}>
                <TeamMark logo={k === "home" ? stub.home_logo : stub.away_logo} code={k === "home" ? stub.home_code : stub.away_code} name={name} color={k === "home" ? stub.home_color : stub.away_color} size={52} />
                <p className={`line-clamp-2 text-xs ${stub.side === k ? "font-bold text-primary" : "font-semibold"}`}>{name}</p>
                <p className="font-display text-4xl leading-none tabular-nums">{stub.home_score != null ? (k === "home" ? stub.home_score : stub.away_score) : "–"}</p>
              </div>
            );
            return i === 0 ? [team, <span key="at" className="font-display text-lg text-muted-foreground">@</span>] : team;
          })}
        </div>
        )}
        <div className="flex items-center justify-center gap-2 border-t border-border/70 bg-surface-2/50 px-4 py-2.5">
          {event ? null : <SideChip side={stub.side} />}
          <ResultPill result={result} />
          <StageChip stage={stub.stage} />
        </div>
      </section>

      <section className="mt-3 overflow-hidden rounded-xl border border-border bg-surface-1">
        <Row icon={<MapPin className="h-4 w-4" />} label={event ? (stub.sport === "golf" ? "Course" : stub.sport === "tennis" ? "Venue" : "Track") : "Stadium"} value={stub.venue || "—"} />
        <Row icon={<Armchair className="h-4 w-4" />} label="Seat" value={stub.seat || "—"} />
        <Row icon={<StickyNote className="h-4 w-4" />} label="Date" value={stubDate(stub.game_date, "long")} />
        {stub.note && <p className="border-t border-border/70 px-3 py-3 text-sm leading-relaxed">{stub.note}</p>}
      </section>

      {user && (stub as { user_id?: string }).user_id === user.id && (
        <StubPhoto stubId={stub.id} userId={user.id} path={(stub as { photo_path?: string | null }).photo_path ?? null} onChange={() => void q.refetch()} />
      )}

      {facts.length > 0 && (
        <section className="mt-3 rounded-xl border border-border bg-surface-1 p-3">
          <h2 className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-primary">The game</h2>
          <ul className="space-y-1.5">{facts.slice(0, 5).map((f) => <li key={f} className="flex gap-2 text-sm"><span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-primary" />{f}</li>)}</ul>
        </section>
      )}

      {stub.game_id && isSportKey(stub.sport) && (
        <Button asChild variant="outline" className="mt-3 h-11 w-full">
          <Link to="/live/$gameId" params={{ gameId: stub.game_id }} search={{ sport: stub.sport, ...(stub.competition ? { competition: stub.competition } : {}) } as never}>
            <Radio className="mr-1.5 h-4 w-4" />{stub.status === "in" ? "Open live game" : "Open in Scores"}
          </Link>
        </Button>
      )}

      <ShareStubButton stub={stub} />
      {user && (stub as { user_id?: string }).user_id === user.id && (
        <ShareButton
          label="Send to a chat"
          className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-md border border-border bg-surface-1 text-sm font-semibold active:bg-surface-2"
          share={() => {
            const comp = stub.competition && stub.competition !== "all" ? `&competition=${encodeURIComponent(stub.competition)}` : "";
            const scored = stub.home_score != null && stub.away_score != null;
            return {
              kind: "stub",
              path: stub.game_id ? `/live/${encodeURIComponent(stub.game_id)}?sport=${stub.sport}${comp}` : "/stubs",
              kicker: `${sportLabel(stub.sport)} · I was there`,
              title: stubTitle(stub),
              // Seat and notes stay private.
              subtitle: [stub.venue, stubDate(stub.game_date, "long")].filter(Boolean).join(" · "),
              badge: stub.stage || (stubFinal(stub) ? "Final" : null),
              ...(event
                ? { stats: eventWinner(stub) ? [{ label: "Winner", value: String(eventWinner(stub)) }] : [] }
                : {
                    sides: [
                      { name: stub.away_team, short: stub.away_code, logo: stub.away_logo || null, color: stub.away_color || null, score: scored ? String(stub.away_score) : null },
                      { name: stub.home_team, short: stub.home_code, logo: stub.home_logo || null, color: stub.home_color || null, score: scored ? String(stub.home_score) : null },
                    ],
                  }),
              rows: stub.leaders.slice(0, 3).map((l) => ({ label: l.player, sub: l.label, image: l.headshot || null, value: l.stat })),
            };
          }}
        />
      )}

      {editing ? <EditStub stub={stub} onDone={() => setEditing(false)} /> : <Actions stub={stub} onEdit={() => setEditing(true)} />}
    </StubsShell>
  );
}

function Row({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 border-b border-border/70 px-3 py-2.5 last:border-b-0">
      <span className="text-primary">{icon}</span>
      <span className="w-16 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</span>
      <span className="min-w-0 flex-1 truncate text-right text-sm">{value}</span>
    </div>
  );
}

function Actions({ stub, onEdit }: { stub: Stub; onEdit: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const remove = async () => {
    setBusy(true);
    try {
      await deleteStub({ data: { id: stub.id } });
      await qc.invalidateQueries({ queryKey: ["stubs"] });
      toast.success("Stub deleted");
      void navigate({ to: "/stubs", replace: true });
    } catch {
      toast.error("Couldn't delete it.");
      setBusy(false);
    }
  };
  return (
    <div className="mt-4 grid grid-cols-2 gap-2">
      <Button variant="outline" className="h-11" onClick={onEdit}><Pencil className="mr-1.5 h-4 w-4" />Edit</Button>
      {confirm ? (
        <Button variant="destructive" className="h-11" disabled={busy} onClick={() => void remove()}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Tap to confirm"}</Button>
      ) : (
        <Button variant="outline" className="h-11 text-destructive" onClick={() => setConfirm(true)}><Trash2 className="mr-1.5 h-4 w-4" />Delete</Button>
      )}
    </div>
  );
}

function EditStub({ stub, onDone }: { stub: Stub; onDone: () => void }) {
  const qc = useQueryClient();
  const [side, setSide] = useState<StubSide>(stub.side);
  const [seat, setSeat] = useState(stub.seat ?? "");
  const [note, setNote] = useState(stub.note ?? "");
  const [venue, setVenue] = useState(stub.venue);
  const [stage, setStage] = useState(stub.stage ?? "");
  const [hs, setHs] = useState(stub.home_score?.toString() ?? "");
  const [as, setAs] = useState(stub.away_score?.toString() ?? "");
  const [busy, setBusy] = useState(false);
  const linked = Boolean(stub.game_id);
  const save = async () => {
    setBusy(true);
    try {
      const n = (v: string) => (v === "" ? null : Number.parseInt(v, 10));
      await updateStub({ data: { id: stub.id, side, seat: seat.trim() || null, note: note.trim() || null, stage, venue: venue.trim(), home_score: linked ? stub.home_score : n(hs), away_score: linked ? stub.away_score : n(as) } });
      await Promise.all([qc.invalidateQueries({ queryKey: ["stubs"] }), qc.invalidateQueries({ queryKey: ["stub", stub.id] })]);
      toast.success("Saved");
      onDone();
    } catch {
      toast.error("Couldn't save changes.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="mt-4 space-y-2 rounded-xl border border-primary/40 bg-surface-1 p-3">
      <div className={isEventStub(stub) ? "hidden" : "grid grid-cols-3 gap-1.5"}>
        {([["away", stub.away_team], ["home", stub.home_team], ["neutral", "Just there"]] as const).map(([k, label]) => (
          <button key={k} type="button" onClick={() => setSide(k)} className={`h-10 truncate rounded-lg border px-2 text-xs font-bold ${side === k ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface-2 text-muted-foreground"}`}>{label}</button>
        ))}
      </div>
      {!linked && !isEventStub(stub) && (
        <div className="grid grid-cols-2 gap-2">
          <Input placeholder={`${stub.away_team} score`} inputMode="numeric" value={as} onChange={(e) => setAs(e.target.value.replace(/\D/g, ""))} />
          <Input placeholder={`${stub.home_team} score`} inputMode="numeric" value={hs} onChange={(e) => setHs(e.target.value.replace(/\D/g, ""))} />
        </div>
      )}
      <div className="grid grid-cols-3 gap-1.5">
        {(stageOptions(stub.sport).includes(stage) ? stageOptions(stub.sport) : [...stageOptions(stub.sport).slice(0, 2), stage]).map((o) => (
          <button key={o || "reg"} type="button" onClick={() => setStage(o)}
            className={`h-9 truncate rounded-lg border px-1 text-[11px] font-bold ${stage === o ? "border-primary bg-primary/12 text-primary" : "border-border bg-surface-2/70 text-muted-foreground"}`}>
            {o || (stub.sport === "ufc" ? "Regular fight" : "Regular season")}
          </button>
        ))}
      </div>
      <Input placeholder="Stadium" value={venue} onChange={(e) => setVenue(e.target.value)} maxLength={160} />
      <Input placeholder="Seat" value={seat} onChange={(e) => setSeat(e.target.value)} maxLength={80} />
      <textarea value={note} onChange={(e) => setNote(e.target.value.slice(0, 280))} rows={3} placeholder="Note" className="w-full resize-none rounded-md border border-border bg-surface-2 p-2.5 text-sm outline-none focus:border-primary/60" />
      <div className="grid grid-cols-2 gap-2">
        <Button variant="ghost" onClick={onDone}>Cancel</Button>
        <Button disabled={busy} onClick={() => void save()}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}</Button>
      </div>
    </section>
  );
}

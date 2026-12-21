/**
 * Jump In online — the lobby, the waiting room and the hand-off into a match.
 * Admin testing only: the site admin can make a room or use Play now; anyone
 * signed in can join with a code and plays only that match.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useNavigate } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";
import { TeamMark } from "@/components/rebuild/kit";
import { useAuth } from "@/lib/auth";
import { safeReturnPath } from "@/lib/growth";
import { listOpponents } from "@/lib/games-duel.functions";
import { jumpCreate, jumpGet, jumpInvite, jumpJoin, jumpLeave, jumpLobby, jumpReport, jumpRules, type JumpMatchView } from "@/lib/jump-online.functions";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import type { RebuildPack } from "@/lib/rebuild/pack";
import { newMatch } from "@/lib/rebuild/play/match";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { loadPack } from "@/lib/rebuild/store";

import { OnlineMatch, type Transport } from "./online-match";
import { useJumpPrefs } from "./prefs";
import { RulesEditor } from "./rules-editor";
import { TeamGrid } from "./team-grid";

/** The app's transport: a realtime broadcast channel named for the match. Nothing sent on it is stored. */
function liveTransport(id: string): Transport {
  let handler: (type: string, payload: unknown) => void = () => undefined;
  const ch = supabase
    .channel(`jump-live-${id}`, { config: { broadcast: { self: false } } })
    .on("broadcast", { event: "m" }, (msg) => {
      const p = msg["payload"] as { t?: string; d?: unknown };
      if (typeof p?.t === "string") handler(p.t, p.d);
    })
    .subscribe();
  return {
    send: (type, payload) => void ch.send({ type: "broadcast", event: "m", payload: { t: type, d: payload } }),
    on: (fn) => (handler = fn),
    close: () => void supabase.removeChannel(ch),
  };
}

export function JumpOnline({ code, auto, onAutoDone }: { code?: string | undefined; auto?: "quick" | "invite" | undefined; /** The start-screen action has been carried out: take it out of the address so coming back here doesn't do it again. */ onAutoDone?: (() => void) | undefined }) {
  const openedAt = useRef(Date.now());
  const { user, ready } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const lobbyFn = useServerFn(jumpLobby);
  const createFn = useServerFn(jumpCreate);
  const joinFn = useServerFn(jumpJoin);
  const getFn = useServerFn(jumpGet);
  const leaveFn = useServerFn(jumpLeave);
  const reportFn = useServerFn(jumpReport);
  const inviteFn = useServerFn(jumpInvite);
  const rulesFn = useServerFn(jumpRules);
  const [rulesBusy, setRulesBusy] = useState(false);
  const [rulesErr, setRulesErr] = useState<string | null>(null);
  const peopleFn = useServerFn(listOpponents);
  /** Who you've sent the pop-up to for this room: id → sent, or the reason it didn't go. */
  const [sent, setSent] = useState<Record<string, string>>({});
  const [pack, setPack] = useState<RebuildPack | null>(null);
  const [room, setRoom] = useState<JumpMatchView | null>(null);
  const [want, setWant] = useState<{ kind: "invite" | "quick" | "join"; code?: string } | null>(null);
  const [typed, setTyped] = useState(code ?? "");
  const [err, setErr] = useState<string | null>(null);
  const [prefs, setPrefs] = useJumpPrefs();
  const autoDone = useRef(false);
  useEffect(() => void loadPack().then(setPack).catch(() => setErr("Couldn't load the teams. Check your connection.")), []);

  const lobby = useQuery({ queryKey: ["jump-lobby"], queryFn: () => lobbyFn(), enabled: !!user && !room, staleTime: 0, refetchOnMount: "always" });
  // A room of yours that's still open (you closed the app mid-wait or mid-game): pick it back up.
  useEffect(() => {
    if (!room && lobby.data?.current) setRoom(lobby.data.current);
  }, [lobby.data, room]);
  // Waiting for someone to join: ask every couple of seconds.
  useQuery({
    queryKey: ["jump-room", room?.id, room?.status],
    queryFn: async () => {
      const v = await getFn({ data: { id: (room as JumpMatchView).id } });
      // Only if we're still looking at that room: an answer about an older room must never replace a newer one.
      setRoom((cur) => (cur && cur.id === v.id ? v : cur));
      return v;
    },
    enabled: !!room && room.status === "lobby",
    refetchInterval: 2500,
  });

  type Want = { kind: "invite" | "quick" | "join"; code?: string };
  const start = useMutation({
    mutationFn: async ({ team, w }: { team: number; w: Want }) => (w.kind === "join" ? joinFn({ data: { code: w.code ?? typed, team } }) : createFn({ data: { team, quick: w.kind === "quick" } })),
    onSuccess: (v) => (setRoom(v), setWant(null), setErr(null)),
    onError: (e: Error) => (setErr(e.message), setWant(null)),
  });
  /** Start something. With a team already set up it goes straight in; otherwise it asks for one first. */
  const go = (w: Want) => {
    setErr(null);
    if (prefs.team != null) start.mutate({ team: prefs.team, w });
    else setWant(w);
  };

  // The people you can send a pop-up invite to (friends and league mates), while a room of yours is waiting.
  const people = useQuery({ queryKey: ["games", "opponents"], queryFn: () => peopleFn(), enabled: !!user && !!room && room.status === "lobby" && !room.open && room.seat === 0, staleTime: 60_000 });
  const invite = (id: string) => {
    if (!room) return;
    setSent((x) => ({ ...x, [id]: "Sending…" }));
    void inviteFn({ data: { id: room.id, user: id } })
      .then(() => setSent((x) => ({ ...x, [id]: "Sent" })))
      .catch((e: Error) => setSent((x) => ({ ...x, [id]: e.message })));
  };
  const base = useMemo(() => (pack ? newSave(pack, 0, 0, 1) : null), [pack]);
  const transport = useRef<{ id: string; t: Transport } | null>(null);
  if (room?.status === "active" && transport.current?.id !== room.id) {
    transport.current?.t.close();
    transport.current = { id: room.id, t: liveTransport(room.id) };
  }
  useEffect(() => () => transport.current?.t.close(), []);

  // Sent here from the start screen (or an invite link) to do one thing: do it as soon as the lobby has loaded.
  const lobbyReady = lobby.data?.ready;
  const lobbyAdmin = lobby.data?.admin;
  useEffect(() => {
    // Only on what the server says right now (not a copy from before this screen opened): acting on an old copy
    // made a second room and killed the one a friend had just been invited to.
    if (autoDone.current || room || !lobbyReady || lobby.isFetching || lobby.dataUpdatedAt < openedAt.current || lobby.data?.current) return;
    if (auto && lobbyAdmin) {
      autoDone.current = true;
      onAutoDone?.();
      go({ kind: auto });
    } else if (code) {
      // Came in from an invite: straight to it (you're asked for a team first if you've never picked one).
      autoDone.current = true;
      go({ kind: "join", code });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, code, lobbyReady, lobbyAdmin, room, lobby.isFetching, lobby.dataUpdatedAt]);

  if (!ready) return <div className="py-20 text-center text-sm text-muted-foreground">Loading…</div>;
  if (!user)
    return (
      <div className="mx-auto mt-16 max-w-sm rounded-2xl border border-border bg-surface p-6 text-center">
        <div className="font-display text-2xl">Play online</div>
        <p className="mt-1 text-sm text-muted-foreground">Head to head against another player, both phones at once. Sign in to find a match or join a friend.</p>
        <button
          type="button"
          onClick={() => {
            // Come straight back here (with the friend's code, if there was one) once signed in.
            const back = safeReturnPath(window.location.pathname + window.location.search);
            try {
              if (back) sessionStorage.setItem("bb-after-login", back);
            } catch {
              /* private mode */
            }
            void navigate({ to: "/login" });
          }}
          className="mt-4 h-11 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground"
        >
          Sign in to play
        </button>
        <p className="mt-3 text-xs text-muted-foreground">Against the computer needs no account: go back and pick Play a game.</p>
      </div>
    );

  // --- in a match
  if (room && room.status === "active" && base && room.teams[1] != null && transport.current) {
    const t = room.teams as [number, number];
    const L = (i: number) => lineupFrom(autoDepth(rosterOf(base, i)), rosterOf(base, i));
    return (
      <OnlineMatch
        key={room.id}
        matchId={room.id}
        seat={room.seat}
        start={newMatch(room.seed, room.rules)}
        teams={[base.teams[t[0]], base.teams[t[1]]]}
        lineups={[L(t[0]), L(t[1])]}
        names={[room.names[0], room.names[1] ?? "Player"]}
        transport={transport.current.t}
        onOver={(score, dispute) => void reportFn({ data: { id: room.id, score, dispute: !!dispute } }).catch(() => undefined)}
        onLeave={() => {
          transport.current?.t.close();
          transport.current = null;
          setRoom(null);
          void qc.invalidateQueries({ queryKey: ["jump-lobby"] });
        }}
      />
    );
  }

  // --- waiting for the other player
  if (room && room.status === "lobby") {
    const link = typeof window === "undefined" ? "" : `${window.location.origin}/rebuild/online?code=${room.code}`;
    return (
      <div className="mx-auto mt-6 max-w-sm rounded-2xl border border-border bg-surface p-5 text-center">
        <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{room.open ? "Play now · ranked" : "Invite a friend"}</div>
        {room.open ? (
          <div className="mt-3 font-display text-xl">Looking for an opponent…</div>
        ) : (
          <>
            <div className="mt-3 text-sm text-muted-foreground">Send them this code</div>
            <div className="mt-1 font-display text-5xl tracking-[0.2em]">{room.code}</div>
            <button
              type="button"
              onClick={() => void (navigator.share ? navigator.share({ title: "Jump In", text: `Play me in Jump In. Code ${room.code}`, url: link }).catch(() => undefined) : navigator.clipboard?.writeText(link))}
              className="mt-3 h-11 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground"
            >
              Share the link
            </button>
            <p className="mt-2 text-xs text-muted-foreground">They open the link (or type the code under Rebuild → Jump In online), pick a team, and the game starts on both phones.</p>
            {room.seat === 0 && (
              <div className="mt-4 rounded-xl border border-border bg-background p-3">
                <RulesEditor
                  rules={room.rules}
                  busy={rulesBusy}
                  onChange={(next) => {
                    // Shown at once; put back if the server says no.
                    const before = room;
                    setRulesBusy(true);
                    setRulesErr(null);
                    setRoom({ ...room, rules: next });
                    void rulesFn({ data: { id: room.id, rules: next as unknown as Record<string, unknown> } })
                      .then((v) => setRoom((cur) => (cur && cur.id === v.id && cur.status === "lobby" ? { ...cur, rules: v.rules } : cur)))
                      .catch((e: Error) => (setRulesErr(e.message), setRoom((cur) => (cur && cur.id === before.id ? { ...cur, rules: before.rules } : cur))))
                      .finally(() => setRulesBusy(false));
                  }}
                />
                {rulesErr && <p className="mt-2 text-xs text-destructive">{rulesErr}</p>}
              </div>
            )}
            <div className="mt-4 text-left">
              <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Or send it in the app</div>
              <p className="mt-0.5 text-[11px] text-muted-foreground">They get a pop-up wherever they are in the app. Tapping it drops them into this game.</p>
              <div className="mt-2 max-h-[34dvh] space-y-1 overflow-y-auto">
                {people.isLoading && <p className="text-xs text-muted-foreground">Loading your friends and league mates…</p>}
                {!people.isLoading && (people.data ?? []).length === 0 && <p className="text-xs text-muted-foreground">Nobody to list yet: this shows people you follow who follow you back, and your league mates. Use the code or link above.</p>}
                {(people.data ?? []).map((o) => (
                  <div key={o.id} className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-2">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{o.name}</span>
                      <span className="block truncate text-[11px] text-muted-foreground">{sent[o.id] && sent[o.id] !== "Sent" && sent[o.id] !== "Sending…" ? sent[o.id] : o.via}</span>
                    </span>
                    <button type="button" disabled={sent[o.id] === "Sent" || sent[o.id] === "Sending…"} onClick={() => invite(o.id)} className="h-9 shrink-0 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:bg-secondary disabled:text-muted-foreground">
                      {sent[o.id] === "Sent" ? "Sent" : sent[o.id] === "Sending…" ? "Sending…" : "Invite"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
        <div className="mt-3 flex items-center justify-center gap-2 text-sm">
          <TeamMark team={base?.teams[room.teams[0]]} size={28} /> You're the {base?.teams[room.teams[0]]?.nick}
        </div>
        <button type="button" onClick={() => void leaveFn({ data: { id: room.id } }).finally(() => (setRoom(null), void qc.invalidateQueries({ queryKey: ["jump-lobby"] })))} className="mt-4 text-sm text-muted-foreground underline">
          Cancel
        </button>
      </div>
    );
  }
  if (room && (room.status === "done" || room.status === "expired")) {
    return (
      <div className="mx-auto mt-10 max-w-sm rounded-2xl border border-border bg-surface p-5 text-center">
        <div className="font-display text-xl">{room.status === "done" && room.score ? `Final: ${room.score[room.seat]} – ${room.score[room.seat === 0 ? 1 : 0]}` : room.status === "expired" ? "That room was closed" : "That game is over"}</div>
        {room.status === "expired" && <p className="mt-1 text-xs text-muted-foreground">Nobody joined it, or a newer room replaced it. Start a new one and invite again.</p>}
        <button type="button" onClick={() => (setRoom(null), void qc.invalidateQueries({ queryKey: ["jump-lobby"] }))} className="mt-4 h-11 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground">
          Back to online
        </button>
      </div>
    );
  }

  // --- pick a team (only when none is set up yet, or you asked to change it)
  if (want && base) {
    return (
      <div>
        <button type="button" onClick={() => setWant(null)} className="mb-2 text-sm text-muted-foreground">
          ‹ Back
        </button>
        <div className="font-display text-xl">Pick your team</div>
        <p className="mb-2 text-xs text-muted-foreground">Real rosters and ratings. Both of you can pick the same team. It's saved as your team.</p>
        <TeamGrid base={base} value={prefs.team} busy={start.isPending} onPick={(team) => (setPrefs({ team }), start.mutate({ team, w: want }))} />
      </div>
    );
  }
  if (start.isPending) return <div className="py-20 text-center text-sm text-muted-foreground">Setting up the game…</div>;

  // --- lobby
  const d = lobby.data;
  return (
    <div className="space-y-3">
      {err && <div className="rounded-xl border border-destructive/50 p-3 text-sm">{err}</div>}
      {d && !d.ready && (
        <div className="rounded-xl border border-primary/50 bg-primary/10 p-3 text-sm">
          <div className="font-semibold">One step left before online works</div>
          <div className="mt-0.5 text-xs text-muted-foreground">The new database tables haven't been added yet. Open Lovable and Publish so migration 0282 runs. This box goes away once it has.</div>
        </div>
      )}
      <div className="rounded-2xl border border-border bg-surface p-4">
        <div className="flex items-end justify-between">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Your ladder points</div>
            <div className="font-display text-4xl tabular-nums">{d?.me.rating ?? "…"}</div>
          </div>
          <div className="text-right text-sm text-muted-foreground">
            {d ? `${d.me.wins}-${d.me.losses}${d.me.draws ? `-${d.me.draws}` : ""}` : ""}
            <div className="text-xs">ranked record</div>
          </div>
        </div>
        {d?.admin && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" disabled={!d.ready} onClick={() => go({ kind: "quick" })} className="h-12 rounded-xl bg-primary disabled:opacity-40 text-sm font-semibold text-primary-foreground">
              Play now · ranked
            </button>
            <button type="button" disabled={!d.ready} onClick={() => go({ kind: "invite" })} className="h-12 rounded-xl border disabled:opacity-40 border-border bg-surface-2 text-sm font-semibold">
              Invite a friend
            </button>
          </div>
        )}
        <div className="mt-2 flex gap-2">
          {/* 16px text: anything smaller makes iPhones zoom in on focus. */}
          <input value={typed} onChange={(e) => setTyped(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))} placeholder="Friend's code" inputMode="text" autoCapitalize="characters" className="h-12 min-w-0 flex-1 rounded-xl border border-border bg-background px-3 text-base tracking-widest" />
          <button type="button" disabled={typed.length < 4} onClick={() => go({ kind: "join", code: typed })} className="h-12 rounded-xl border border-border px-4 text-sm font-semibold disabled:opacity-40">
            Join
          </button>
        </div>
        {base && (
          <div className="mt-3 flex items-center gap-2 text-sm">
            {prefs.team != null ? <TeamMark team={base.teams[prefs.team]} size={26} /> : null}
            <span className="min-w-0 flex-1 truncate">{prefs.team != null ? `You play as the ${base.teams[prefs.team]?.nick}` : "No team picked yet. You'll choose when you start."}</span>
            {prefs.team != null && (
              <button type="button" onClick={() => setPrefs({ team: null })} className="text-xs font-semibold text-primary">
                Change
              </button>
            )}
          </div>
        )}
        {d && !d.admin && <p className="mt-2 text-xs text-muted-foreground">Online play is being tested. You can join a friend's game with their code.</p>}
      </div>
      <div className="rounded-2xl border border-border bg-surface p-4 text-sm">
        <div className="font-semibold">How it works</div>
        <ul className="mt-1 space-y-1 text-xs text-muted-foreground">
          <li>Both phones at once. One of you is on offense, the other on defense, then you swap.</li>
          <li>Three drives each. Tied after that: overtime drives from the 35 until someone leads.</li>
          <li>You get 20 seconds to pick a play (three to choose from) or a coverage and a defender.</li>
          <li>Play now counts on the ladder. Invites don't, and you can change their settings (drives, red-zone starts, shootout, turbo and more).</li>
          <li>BB Points: 10 for finishing a match, 10 more for winning, for your first three matches a day.</li>
        </ul>
      </div>
      {d && d.top.length > 0 && (
        <div className="rounded-2xl border border-border bg-surface p-4">
          <div className="text-sm font-semibold">Ladder</div>
          <div className="mt-1 divide-y divide-border text-sm">
            {d.top.map((r, i) => (
              <div key={i} className={`flex items-center gap-2 py-1.5 ${r.you ? "font-semibold text-primary" : ""}`}>
                <span className="w-5 text-xs tabular-nums text-muted-foreground">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate">{r.name}</span>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {r.wins}-{r.losses}
                </span>
                <span className="w-12 text-right tabular-nums">{r.rating}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

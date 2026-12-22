/**
 * Rebuild NBA · Gameday online — the lobby: pick a team, play the next person waiting or invite a friend with a
 * code, then the match (online-match.tsx). Needs no save. Rooms and results are decided on the server
 * (lib/rebuild/nba/play/online.functions.ts); while Rebuild is in testing only the site admin and beta testers
 * can make a room, and anyone signed in can join one with its code.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { hoopCreate, hoopGet, hoopJoin, hoopLeave, hoopLobby, hoopReport, type HoopMatchView } from "@/lib/rebuild/nba/play/online.functions";
import type { NbaPack } from "@/lib/rebuild/nba/pack";
import { loadNbaPack } from "@/lib/rebuild/nba/store";
import { NbaOnlineMatch, type HoopTransport } from "./online-match";

function liveTransport(id: string): HoopTransport {
  let handler: (type: string, payload: unknown) => void = () => undefined;
  const ch = supabase
    .channel(`hoop-live-${id}`, { config: { broadcast: { self: false } } })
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

const TEAM_KEY = "bb-hoop-online-team";
const errText = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Try again.");

export function NbaOnline({ code }: { code?: string | undefined }) {
  const { user, ready } = useAuth();
  const qc = useQueryClient();
  const lobbyFn = useServerFn(hoopLobby);
  const createFn = useServerFn(hoopCreate);
  const joinFn = useServerFn(hoopJoin);
  const getFn = useServerFn(hoopGet);
  const leaveFn = useServerFn(hoopLeave);
  const reportFn = useServerFn(hoopReport);
  const [pack, setPack] = useState<NbaPack | null>(null);
  const [team, setTeam] = useState<number>(() => {
    if (typeof window === "undefined") return 0;
    const v = Number(window.localStorage.getItem(TEAM_KEY));
    return Number.isInteger(v) && v >= 0 ? v : 0;
  });
  const [quarter, setQuarter] = useState(4);
  const [typed, setTyped] = useState(code ?? "");
  const [room, setRoom] = useState<HoopMatchView | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const transport = useRef<{ id: string; t: HoopTransport } | null>(null);

  useEffect(() => {
    let live = true;
    loadNbaPack().then(
      (p) => live && setPack(p),
      () => live && setErr("Couldn't load the league. Check your connection."),
    );
    return () => void (live = false);
  }, []);
  useEffect(() => {
    try {
      window.localStorage.setItem(TEAM_KEY, String(team));
    } catch {
      /* private mode */
    }
  }, [team]);

  const lobby = useQuery({ queryKey: ["hoop-lobby", user?.id], queryFn: () => lobbyFn(), enabled: !!user, staleTime: 15_000 });
  // A room of yours that is still open (you reloaded, or came back to the app).
  useEffect(() => {
    if (!room && lobby.data?.current) setRoom(lobby.data.current);
  }, [lobby.data, room]);

  // While waiting for someone: ask the server every 2 s whether they have joined.
  useEffect(() => {
    if (!room || room.status !== "lobby") return;
    const id = room.id;
    const t = window.setInterval(() => {
      void getFn({ data: { id } }).then(
        (r) => setRoom((cur) => (cur && cur.id === id ? r : cur)),
        () => undefined,
      );
    }, 2000);
    return () => window.clearInterval(t);
  }, [room, getFn]);

  // One channel per match, closed when the match is over or the screen goes away.
  if (room && room.status === "active" && transport.current?.id !== room.id) {
    transport.current?.t.close();
    transport.current = { id: room.id, t: liveTransport(room.id) };
  }
  useEffect(
    () => () => {
      transport.current?.t.close();
      transport.current = null;
    },
    [],
  );

  const create = useMutation({
    mutationFn: (quick: boolean) => createFn({ data: { team, quick, quarter } }),
    onSuccess: (r) => {
      setErr(null);
      setRoom(r);
    },
    onError: (e) => setErr(errText(e)),
  });
  const join = useMutation({
    mutationFn: () => joinFn({ data: { code: typed, team } }),
    onSuccess: (r) => {
      setErr(null);
      setRoom(r);
    },
    onError: (e) => setErr(errText(e)),
  });
  const leave = () => {
    const id = room?.id;
    setRoom(null);
    if (id) void leaveFn({ data: { id } }).catch(() => undefined);
    void qc.invalidateQueries({ queryKey: ["hoop-lobby"] });
  };
  const report = (score: [number, number], left: boolean) => {
    if (!room) return;
    const id = room.id;
    void reportFn({ data: { id, score, left } }).then(
      (r) => {
        setRoom((cur) => (cur && cur.id === id ? r : cur));
        void qc.invalidateQueries({ queryKey: ["hoop-lobby"] });
      },
      (e) => setErr(errText(e)),
    );
  };

  const teams = useMemo(() => (pack ? pack.teams.map((t, i) => ({ i, name: `${t.city} ${t.n}` })).sort((a, b) => a.name.localeCompare(b.name)) : []), [pack]);
  const nameOf = (t: number | null) => (pack && t != null && pack.teams[t] ? `${pack.teams[t]!.city} ${pack.teams[t]!.n}` : "…");

  if (!ready) return null;
  if (!user) return <p className="py-10 text-center text-sm text-muted-foreground">Sign in to play online.</p>;

  if (room && room.status === "active" && pack && transport.current) {
    return <NbaOnlineMatch key={room.id} room={room} pack={pack} transport={transport.current.t} onDone={report} onClose={() => setRoom((r) => (r && r.status === "active" ? { ...r, status: "done" } : r))} />;
  }

  const box = "rounded-2xl border border-border bg-surface p-4";
  if (room && room.status === "lobby") {
    const link = typeof window !== "undefined" ? `${window.location.origin}/rebuild/online?sport=nba&code=${room.code}` : "";
    return (
      <div className={box}>
        <div className="text-sm font-semibold">{room.open ? "Looking for an opponent…" : "Waiting for your friend"}</div>
        <p className="mt-1 text-xs text-muted-foreground">
          {nameOf(room.teams[0])} · {room.quarter}-minute quarters{room.ranked ? " · ranked" : ""}
        </p>
        {!room.open && (
          <>
            <div className="mt-4 text-center font-display text-5xl tracking-widest">{room.code}</div>
            <p className="mt-1 text-center text-xs text-muted-foreground">They open Basketball online and type this code.</p>
            <button type="button" onClick={() => void navigator.clipboard?.writeText(link)} className="mt-3 h-11 w-full rounded-xl border border-border text-sm font-semibold">
              Copy invite link
            </button>
          </>
        )}
        <button type="button" onClick={leave} className="mt-2 h-11 w-full rounded-xl border border-border text-sm font-semibold">
          Cancel
        </button>
      </div>
    );
  }
  if (room && (room.status === "done" || room.status === "expired")) {
    const s = room.score;
    return (
      <div className={box}>
        <div className="text-sm font-semibold">{s ? "Final" : "Game over"}</div>
        {s ? (
          <div className="mt-2 font-display text-4xl">
            {s[0]} – {s[1]}
          </div>
        ) : (
          <p className="mt-1 text-xs text-muted-foreground">No result was recorded for this game.</p>
        )}
        <p className="mt-1 text-xs text-muted-foreground">
          {room.names[0]} ({nameOf(room.teams[0])}) vs {room.names[1] ?? "…"} ({nameOf(room.teams[1])}){room.rated ? " · ladder updated" : ""}
        </p>
        <button
          type="button"
          onClick={() => {
            setRoom(null);
            void qc.invalidateQueries({ queryKey: ["hoop-lobby"] });
          }}
          className="mt-3 h-11 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground"
        >
          Back to the lobby
        </button>
      </div>
    );
  }

  const l = lobby.data;
  const busy = create.isPending || join.isPending;
  return (
    <div className="grid gap-3">
      {l && !l.ready && <div className={`${box} text-sm`}>Online basketball isn't set up yet. Publish in Lovable so the new database tables are added, then come back.</div>}
      {err && <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm">{err}</div>}
      <div className={box}>
        <label className="text-xs font-semibold text-muted-foreground" htmlFor="hoop-team">
          Your team
        </label>
        <select id="hoop-team" value={team} onChange={(e) => setTeam(Number(e.target.value))} className="mt-1 h-11 w-full rounded-xl border border-border bg-background px-3 text-base">
          {teams.map((t) => (
            <option key={t.i} value={t.i}>
              {t.name}
            </option>
          ))}
        </select>
        {l && (
          <p className="mt-2 text-xs text-muted-foreground">
            Ladder {l.me.rating} · {l.me.wins}–{l.me.losses}
          </p>
        )}
      </div>
      {l?.admin && (
        <div className={box}>
          <button type="button" disabled={busy || !pack || !l.ready} onClick={() => create.mutate(true)} className="h-12 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-50">
            Play now
          </button>
          <p className="mt-1 text-center text-xs text-muted-foreground">Ranked. Four 4-minute quarters against the next person waiting.</p>
          <div className="mt-4 flex items-center gap-2">
            <button type="button" disabled={busy || !pack || !l.ready} onClick={() => create.mutate(false)} className="h-11 flex-1 rounded-xl border border-border text-sm font-semibold disabled:opacity-50">
              Invite a friend
            </button>
            <select aria-label="Quarter length" value={quarter} onChange={(e) => setQuarter(Number(e.target.value))} className="h-11 rounded-xl border border-border bg-background px-2 text-base">
              {[3, 4, 5].map((q) => (
                <option key={q} value={q}>
                  {q}-min quarters
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
      <div className={box}>
        <label className="text-xs font-semibold text-muted-foreground" htmlFor="hoop-code">
          Have a code?
        </label>
        <div className="mt-1 flex gap-2">
          <input id="hoop-code" value={typed} onChange={(e) => setTyped(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8))} placeholder="CODE" autoCapitalize="characters" className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-background px-3 text-base tracking-widest" />
          <button type="button" disabled={busy || typed.length < 4 || !pack} onClick={() => join.mutate()} className="h-11 rounded-xl bg-foreground px-4 text-sm font-semibold text-background disabled:opacity-50">
            Join
          </button>
        </div>
        {l && !l.admin && <p className="mt-2 text-xs text-muted-foreground">Online play is being tested. You can join a friend's game with their code.</p>}
      </div>
      {l && l.top.length > 0 && (
        <div className={box}>
          <div className="text-xs font-semibold text-muted-foreground">Ladder</div>
          {l.top.map((r, i) => (
            <div key={`${r.name}-${i}`} className={`mt-1 flex justify-between text-sm ${r.you ? "font-bold" : ""}`}>
              <span className="truncate">
                {i + 1}. {r.name}
              </span>
              <span className="tabular-nums text-muted-foreground">
                {r.rating} · {r.wins}–{r.losses}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Who is watching which game right now.
 *
 * One shared Realtime presence channel for the whole app: every open tab joins
 * it, and a tab that is sitting on a game detail screen publishes that game id.
 * Boards can therefore read counts for every game from a single subscription.
 */
import { useEffect, useMemo, useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./auth";

export type GameViewer = {
  id: string;
  userId: string | null;
  name: string;
  gameId: string;
  sport: string;
};

type Channel = ReturnType<typeof supabase.channel>;

const CHANNEL = "live-game-viewers";

let channel: Channel | null = null;
let viewers: GameViewer[] = [];
let me: Omit<GameViewer, "gameId" | "sport"> | null = null;
let watching: { gameId: string; sport: string } | null = null;
const listeners = new Set<(v: GameViewer[]) => void>();
const clientId = Math.random().toString(36).slice(2);

function emit() {
  listeners.forEach((l) => l(viewers));
}

function payload() {
  return {
    id: clientId,
    userId: me?.userId ?? null,
    name: me?.name ?? "Fan",
    gameId: watching?.gameId ?? "",
    sport: watching?.sport ?? "",
  } satisfies GameViewer;
}

function ensureChannel() {
  if (channel) return channel;
  const c = supabase.channel(CHANNEL, { config: { presence: { key: clientId } } });
  channel = c;

  const sync = () => {
    const state = c.presenceState<GameViewer>();
    const list: GameViewer[] = [];
    for (const entries of Object.values(state)) {
      const first = entries[0] as unknown as GameViewer | undefined;
      if (first?.gameId) list.push(first);
    }
    viewers = list;
    emit();
  };

  c.on("presence", { event: "sync" }, sync)
    .on("presence", { event: "join" }, sync)
    .on("presence", { event: "leave" }, sync)
    .subscribe((status) => {
      if (status === "SUBSCRIBED") void c.track(payload());
    });

  return c;
}

function teardown() {
  if (!channel) return;
  const c = channel;
  channel = null;
  viewers = [];
  void supabase.removeChannel(c);
}

/** Live viewer list for every game, keyed by game id. */
export function useGameViewers() {
  const [list, setList] = useState<GameViewer[]>(viewers);

  useEffect(() => {
    ensureChannel();
    setList(viewers);
    listeners.add(setList);
    return () => {
      listeners.delete(setList);
      if (listeners.size === 0 && !watching) teardown();
    };
  }, []);

  return useMemo(() => {
    const byGame = new Map<string, GameViewer[]>();
    for (const v of list) {
      const arr = byGame.get(v.gameId);
      if (arr) arr.push(v);
      else byGame.set(v.gameId, [v]);
    }
    return {
      viewersFor: (gameId: string) => byGame.get(gameId) ?? [],
      countFor: (gameId: string) => byGame.get(gameId)?.length ?? 0,
    };
  }, [list]);
}

/** Announce that this tab is currently watching a game. */
export function useWatchGame(gameId: string | null | undefined, sport: string) {
  const { user, profile } = useAuth();
  const name = profile?.display_name || profile?.username || (user ? "Member" : "Fan");

  useEffect(() => {
    me = { id: clientId, userId: user?.id ?? null, name };
    if (!gameId) return undefined;
    watching = { gameId, sport };
    const c = ensureChannel();
    void c.track(payload());

    return () => {
      watching = null;
      if (channel) void channel.track(payload());
      if (listeners.size === 0) teardown();
    };
  }, [gameId, sport, name, user?.id]);
}

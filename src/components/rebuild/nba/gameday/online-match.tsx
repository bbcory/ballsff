/**
 * Rebuild NBA · Gameday online — one match between two phones. The host (seat 0, home team) runs the game and
 * sends the floor; the guest (seat 1, away team) draws a copy and sends its thumbs (lib/rebuild/nba/play/net.ts).
 * This file is only the wiring: messages, who is still there, and the final score. The screen itself is the same
 * one the practice court uses.
 *
 * Messages on the channel: "s" a snap (host → guest), "i" a batch of thumbs (guest → host), "hello" (either way:
 * I'm here, send me the floor), "p" a heartbeat, "f" the finished box score (host → guest).
 *
 * Kept under ten messages a second per phone: snaps every 7 steps (about 8.6 a second), thumbs batched every
 * 130 ms. Limits: if the HOST's phone reloads mid-game the game is lost (it lives in that phone's memory).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { GuestLink, HostLink, type NetInput, type Snap } from "@/lib/rebuild/nba/play/net";
import { HoopSim, toPlayer, type PPlayer } from "@/lib/rebuild/nba/play/sim";
import type { HoopMatchView } from "@/lib/rebuild/nba/play/online.functions";
import type { NbaPack } from "@/lib/rebuild/nba/pack";
import type { CourtKit } from "./court3d";
import { NbaPractice, type OnlineGame, type Pad } from "./practice";

/** How the two phones reach each other. The app uses a realtime broadcast channel; tests can pass anything. */
export interface HoopTransport {
  send: (type: string, payload: unknown) => void;
  on: (fn: (type: string, payload: unknown) => void) => void;
  close: () => void;
}

const ORDER = ["PG", "SG", "SF", "PF", "C"];
function rosterOf(pack: NbaPack, t: number): PPlayer[] {
  const ps = pack.players.filter((p) => p.t === t && p.r !== "tw" && !p.out).sort((a, b) => b.mpg - a.mpg);
  const five = ps.slice(0, 5).sort((a, b) => ORDER.indexOf(a.p) - ORDER.indexOf(b.p) || a.ht - b.ht);
  return [...five, ...ps.slice(5, 10)].map(toPlayer);
}
const kitOf = (pack: NbaPack, t: number): CourtKit => {
  const team = pack.teams[t]!;
  return { c: team.c, c2: team.c2, ab: team.ab, city: team.city, name: team.n };
};

const STEP = 1 / 60;
/** Quiet this long and the other phone is treated as away (the computer plays for it on the host). */
const AWAY_MS = 4000;
/** Quiet this long and you may take the win. */
const GONE_MS = 30000;

export function NbaOnlineMatch({ room, pack, transport, onDone, onClose }: { room: HoopMatchView; pack: NbaPack; transport: HoopTransport; onDone: (score: [number, number], left: boolean) => void; onClose: () => void }) {
  const host = room.seat === 0;
  const [quiet, setQuiet] = useState(0);
  const done = useRef(false);
  const finalBox = useRef<ReturnType<HoopSim["final"]> | null>(null);

  const game = useMemo(() => {
    const teams: [PPlayer[], PPlayer[]] = [rosterOf(pack, room.teams[0]), rosterOf(pack, room.teams[1] ?? 0)];
    const sim = new HoopSim({ seed: room.seed, off: [], teams, mode: "game", quarter: room.quarter, human: [true, true] });
    return { sim, hostLink: host ? new HostLink(sim, 1, 7) : null, guestLink: host ? null : new GuestLink(sim, 1) };
  }, [pack, room.seed, room.teams, room.quarter, host]);

  const heard = useRef(Date.now());
  const quietRef = useRef(0);

  useEffect(() => {
    const { sim, hostLink, guestLink } = game;
    transport.on((type, payload) => {
      heard.current = Date.now();
      if (hostLink) {
        if (type === "i" && Array.isArray(payload)) for (const m of payload.slice(0, 40)) if (Array.isArray(m) && m.length === 3) hostLink.take(m as NetInput);
        if (type === "hello") transport.send("s", hostLink.snap());
      } else if (guestLink) {
        if (type === "s" && payload && typeof payload === "object") guestLink.apply(payload as Snap);
        if (type === "f" && payload && typeof payload === "object") finalBox.current = payload as ReturnType<HoopSim["final"]>;
        if (type === "hello") transport.send("hello", 0);
      }
    });
    transport.send("hello", 0);
    const beat = window.setInterval(() => {
      transport.send("p", 0);
      const gap = Date.now() - heard.current;
      quietRef.current = gap;
      setQuiet(gap > AWAY_MS ? gap : 0);
      // The computer keeps the away team's seat warm while its phone is gone, and gives it back when it returns.
      if (hostLink) sim.seat(1, gap <= AWAY_MS);
    }, 1500);
    const back = () => document.visibilityState === "visible" && transport.send("hello", 0);
    document.addEventListener("visibilitychange", back);
    return () => {
      window.clearInterval(beat);
      document.removeEventListener("visibilitychange", back);
    };
  }, [game, transport]);

  const online = useMemo<OnlineGame>(() => {
    const { sim, hostLink, guestLink } = game;
    let acc = 0;
    let sendAt = 0;
    const finish = () => {
      if (done.current) return;
      done.current = true;
      onDone([sim.score[0], sim.score[1]], false);
    };
    const pad: Pad | null = guestLink
      ? {
          stick: (dx, dy) => guestLink.stick(dx, dy),
          shootDown: () => guestLink.shootDown(),
          shootUp: () => guestLink.shootUp(),
          pass: (to = -1) => guestLink.pass(to),
          dribble: () => guestLink.dribble(),
          callPlay: (p) => guestLink.callPlay(p),
          contest: () => guestLink.contest(),
          steal: () => guestLink.steal(),
          swap: () => guestLink.swap(),
          callCover: (c) => guestLink.callCover(c),
        }
      : null;
    return {
      sim,
      team: host ? 0 : 1,
      pad,
      kits: [kitOf(pack, room.teams[0]), kitOf(pack, room.teams[1] ?? 0)],
      final: () => finalBox.current ?? sim.final(),
      frame(dt) {
        if (hostLink) {
          acc += dt;
          let n = 0;
          while (acc >= STEP && n++ < 6) {
            sim.step();
            acc -= STEP;
            if (hostLink.due()) {
              if (sim.phase === "final") transport.send("f", sim.final());
              transport.send("s", hostLink.snap());
            }
          }
          if (acc > STEP) acc = 0;
        } else if (guestLink) {
          guestLink.ease(dt);
          const now = performance.now();
          if (guestLink.out.length && now - sendAt >= 130) {
            sendAt = now;
            transport.send("i", guestLink.flush());
          }
        }
        if (sim.phase === "final") finish();
      },
    };
  }, [game, host, pack, room.teams, transport, onDone]);

  const other = room.names[host ? 1 : 0] ?? "Player";
  const gone = quiet >= GONE_MS;
  const note = quiet ? (gone ? `${other} left` : `Waiting for ${other}…`) : `vs ${other}`;
  const shown = useMemo<OnlineGame>(() => ({ ...online, note }), [online, note]);

  return (
    <>
      <NbaPractice onClose={onClose} online={shown} />
      {gone && !done.current && (
        <div className="fixed inset-x-0 bottom-24 z-[1100] flex justify-center px-4">
          <button
            type="button"
            onClick={() => {
              if (done.current) return;
              done.current = true;
              const s = game.sim.score;
              onDone([s[0], s[1]], true);
            }}
            className="h-12 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground"
          >
            {other} left. Take the win
          </button>
        </div>
      )}
    </>
  );
}

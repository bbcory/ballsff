/**
 * Rebuild NBA — a friends league on screen. The save lives on the server; this keeps a copy on
 * the phone, shows your moves right away, sends each one as a small named request, and takes the
 * server's word for what really happened. Changes other people make arrive by checking back while
 * the screen is open.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import "@/lib/rebuild/nba/wire";
import type { FriendsLoad, FriendsView, ActReply } from "@/lib/rebuild-friends.server";
import { friendsAct, friendsAdvance, friendsAnswer, friendsLoad, friendsOffer, friendsPeek, friendsReady } from "@/lib/rebuild-friends.functions";
import { readDesk, unpackText, type Advance, type Op } from "@/lib/rebuild/nba/friends";
import type { NbaSave } from "@/lib/rebuild/nba/save";
import { sit } from "@/lib/rebuild/nba/seats";
import type { Deal } from "@/lib/rebuild/nba/trade";
import type { NbaUpdate, NbaWork } from "./use-nba-save";

export interface Friends {
  view: FriendsView;
  busy: string | null;
  advance: (kind: Advance, label: string) => Promise<boolean>;
  ready: (on: boolean) => void;
  offer: (deal: Deal) => Promise<boolean>;
  answer: (id: string, take: boolean) => Promise<boolean>;
  refresh: () => Promise<void>;
}
const Ctx = createContext<Friends | null>(null);
export const FriendsProvider = Ctx.Provider;
/** The friends league on screen, or null in a normal save. */
export const useFriends = () => useContext(Ctx);

const POLL = 20_000;
const words = (e: unknown) => (e instanceof Error && e.message ? e.message : "Couldn't reach the league. Check your connection.");

export function useNbaFriends(code: string) {
  const [view, setView] = useState<FriendsView | null>(null);
  const [save, setSave] = useState<NbaSave | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const ref = useRef<NbaSave | null>(null);
  const rev = useRef(0);
  const queue = useRef<Op[]>([]);
  const sending = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const live = useRef(true);
  const peek = useServerFn(friendsPeek);
  const load = useServerFn(friendsLoad);
  const act = useServerFn(friendsAct);
  const adv = useServerFn(friendsAdvance);
  const setReady = useServerFn(friendsReady);
  const sendOffer = useServerFn(friendsOffer);
  const sendAnswer = useServerFn(friendsAnswer);

  const take = useCallback(async (l: FriendsLoad) => {
    const s = await unpackText<NbaSave>(l.save);
    if (l.view.team !== null) sit(s, l.view.team, l.seat);
    // Lines written to another GM aren't for this one.
    s.news = s.news.filter((n) => n.me === undefined || n.me === s.team);
    if (!live.current) return;
    ref.current = s;
    rev.current = l.view.rev;
    setView(l.view);
    setSave(s);
    setVersion((v) => v + 1);
  }, []);

  const reload = useCallback(async () => {
    const v = await peek({ data: { code } });
    if (!live.current) return;
    setView(v);
    setError(null);
    if (v.team === null) {
      setSave(null);
      return;
    }
    if (v.rev !== rev.current && !queue.current.length && !sending.current) await take(JSON.parse(await load({ data: { code } })) as FriendsLoad);
  }, [code, load, peek, take]);

  useEffect(() => {
    live.current = true;
    ref.current = null;
    rev.current = 0;
    queue.current = [];
    setSave(undefined);
    setView(null);
    reload().catch((e) => {
      if (!live.current) return;
      setError(words(e));
      setSave(null);
    });
    const tick = setInterval(() => {
      if (document.visibilityState === "visible") reload().catch(() => {});
    }, POLL);
    const back = () => document.visibilityState === "visible" && void reload().catch(() => {});
    document.addEventListener("visibilitychange", back);
    return () => {
      live.current = false;
      clearInterval(tick);
      clearTimeout(timer.current);
      document.removeEventListener("visibilitychange", back);
    };
  }, [reload]);

  /** Send what's waiting, in order. */
  const flush = useCallback(async (): Promise<void> => {
    if (sending.current || !queue.current.length) return;
    sending.current = true;
    const ops = queue.current.splice(0, 20);
    try {
      const r = JSON.parse(await act({ data: { code, rev: rev.current, ops: JSON.stringify(ops) } })) as ActReply;
      if (!r.ok) toast.error(r.why ?? "That didn't go through.");
      // A fresh copy only lands when nothing newer is waiting to go out; if something is, the next reply brings one.
      if (r.load && !queue.current.length) await take(r.load);
      else if (!r.load) rev.current = r.rev;
      else rev.current = 0;
    } catch (e) {
      toast.error(words(e));
      queue.current = [];
      rev.current = -1;
      sending.current = false;
      await reload().catch(() => {});
      return;
    }
    sending.current = false;
    if (queue.current.length) await flush();
  }, [act, code, reload, take]);

  const update: NbaUpdate = useCallback(
    (fn, op) => {
      const s = ref.current;
      if (!s) return;
      if (!op) {
        toast("That isn't part of friends leagues.");
        return;
      }
      const went = fn(s);
      setVersion((v) => v + 1);
      if (went === false) return;
      if (op === "desk") {
        // Taps on the rotation come in bursts: only the latest state matters.
        const last = queue.current[queue.current.length - 1];
        if (last?.[0] === "desk") queue.current.pop();
        queue.current.push(["desk", readDesk(s)]);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => void flush(), 700);
      } else {
        queue.current.push(op);
        void flush();
      }
    },
    [flush],
  );
  // Nothing in a friends league is simmed on the phone.
  const work: NbaWork = useCallback(() => void toast("The commissioner moves the calendar in a friends league."), []);

  const friends = useMemo<Friends | null>(() => {
    if (!view) return null;
    const during = async (label: string, fn: () => Promise<void>) => {
      setBusy(label);
      try {
        clearTimeout(timer.current);
        await flush();
        await fn();
        return true;
      } catch (e) {
        toast.error(words(e));
        return false;
      } finally {
        if (live.current) setBusy(null);
      }
    };
    return {
      view,
      busy,
      advance: (kind, label) => during(label, async () => take(JSON.parse(await adv({ data: { code, kind } })) as FriendsLoad)),
      ready: (on) => void during("Saving…", async () => setView(await setReady({ data: { code, ready: on } }))),
      offer: (deal) => during("Sending the offer…", async () => setView(await sendOffer({ data: { code, deal } }))),
      answer: (id, yes) => during(yes ? "Making the trade…" : "Saving…", async () => take(JSON.parse(await sendAnswer({ data: { code, id, take: yes } })) as FriendsLoad)),
      refresh: () => reload().catch((e) => void toast.error(words(e))),
    };
  }, [adv, busy, code, flush, reload, sendAnswer, sendOffer, setReady, take, view]);

  return { save, version, update, work, busy, view, friends, error, reload };
}

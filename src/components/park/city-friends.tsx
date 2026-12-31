/**
 * The City with friends, the room: make a code, type a friend's, or invite from your friends list, and the town draws up to four of
 * you. Waves and short lines (no typing), Hide (only your screen) and Remove (whoever made the room).
 * Site admin only, behind its own switch (lib/park/net/city-friends.ts). Test channels only; nothing is stored.
 */
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { takeCityInvite } from "@/lib/city/friends-invite";
import { bothTeams, CITY_LIMIT, CITY_OVER, CITY_THEIRS_OVER, cleanGate, GATE, gateChannel, gateHear, gateNow, GATES, noGate, picksOne, SAY_EVERY, SAYS, seatOf, saidOver, testWire, usedOn, walkingFrom, type Gate, type GateName, type Walking } from "@/lib/park/net/city-friends";
import { CITY_ROOM, cleanCode, newCode, ParkRoom, ROOM, shownNames, type RoomState } from "@/lib/park/net/room";
import { supabaseWire } from "@/lib/park/net/supabase-wire";

/** Today's time with a friend on this phone (CITY_LIMIT), kept even where the phone keeps nothing. */
let kept: string | null = null;
const spent = (add = 0): number => {
  const day = new Date().toDateString();
  try {
    kept = localStorage.getItem(CITY_LIMIT.key) ?? kept;
  } catch { /* storage off */ }
  const used = usedOn(kept, day) + add;
  if (add) {
    kept = `${day}|${used}`;
    try {
      localStorage.setItem(CITY_LIMIT.key, kept);
    } catch { /* storage off */ }
  }
  return used;
};

/** (Fetched only when somebody opens it.) */
const CityInvite = lazy(() => import("@/components/park/city-invite").then((m) => ({ default: m.CityInvite })));

const WHY: Partial<Record<RoomState["at"], string>> = {
  looking: "Looking for the room",
  none: "No room has that code.",
  full: "That room is full.",
  started: "That code is in a game.",
  gone: "Your friend's room has closed.",
  offline: "Can't reach the service. Still trying.",
};

/**
 * `hidden`: the town has its own screen up, or the two are in a Park game: nothing shows, the room stays.
 * `goIn`: into Park's friends room together; `make` is whoever tapped Go in.
 */
export function CityFriends({ name, walk, hidden, goIn }: { name: string; walk: (w: Walking | undefined) => void; hidden: boolean; goIn: (park: { code: string; make: boolean; gate: GateName; versus?: boolean }) => void }) {
  const gate = useRef<Gate>(noGate());
  const atGate = useCallback((g: GateName | "") => void (gate.current = { ...gate.current, mine: g, ...(g ? {} : { asked: null }) }), []);
  /** The room whose gate this phone listens on, what it is saying of its own Go in, and when it last spoke. */
  const heard = useRef("");
  const going = useRef<{ park: string; gate: GateName; until: number; to?: number } | null>(null);
  const spoke = useRef(0);
  const [atCage, setAtCage] = useState<ReturnType<typeof gateNow>>(null);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [st, setSt] = useState<RoomState | null>(null);
  const wire = useRef<ReturnType<typeof testWire> | null>(null);
  const room = useRef<ParkRoom | null>(null);
  const me = useRef(Math.random().toString(36).slice(2, 10));
  const said = useRef("");
  const hid = useRef(new Set<string>());
  const [unseen, setUnseen] = useState<ReadonlySet<string>>(hid.current);
  const saying = useRef<{ n: number; k: number } | undefined>(undefined);
  const [lines, setLines] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [over, setOver] = useState(() => spent() >= CITY_LIMIT.ms);
  const [theirsOver, setTheirsOver] = useState(false);
  const counted = useRef(0);

  /** What the town is told, only when it changes. */
  const tell = useCallback(
    (s: RoomState | null) => {
      const walking = wire.current ? walkingFrom(s, me.current, wire.current, hid.current) : undefined;
      const is: Walking | undefined = walking && { ...walking, atGate, ...(saying.current ? { say: saying.current } : {}) };
      const mark = is ? `${is.code} ${is.w} ${is.here.join()} ${is.hidden.join()} ${is.say?.k ?? 0}` : "";
      if (mark === said.current) return;
      said.current = mark;
      walk(is);
    },
    [walk, atGate],
  );
  /** The gate, a few times a second while in a room. */
  const atTheGate = (s: RoomState) => {
    const w = wire.current;
    if (!w || s.at !== "in") return;
    const now = performance.now(), mine = s.leader ? 1 : 2, channel = gateChannel(s.code);
    if (heard.current !== s.code) {
      heard.current = s.code;
      w.join(channel, (m) => {
        if (saidOver(m)) return setTheirsOver(true);
        const said = cleanGate(m);
        if (said) gate.current = gateHear(gate.current, said, mine, performance.now());
      });
    }
    if (now - spoke.current >= GATE.again) {
      spoke.current = now;
      w.send(channel, { y: "at", w: mine, gate: gate.current.mine });
      if (going.current && now < going.current.until) w.send(channel, { y: "go", w: mine, gate: going.current.gate, park: going.current.park, ...(going.current.to === undefined ? {} : { to: going.current.to }) });
    }
    setAtCage(gateNow(gate.current, now));
  };
  const hush = () => {
    if (heard.current) wire.current?.leave(gateChannel(heard.current));
    heard.current = "";
    going.current = null;
    gate.current = noGate();
    setAtCage(null);
  };
  const together = (at: GateName, to?: number) => {
    const park = newCode();
    going.current = { park, gate: at, until: performance.now() + GATE.window, ...(to === undefined ? {} : { to }) };
    // (In the game one stands at no gate; the town says so again on the way out.)
    atGate("");
    // (Said at once, not at the next beat: the town is about to be put away.)
    spoke.current = 0;
    if (room.current) atTheGate(room.current.state());
    goIn({ code: park, make: true, gate: at, ...(bothTeams(at, atCage?.friends.length ?? 0) ? { versus: true } : {}) });
  };
  const join = (park: string, at: GateName) => {
    gate.current = { ...gate.current, mine: "", asked: null, done: park };
    setAtCage(null);
    goIn({ code: park, make: false, gate: at });
  };
  /** A wave (0) or a line: the town says it and draws it. */
  const speak = (n: number) => {
    if (quiet) return;
    saying.current = { n, k: (saying.current?.k ?? 0) + 1 };
    setLines(false);
    setQuiet(true);
    window.setTimeout(() => setQuiet(false), SAY_EVERY);
    if (room.current) tell(room.current.state());
  };
  const hide = (id: string) => {
    if (hid.current.has(id)) hid.current.delete(id);
    else hid.current.add(id);
    setUnseen(new Set(hid.current));
    if (room.current) tell(room.current.state());
  };
  const enter = (code: string, make: boolean) => {
    if (spent() >= CITY_LIMIT.ms) return setOver(true);
    counted.current = performance.now();
    setTheirsOver(false);
    hush();
    room.current?.close();
    wire.current ??= testWire(supabaseWire());
    room.current = new ParkRoom({ wire: wire.current, code, me: { id: me.current, name: name.trim() || "Player" }, make, foe: CITY_ROOM, most: CITY_LIMIT.phones });
    setSt(room.current.state());
  };
  const leave = () => {
    setTheirsOver(false);
    hush();
    room.current?.close();
    room.current = null;
    setSt(null);
    setLines(false);
    setInviting(false);
    tell(null);
  };
  const inRoom = st !== null;
  useEffect(() => {
    if (!inRoom) return;
    const id = window.setInterval(() => {
      const r = room.current;
      if (!r) return;
      // (A phone that was asleep said nothing: that gap isn't counted.)
      const now = performance.now(), add = now - counted.current;
      if (add >= 1000) {
        counted.current = now;
        if (spent(add < ROOM.slept ? add : 0) >= CITY_LIMIT.ms) {
          setOver(true);
          setOpen(false);
          // (The friend is told why, before this phone goes.)
          const was = r.state();
          if (heard.current) wire.current?.send(gateChannel(heard.current), { y: "over", w: was.leader ? 1 : 2 });
          return leave();
        }
      }
      r.tick(now);
      const s = r.state();
      // (The code was somebody's already: another, without a word.)
      if (s.at === "taken") return enter(newCode(), true);
      setSt(s);
      tell(s);
      atTheGate(s);
    }, 250);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inRoom, tell]);
  // (Came by an invitation: straight into that room.)
  useEffect(() => {
    const code = takeCityInvite();
    if (code) enter(code, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // (Leaving the town leaves the room and hangs up.)
  useEffect(
    () => () => {
      room.current?.close();
      wire.current?.close();
      walk(undefined);
    },
    [walk],
  );

  if (hidden) return null;
  const names = st ? shownNames(st.members) : [];
  const others = st?.at === "in" ? st.members.flatMap((m, k) => (m.id === me.current ? [] : [{ ...m, shown: names[k]! }])) : [];
  const there = others.filter((m) => atCage?.friends.includes(seatOf(m.id)));
  const atGateToo = there.map((m) => m.shown);
  const asker = others.find((m) => seatOf(m.id) === atCage?.from)?.shown;
  const friend = atGateToo.join(" and ") || (others[0]?.shown ?? "your friend");
  return (
    <>
    {st?.at === "in" && atCage && (
      <div className="absolute bottom-[calc(env(safe-area-inset-bottom)+12px)] left-1/2 w-64 -translate-x-1/2 space-y-2 rounded-lg border border-border bg-background p-3 text-center text-sm">
        <p className="font-bold">At {GATES[atCage.at]}</p>
        <p>{atGateToo.length ? `You and ${friend}` : "You. Nobody else is at the gate yet."}</p>
        {atCage.join ? (
          <Button type="button" className="w-full" onClick={() => join(atCage.join!, atCage.at)}>
            Join {asker ?? friend}
          </Button>
        ) : picksOne(atCage.at, there.length) ? (
          there.map((m) => (
            <Button key={m.id} type="button" className="w-full" onClick={() => together(atCage.at, seatOf(m.id))}>
              Go in with {m.shown}
            </Button>
          ))
        ) : (
          <Button type="button" className="w-full" disabled={!atGateToo.length} onClick={() => together(atCage.at)}>
            Go in together
          </Button>
        )}
      </div>
    )}
    <div className="absolute right-[calc(env(safe-area-inset-right)+12px)] top-[calc(var(--safe-top,0px)+12px)] flex flex-col items-end gap-2">
      <Button type="button" variant="outline" className="h-11 rounded-full bg-background/80" aria-expanded={open && !over} disabled={over} onClick={() => setOpen((o) => !o)}>
        {st?.at === "in" ? `With a friend · ${st.code}` : "Friend"}
      </Button>
      {over && (
        <p role="status" className="w-60 rounded-lg border border-border bg-background p-2 text-sm">
          {CITY_OVER}
        </p>
      )}
      {theirsOver && !over && others.length === 0 && (
        <p role="status" className="w-60 rounded-lg border border-border bg-background p-2 text-sm">
          {CITY_THEIRS_OVER}
        </p>
      )}
      {others.length > 0 && !open && (
        <Button type="button" variant="outline" className="h-11 rounded-full bg-background/80" aria-expanded={lines} onClick={() => setLines((o) => !o)}>
          Say
        </Button>
      )}
      {lines && !open && others.length > 0 && (
        <div className="grid w-60 grid-cols-2 gap-1 rounded-lg border border-border bg-background p-2">
          {SAYS.map((line, n) => (
            <Button key={n} type="button" variant="outline" disabled={quiet} onClick={() => speak(n)}>
              {line || "Wave"}
            </Button>
          ))}
        </div>
      )}
      {open && !over && (
        <div className="max-h-[70dvh] w-64 space-y-3 overflow-y-auto rounded-lg border border-border bg-background p-3 text-sm">
          {st?.at === "in" ? (
            <>
              <p className="font-bold">Code: {st.code}</p>
              <ul className="space-y-1">
                {st.members.map((m, k) => (
                  <li key={m.id} className="flex items-center gap-1">
                    <span className="min-w-0 flex-1 truncate">
                      {names[k]}
                      {m.away ? " (away)" : ""}
                    </span>
                    {m.id !== me.current && (
                      <Button type="button" size="sm" variant="ghost" aria-pressed={unseen.has(m.id)} aria-label={`${unseen.has(m.id) ? "Show" : "Hide"} ${names[k]}`} onClick={() => hide(m.id)}>
                        {unseen.has(m.id) ? "Show" : "Hide"}
                      </Button>
                    )}
                    {st.leader && m.id !== me.current && (
                      <Button type="button" size="sm" variant="ghost" aria-label={`Remove ${names[k]}`} onClick={() => (room.current?.remove(m.id), room.current && setSt(room.current.state()), room.current && tell(room.current.state()))}>
                        Remove
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
              {st.members.length < 2 && <p className="text-muted-foreground">Invite a friend, or give them the code.</p>}
              {st.members.length < CITY_LIMIT.phones && (
                <>
                  <Button type="button" variant="outline" className="w-full" aria-expanded={inviting} onClick={() => setInviting((o) => !o)}>
                    Invite
                  </Button>
                  {inviting && (
                    <Suspense fallback={<p role="status">Getting your friends</p>}>
                      <CityInvite code={st.code} room={CITY_LIMIT.phones - st.members.length} />
                    </Suspense>
                  )}
                </>
              )}
              <Button type="button" variant="outline" className="w-full" onClick={leave}>
                Leave
              </Button>
            </>
          ) : (
            <>
              {st && <p role="status">{st.removed ? "You were removed from that street." : WHY[st.at]}</p>}
              <Button type="button" className="w-full" onClick={() => enter(newCode(), true)}>
                Make a code
              </Button>
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (typed.length === ROOM.codeLength) enter(typed, false);
                }}
              >
                <Input value={typed} onChange={(e) => setTyped(cleanCode(e.target.value))} placeholder="Code" aria-label="Friend's code" autoCapitalize="characters" />
                <Button type="submit" variant="outline" disabled={typed.length !== ROOM.codeLength}>
                  Join
                </Button>
              </form>
            </>
          )}
        </div>
      )}
    </div>
    </>
  );
}

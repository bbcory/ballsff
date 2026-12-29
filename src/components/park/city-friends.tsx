/**
 * The City with a friend, the room (step 1): make a code or type your friend's, as in Park's rooms, and the town draws the two of you.
 * Site admin only, behind its own switch (lib/park/net/city-friends.ts). Test channels only; nothing is stored.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { testWire, walkingFrom, type Walking } from "@/lib/park/net/city-friends";
import { CITY_ROOM, cleanCode, newCode, ParkRoom, ROOM, shownNames, type RoomState } from "@/lib/park/net/room";
import { supabaseWire } from "@/lib/park/net/supabase-wire";

const WHY: Partial<Record<RoomState["at"], string>> = {
  looking: "Looking for the room",
  none: "No room has that code.",
  full: "That room already has two people.",
  started: "That code is in a game.",
  gone: "Your friend's room has closed.",
  offline: "Can't reach the service. Still trying.",
};

export function CityFriends({ name, walk }: { name: string; walk: (w: Walking | undefined) => void }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [st, setSt] = useState<RoomState | null>(null);
  const wire = useRef<ReturnType<typeof testWire> | null>(null);
  const room = useRef<ParkRoom | null>(null);
  const me = useRef(Math.random().toString(36).slice(2, 10));
  const said = useRef("");

  /** What the town is told, only when it changes. */
  const tell = useCallback(
    (s: RoomState | null) => {
      const is = wire.current ? walkingFrom(s, me.current, wire.current) : undefined;
      const mark = is ? `${is.code} ${is.w} ${is.here.join()}` : "";
      if (mark === said.current) return;
      said.current = mark;
      walk(is);
    },
    [walk],
  );
  const enter = (code: string, make: boolean) => {
    room.current?.close();
    wire.current ??= testWire(supabaseWire());
    room.current = new ParkRoom({ wire: wire.current, code, me: { id: me.current, name: name.trim() || "Player" }, make, foe: CITY_ROOM });
    setSt(room.current.state());
  };
  const leave = () => {
    room.current?.close();
    room.current = null;
    setSt(null);
    tell(null);
  };
  const inRoom = st !== null;
  useEffect(() => {
    if (!inRoom) return;
    const id = window.setInterval(() => {
      const r = room.current;
      if (!r) return;
      r.tick(performance.now());
      const s = r.state();
      // (The code was somebody's already: another, without a word.)
      if (s.at === "taken") return enter(newCode(), true);
      setSt(s);
      tell(s);
    }, 250);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inRoom, tell]);
  // (Leaving the town leaves the room and hangs up.)
  useEffect(
    () => () => {
      room.current?.close();
      wire.current?.close();
      walk(undefined);
    },
    [walk],
  );

  return (
    <div className="absolute right-[calc(env(safe-area-inset-right)+12px)] top-[calc(var(--safe-top,0px)+12px)] flex flex-col items-end gap-2">
      <Button type="button" variant="outline" className="h-11 rounded-full bg-background/80" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {st?.at === "in" ? `With a friend · ${st.code}` : "Friend"}
      </Button>
      {open && (
        <div className="w-64 space-y-3 rounded-lg border border-border bg-background p-3 text-sm">
          {st?.at === "in" ? (
            <>
              <p className="font-bold">Code: {st.code}</p>
              <ul>
                {shownNames(st.members).map((n, k) => (
                  <li key={st.members[k]!.id}>
                    {n}
                    {st.members[k]!.away ? " (away)" : ""}
                  </li>
                ))}
              </ul>
              {st.members.length < 2 && <p className="text-muted-foreground">Give your friend the code.</p>}
              <Button type="button" variant="outline" className="w-full" onClick={leave}>
                Leave
              </Button>
            </>
          ) : (
            <>
              {st && <p role="status">{WHY[st.at]}</p>}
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
  );
}

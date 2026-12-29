/**
 * Park · the town, as a screen: Coral Street and the basketball part, walked. (lib/park/town.ts says why it is a page in a frame.)
 * Nothing of the town is fetched before this screen is open; Back takes the frame away, and with it everything the town held.
 */
import { useEffect, useRef, useState } from "react";
import { TOWN_FRAME, TOWN_KEY, townPage, type CityAsk } from "@/lib/park/town";
import { isTestHost } from "@/lib/rebuild/arcade";

/** What the town's page reads from this window while the town is open. */
interface Told {
  code: string;
  /** (Only held: the page calls it from its own copy. Without a use here the built app throws it away, and the town cannot start.) */
  start: () => Promise<unknown>;
  failed(why: string): void;
  /** From a career: which one, what is next, and how to start it. */
  ask?: CityAsk;
  go?: (game?: boolean) => void;
  /** He can walk: the cover comes off (town-page.ts). */
  walking?: () => void;
  /** A new career's first moment is over (arrive.ts). */
  arrived?: () => void;
}

/** The last look at the place a career left, to stand in front while the town is put up again: it never looks like loading. (One small picture, in memory only.) */
let left: { of: string; url: string } | null = null;

export function TownScreen({ onBack, ask, onGo, back = "Back to Park" }: { onBack: () => void; ask?: CityAsk; onGo?: (game?: boolean) => void; back?: string }) {
  /** Where the town's code is; then the frame is shown. (null: still asking. false: it could not be had.) */
  const [told, setTold] = useState<Told | null | false>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const of = ask ? `${ask.sport}:${ask.slot}` : "";
  const [cover] = useState(() => (of && !ask?.arrive && left?.of === of ? left.url : ""));
  const [walks, setWalks] = useState(false);
  /** A new career's first moment: Skip from the first second, and no waiting for a town that is slow to stand. */
  const [arriving, setArriving] = useState(!!ask?.arrive);
  useEffect(() => {
    if (!ask?.arrive || walks) return;
    // (A test page on this PC can wait longer, to look at it: never the app's own address.)
    const most = (isTestHost(location.hostname) && Number(localStorage.getItem("bb-arrive-wait"))) || 6000;
    const timer = setTimeout(onBack, most);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [walks]);
  /** Before the town is taken away: what he was looking at. */
  const keepLook = () => {
    if (!of) return;
    try {
      const c = frame.current?.contentDocument?.getElementById("c") as HTMLCanvasElement | null;
      const url = c?.toDataURL("image/jpeg", 0.72);
      if (url && url.length > 2000) left = { of, url };
    } catch {
      // (No picture: the plain loading words next time.)
    }
  };
  useEffect(() => {
    let gone = false;
    const hold = window as unknown as Record<string, Told | undefined>;
    void import("@/components/park/town/code").then(
      (m) => {
        if (gone) return;
        const t: Told = { code: m.where, start: m.start, failed: () => !gone && setTold(false), ...(ask ? { ask } : {}), ...(onGo ? { go: (game?: boolean) => (keepLook(), onGo(game)) } : {}), walking: () => !gone && setWalks(true), arrived: () => !gone && setArriving(false) };
        hold[TOWN_KEY] = t;
        setTold(t);
      },
      () => !gone && setTold(false),
    );
    return () => {
      gone = true;
      delete hold[TOWN_KEY];
    };
    // (Read once, as the town opens: it is closed before anything here can change.)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /** He is in a room or a game of the town's: its own way out sits where the arrow does, so the arrow stands aside. (The page says so: town.ts `within`.) */
  const [within, setWithin] = useState(false);
  const watch = (page: Document | null | undefined) => {
    if (!page) return;
    const root = page.documentElement;
    new MutationObserver(() => setWithin(root.dataset["within"] === "1")).observe(root, { attributeFilter: ["data-within"] });
  };
  return (
    // (Dark from the tap on, as the town's own loading cover is: in a light app it flashed white, then dark.)
    <div className="dark fixed inset-0 z-[60] bg-background text-foreground">
      {told ? (
        <iframe ref={frame} onLoad={(e) => watch(e.currentTarget.contentDocument)} title="The City" name={TOWN_FRAME} src={townPage(ask)} allow="autoplay; fullscreen" className="absolute inset-0 h-full w-full border-0" />
      ) : (
        <p className="absolute inset-0 grid place-items-center px-6 text-center text-sm font-bold">{told === false ? "The City didn't load. Go back and try again." : "Loading Banner Bay"}</p>
      )}
      {cover && told !== false && (
        <img src={cover} alt="" aria-hidden className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${walks ? "pointer-events-none opacity-0" : "opacity-100"}`} />
      )}
      <button
        type="button"
        hidden={within || arriving}
        onClick={() => (keepLook(), onBack())}
        aria-label={back}
        className="absolute left-[calc(env(safe-area-inset-left)+12px)] top-[calc(var(--safe-top,0px)+12px)] grid h-11 w-11 place-items-center rounded-full border border-border bg-background/80 text-foreground"
      >
        ←
      </button>
      {arriving && (
        <button type="button" onClick={onBack} className="absolute right-[calc(env(safe-area-inset-right)+12px)] top-[calc(var(--safe-top,0px)+12px)] min-h-11 rounded-full border border-border bg-background/80 px-5 text-sm font-bold text-foreground">
          Skip
        </button>
      )}
    </div>
  );
}

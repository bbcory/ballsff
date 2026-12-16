import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft } from "lucide-react";

// The 3D page and its library live outside src (scripts/agent-hq) so the stylesheet build never reads them.
import threeUrl from "../../../scripts/agent-hq/vendor/three-r128.min.js?url";
import { hqFlagFor, hqLinkFor, type HqLink, type HqState } from "@/lib/agent-hq";
import { APP_FONT_FACES, fontFaceCss } from "@/lib/app-fonts";

/** The 3D page with the two things only the app knows filled in: where its library file is, and the app's own fonts. */
function fillPage(html: string): string {
  const fonts = fontFaceCss(undefined, APP_FONT_FACES.filter((f) => f.family === "Barlow" || f.family === "Bebas Neue"));
  return html.replace("__HQ_THREE__", () => threeUrl).replace("/*__HQ_FONTS__*/", () => fonts);
}

/**
 * The Agent HQ's 3D view, full screen. The view itself is a self-contained page (scripts/agent-hq/built/page.html,
 * built by scripts/agent-hq/build.mjs) shown in a frame, so none of its code is in the app's own bundles. This component only
 * hands it the latest state and listens for the four things it may ask for: go back, open one of the
 * Site Admin links it was given, mark one of its own flags handled, or run again a job one of its own flags
 * is about. Each ask is checked against the state it was sent. It never fetches anything and the page never
 * touches the database.
 */
export function AgentHqFrame({ state, stale, note, fixRound = 0, onBack, onOpen, onAck, onRun, onFix }: {
  /** Latest state (null until the first read lands). */
  state: HqState | null;
  /** The last refresh failed: the page keeps its last copy and says so. */
  stale: boolean;
  /** One line about what a tap just did ("Draft clock: ran"), shown in the page's ticker. */
  note?: string | undefined;
  /** Goes up by one each time an assistant batch finishes (or turns out to have nothing left to do), so the page frees its button. */
  fixRound?: number;
  onBack: () => void;
  onOpen: (link: HqLink) => void;
  onAck: (key: string, on: boolean) => void;
  onRun: (job: string) => void;
  /** The GM's Assistant: do these flags (only keys his own list says he can do). */
  onFix: (keys: string[]) => void;
}) {
  // The page's text is its own lazy file: it downloads only when this screen opens.
  const [page, setPage] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let on = true;
    import("../../../scripts/agent-hq/built/page.html?raw").then((m) => { if (on) setPage(fillPage(m.default)); }, () => { if (on) setFailed(true); });
    return () => { on = false; };
  }, []);

  const frame = useRef<HTMLIFrameElement>(null);
  const probe = useRef<HTMLDivElement>(null);
  const [listening, setListening] = useState(false);
  // Latest props for the message handler, which is attached once.
  const live = useRef({ state, onBack, onOpen, onAck, onRun, onFix });
  live.current = { state, onBack, onOpen, onAck, onRun, onFix };

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (!frame.current || e.source !== frame.current.contentWindow || e.origin !== window.location.origin) return;
      const m = e.data as { type?: unknown; to?: unknown; find?: unknown; search?: unknown; key?: unknown; on?: unknown; job?: unknown; keys?: unknown } | null;
      if (!m || typeof m !== "object") return;
      if (m.type === "hq:ready") setListening(true);
      else if (m.type === "hq:back") live.current.onBack();
      else if (m.type === "hq:open") {
        const link = hqLinkFor(live.current.state, m.to, m.find, m.search);
        if (link) live.current.onOpen(link);
      } else if (m.type === "hq:ack") {
        const flag = hqFlagFor(live.current.state, m.key);
        if (flag) live.current.onAck(flag.key, m.on === true);
      } else if (m.type === "hq:run") {
        // Only a job that one of this state's own open flags says may be run again.
        const s = live.current.state;
        const job = typeof m.job === "string" && s?.flags.some((f) => f.run === m.job) ? m.job : null;
        if (job) live.current.onRun(job);
      } else if (m.type === "hq:fix") {
        // Only flags the assistant's own list in this state says he can do; the server checks them all again.
        const s = live.current.state;
        const can = new Set((s?.fixes ?? []).filter((f) => f.kind).map((f) => f.key));
        const keys = Array.isArray(m.keys) ? [...new Set(m.keys.filter((k): k is string => typeof k === "string" && can.has(k)))].slice(0, 40) : [];
        live.current.onFix(keys); // an empty list still answers, so the page's button never stays stuck
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useEffect(() => {
    if (!listening) return;
    // How much room the phone's notch and home bar need, in pixels (the frame can't read the app's own spacing).
    const pad = probe.current ? getComputedStyle(probe.current) : null;
    frame.current?.contentWindow?.postMessage(
      { type: "hq:state", state, stale, note: note ?? "", fixRound, fresh: true, frame: { top: pad ? parseFloat(pad.paddingTop) || 0 : 0, bottom: pad ? parseFloat(pad.paddingBottom) || 0 : 0 } },
      window.location.origin,
    );
  }, [listening, state, stale, note, fixRound]);

  // If the page never answers (blocked, or the phone can't run it), say so instead of leaving a blank screen.
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (listening) return;
    const t = window.setTimeout(() => setSlow(true), 12_000);
    return () => window.clearTimeout(t);
  }, [listening]);

  const [host, setHost] = useState<HTMLElement | null>(null);
  useEffect(() => setHost(document.body), []);
  if (!host) return null;

  // Its own full-screen layer, like the mock draft room: under dialogs and sheets (z-50), over the app's bars.
  return createPortal(
    <div className="fixed inset-0 z-[45] flex flex-col bg-background" role="dialog" aria-label="Agent HQ">
      <div ref={probe} aria-hidden className="pointer-events-none invisible absolute pb-[var(--safe-bottom,0px)] pt-[var(--safe-top,0px)]" />
      {/* The border is switched off inline so this screen adds nothing to the app's shared stylesheet. */}
      {page && <iframe ref={frame} title="Agent HQ" srcDoc={page} className="min-h-0 w-full flex-1" style={{ border: 0 }} />}
      {!listening && (
        <div className="absolute inset-x-0 top-0 flex items-start gap-3 px-3 pt-[calc(var(--safe-top,0px)+0.75rem)]">
          <button type="button" aria-label="Back" onClick={onBack} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-2">
            <ArrowLeft className="h-4 w-4" />
          </button>
          <p className="pt-2.5 text-sm text-muted-foreground">
            {failed || slow ? "The 3D view didn't start on this device. Health has the same information as a list." : "Opening the front office…"}
          </p>
        </div>
      )}
    </div>,
    host,
  );
}

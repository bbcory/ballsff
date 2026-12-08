/**
 * New notifications slide down from the top while you're in the app (realtime on your
 * user_notifications rows): category icon, label, title, body, a thin timer line.
 * Tap opens it (and marks it read), swipe up or wait 6 seconds to dismiss. Several in a
 * row stack as "+2 more". Skipped when you're already on the screen it points to.
 */
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { X } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useActiveLeague } from "@/lib/active-league";
import { haptic } from "@/lib/haptics";
import { notifStyle, splitPath } from "@/lib/notification-style";
import { NotifIcon, TONE_CLASS } from "./notif-icon";

interface Incoming { id: string; category: string; title: string; body: string; path: string | null }

const SHOW_MS = 6000;

export function NotificationBanner() {
  const { user } = useAuth();
  const { activeLeagueId, leagues, switchLeague } = useActiveLeague();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [queue, setQueue] = useState<Incoming[]>([]);
  const [dragY, setDragY] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const drag = useRef<{ y: number; t: number } | null>(null);
  const pathRef = useRef(pathname);
  pathRef.current = pathname;

  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`notif-banner-${user.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "user_notifications", filter: `user_id=eq.${user.id}` }, (msg: { new?: Record<string, unknown> }) => {
        const r = msg.new;
        if (!r || typeof r["id"] !== "string") return;
        const n: Incoming = { id: r["id"] as string, category: String(r["category"] ?? ""), title: String(r["title"] ?? ""), body: String(r["body"] ?? ""), path: (r["path"] as string | null) ?? null };
        // Already looking at it (e.g. a draft alert while in that draft room): skip.
        if (n.path && splitPath(n.path).to === pathRef.current) return;
        setQueue((q) => (q.some((x) => x.id === n.id) ? q : [...q, n].slice(-5)));
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [user]);

  const current = queue[0] ?? null;

  useEffect(() => {
    if (!current) return;
    haptic("light");
    setDragY(0); setLeaving(false);
    const t = setTimeout(() => dismiss(), SHOW_MS);
    return () => clearTimeout(t);
  }, [current?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function dismiss() {
    setLeaving(true);
    setTimeout(() => { setQueue((q) => q.slice(1)); setLeaving(false); setDragY(0); }, 220);
  }
  function open(n: Incoming) {
    void supabase.from("user_notifications").update({ read_at: new Date().toISOString() }).eq("id", n.id).then(() => {
      void qc.invalidateQueries({ queryKey: ["user-activity", user?.id] });
    });
    setQueue((q) => q.slice(1));
    if (n.path) {
      const { to, search, league } = splitPath(n.path);
      if (league && league !== activeLeagueId && leagues.some((l) => l.id === league)) switchLeague(league);
      void navigate({ to, search: search as never });
    }
  }

  const onDown = (e: PointerEvent<HTMLDivElement>) => { drag.current = { y: e.clientY, t: performance.now() }; };
  const onMove = (e: PointerEvent<HTMLDivElement>) => { if (drag.current) setDragY(Math.min(12, e.clientY - drag.current.y)); };
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current; drag.current = null;
    if (!d || !current) return;
    const dy = e.clientY - d.y;
    if (dy < -36) { dismiss(); return; }
    if (Math.abs(dy) < 8 && performance.now() - d.t < 400) { open(current); return; }
    setDragY(0);
  };

  if (!current || typeof document === "undefined") return null;
  const st = notifStyle(current.category, current.title);
  const tone = TONE_CLASS[st.tone];
  const more = queue.length - 1;

  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[150] flex justify-center px-3 pt-[calc(var(--safe-top,0px)+8px)]">
      <div
        role="status"
        aria-live="polite"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={() => { drag.current = null; setDragY(0); }}
        className="pointer-events-auto relative w-full max-w-md cursor-pointer touch-none select-none overflow-hidden rounded-[22px] border border-border/80 bg-surface/95 shadow-[0_18px_50px_-12px_rgba(0,0,0,0.75)] backdrop-blur-xl"
        style={{
          transform: `translateY(${leaving ? -140 : dragY}px)`,
          opacity: leaving ? 0 : 1,
          transition: drag.current ? "none" : "transform 260ms cubic-bezier(.2,.9,.25,1.15), opacity 200ms ease",
          animation: leaving ? undefined : "bbNotifIn 420ms cubic-bezier(.2,.9,.25,1.15) both",
        }}
      >
        {/* tone glow along the top edge */}
        <span aria-hidden className={`absolute inset-x-6 top-0 h-px ${tone.bar} opacity-70`} />
        <div className="flex items-start gap-3 px-3.5 pb-3 pt-3">
          <NotifIcon icon={st.icon} tone={st.tone} size={40} />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em]">
              <span className={tone.text}>{st.label}</span>
              <span className="text-muted-foreground">· now</span>
              {more > 0 && <span className="ml-auto rounded-full bg-surface-2 px-1.5 py-0.5 text-[9px] text-muted-foreground">+{more} more</span>}
            </p>
            <p className="mt-0.5 line-clamp-1 text-[15px] font-semibold leading-snug text-foreground">{current.title}</p>
            {current.body && <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-muted-foreground">{current.body}</p>}
          </div>
          <button
            type="button"
            aria-label="Dismiss"
            onPointerDown={(e) => e.stopPropagation()}
            onPointerUp={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); dismiss(); }}
            className="-mr-1 -mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-muted-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        {/* timer line */}
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-[2px] bg-border/60">
          <span key={current.id} className={`block h-full origin-left ${tone.bar}`} style={{ animation: `bbNotifTimer ${SHOW_MS}ms linear both` }} />
        </span>
        {/* grabber */}
        <span aria-hidden className="absolute bottom-1.5 left-1/2 h-1 w-8 -translate-x-1/2 rounded-full bg-border" />
      </div>
    </div>,
    document.body,
  );
}

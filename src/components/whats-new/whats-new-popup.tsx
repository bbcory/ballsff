import { useOnePopup } from "@/components/use-one-popup";
import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { noteToShow, type UpdateNote } from "@/lib/whats-new";
import { Button } from "@/components/ui/button";
import { UpdateCard } from "./update-card";
import { UpdateCards } from "./update-cards";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { CARDS_KEY, cardsFor, hasPlayed, UPDATE_CARDS } from "@/lib/whats-new-cards";

const LOCAL_KEY = "bb-seen-updates";
/** Never interrupt drafts, live games, sign-in or the admin editor. */
const QUIET = [/^\/draft/, /^\/live\/[^/]+$/, /^\/login/, /^\/admin/, /^\/start/, /^\/unlock/, /^\/whats-new/];

function localSeen(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(LOCAL_KEY) ?? "[]")); } catch { return new Set(); }
}

export function WhatsNewPopup() {
  const { user } = useAuth();
  const path = useRouterState({ select: (r) => r.location.pathname });
  const [note, setNote] = useState<UpdateNote | null>(null);
  const quiet = QUIET.some((r) => r.test(path));

  // New look: this update's own cards, ahead of the written note.
  const [cards, setCards] = useState(false);
  useEffect(() => {
    if (!user) return;
    let alive = true;
    const ask = async () => {
      const at = { arcade: arcadeOn(), cards: UPDATE_CARDS, seen: localStorage.getItem(CARDS_KEY), path, played: true };
      if (cardsFor(at) === "no") return false;
      const what = cardsFor({ ...at, played: await hasPlayed() });
      if (what === "newcomer") localStorage.setItem(CARDS_KEY, UPDATE_CARDS!.id);
      return what === "show";
    };
    void ask().then((show) => alive && setCards(show), () => {});
    return () => { alive = false; };
  }, [user, path]);

  useEffect(() => {
    if (!user || quiet || note) return;
    let alive = true;
    (async () => {
      const { data: notes } = await supabase
        .from("app_updates").select("id,title,bullets,status,published_at")
        .eq("status", "published").order("published_at", { ascending: false }).limit(1);
      const top = notes?.[0];
      if (!alive || !top) return;
      const seen = localSeen();
      if (seen.has(top.id)) return;
      const { data: reads } = await supabase.from("app_update_reads").select("update_id").eq("update_id", top.id);
      (reads ?? []).forEach((r) => seen.add(r.update_id));
      if (alive) setNote(noteToShow([top as UpdateNote], seen));
    })();
    return () => { alive = false; };
    // re-check when returning to a main screen
  }, [user, quiet, path]); // eslint-disable-line react-hooks/exhaustive-deps

  const mine = useOnePopup("whatsNew", Boolean((note || cards) && user) && !quiet);
  if (!(note || cards) || !user || quiet || !mine) return null;

  const dismiss = () => {
    if (!note) return;
    const seen = localSeen(); seen.add(note.id);
    localStorage.setItem(LOCAL_KEY, JSON.stringify([...seen].slice(-50)));
    void supabase.from("app_update_reads").upsert({ user_id: user.id, update_id: note.id }, { onConflict: "user_id,update_id", ignoreDuplicates: true });
    setNote(null);
  };

  if (cards && UPDATE_CARDS) {
    // Seeing the cards is seeing this update: the written note doesn't follow them.
    const done = () => {
      localStorage.setItem(CARDS_KEY, UPDATE_CARDS!.id);
      setCards(false);
      dismiss();
    };
    return <UpdateCards cards={UPDATE_CARDS.cards} onDone={done} />;
  }
  if (!note) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background/70 px-5 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="What's new">
      <div className="relative max-h-[80vh] w-full max-w-sm overflow-y-auto rounded-2xl border border-border bg-surface-1 p-5 shadow-2xl">
        <button type="button" onClick={dismiss} aria-label="Close" className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-surface-2">
          <X className="h-4 w-4" />
        </button>
        <UpdateCard note={note} onGo={dismiss} />
        <Button className="mt-5 w-full" onClick={dismiss}>Got it</Button>
      </div>
    </div>
  );
}

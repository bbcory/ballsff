/**
 * Shared pieces of the League menu (rework, Dec 11, 2026): the icons, the menu for the active
 * league, and each person's pins. Used by the League menu itself (league-menu-body.tsx) and the
 * pins row on Home (home/pins-row.tsx), so both always show the same screens under the same names.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Axe, Bell, BookOpen, Calculator, CalendarDays, ClipboardCopy, Crown, Flag, ListOrdered, Medal, Plus, Radio, Repeat, ScrollText,
  Settings2, ShieldCheck, Sigma, Skull, Star, Swords, Telescope, TrendingUp, Trophy, Tv, Users, BarChart3 } from "lucide-react";

import { useActiveLeague } from "@/lib/active-league";
import { useCommish } from "@/lib/commish";
import { leagueMenu } from "@/lib/league-menu";
import { defaultPins, movePin, resolvePins, togglePin } from "@/lib/league-pins";
import { getMenuPins, saveMenuPins } from "@/lib/league-pins.functions";
import { useFormulasPublished } from "@/lib/site-settings";

/** Icons for the League menu. What shows, and in what order, is decided in lib/league-menu.ts. */
export const MENU_ICON: Record<string, typeof Users> = {
  knockout: Axe, standings: ListOrdered, schedule: CalendarDays, playoffs: Trophy, rankings: TrendingUp, "fantasy-stats": BarChart3,
  rosters: Users, snapshot: ClipboardCopy, "position-ranks": ListOrdered, rivalries: Swords, "war-room": Radio, "roster-value": TrendingUp,
  waivers: Repeat, "trade-calc": Calculator, watchlist: Star,
  dynasty: Crown, "pick-race": Flag, "dynasty-rankings": TrendingUp, scouting: Telescope, "draft-desk": Tv,
  draft: Radio, "draft-order": ListOrdered, "draft-recap": Medal, "mock-draft": Swords, "live-draft": Radio, "dynasty-mock": Crown,
  history: BookOpen, superlatives: Medal, punishment: Skull,
  commish: ShieldCheck, "league-settings": Settings2, rules: ScrollText, formulas: Sigma,
  leagues: Plus, notifications: Bell, safety: ShieldCheck,
};

/** The League menu for the active league, with icons. */
export function useLeagueMenuSections() {
  const formulasPublished = useFormulasPublished();
  const commissioner = useCommish();
  const { activeLeague } = useActiveLeague();
  const input = {
    leagueId: activeLeague?.id ?? null,
    sport: activeLeague?.sport ?? "nfl",
    isDynasty: Boolean(activeLeague?.isDynasty),
    isKnockout: Boolean(activeLeague?.isKnockout),
    drafted: Boolean(activeLeague && activeLeague.status !== "setup" && activeLeague.status !== "drafting"),
    commissioner,
    formulasPublished,
  };
  const sections = useMemo(
    () => leagueMenu(input).map((sec) => ({ ...sec, items: sec.items.map((item) => ({ ...item, icon: MENU_ICON[item.key] ?? Users })) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [input.leagueId, input.sport, input.isDynasty, input.isKnockout, input.drafted, input.commissioner, input.formulasPublished],
  );
  const defaults = useMemo(() => defaultPins({ isDynasty: input.isDynasty, isKnockout: input.isKnockout, commissioner }), [input.isDynasty, input.isKnockout, commissioner]);
  return { sections, defaults, leagueId: input.leagueId };
}

const localKey = (leagueId: string) => `bb-menu-pins:${leagueId}`;
function readLocal(leagueId: string | null): string[] | null {
  if (!leagueId || typeof window === "undefined") return null;
  try { const v = JSON.parse(window.localStorage.getItem(localKey(leagueId)) ?? "null"); return Array.isArray(v) ? v : null; } catch { return null; }
}
const PINS_EVENT = "bb:menu-pins";

/**
 * This person's pins for the active league. The phone's copy shows at once; the account's copy
 * (so pins follow you to another device) replaces it when it arrives. A change is saved to both.
 */
export function useLeaguePins() {
  const { sections, defaults, leagueId } = useLeagueMenuSections();
  const qc = useQueryClient();
  const [local, setLocal] = useState<string[] | null>(() => readLocal(leagueId));
  useEffect(() => {
    setLocal(readLocal(leagueId));
    const sync = () => setLocal(readLocal(leagueId));
    window.addEventListener(PINS_EVENT, sync);
    return () => window.removeEventListener(PINS_EVENT, sync);
  }, [leagueId]);
  const remote = useQuery({ queryKey: ["menu-pins", leagueId], queryFn: () => getMenuPins({ data: { leagueId: leagueId! } }), enabled: Boolean(leagueId), staleTime: 10 * 60_000 });
  // The account's copy wins only when this phone has none yet (a new device).
  const saved = local ?? remote.data?.pins ?? null;
  const pins = useMemo(() => resolvePins(saved, sections, defaults), [saved, sections, defaults]);

  const write = useCallback((next: string[]) => {
    if (!leagueId) return;
    try { window.localStorage.setItem(localKey(leagueId), JSON.stringify(next)); } catch { /* private mode: the account copy still saves */ }
    setLocal(next);
    window.dispatchEvent(new Event(PINS_EVENT));
    qc.setQueryData(["menu-pins", leagueId], { pins: next });
    void saveMenuPins({ data: { leagueId, pins: next } }).catch(() => null);
  }, [leagueId, qc]);

  const toggle = useCallback((key: string) => { const r = togglePin(pins, key); if (!r.error) write(r.pins); return r.error ?? null; }, [pins, write]);
  const move = useCallback((key: string, by: -1 | 1) => write(movePin(pins, key, by)), [pins, write]);
  return { sections, pins, toggle, move };
}

/**
 * The first time somebody plays Career: five things, each said where it happens (the pointer in
 * rebuild/app/guide.tsx). Each shows once, whenever its button is first really on screen. Somebody who
 * already had a career, or saw the old tab cards, is never shown any of it.
 */
import { useEffect, useState } from "react";
import { button, Guide, type GuideStep } from "@/components/rebuild/app/guide";
import { listCareers } from "@/lib/career/store";

const KEY = "bb-career-intro";
/** The old tab cards' own mark. */
const OLD = "bb-career-toured";
const q = (css: string) => () => document.querySelector(css);

const STEPS: GuideStep[] = [
  { say: "One player, high school to the Hall of Fame. Tap Create your player.", at: q(".cr-front > .rx-cta:not(:disabled)"), tap: true },
  { say: "Name him and pick a position. Then play your first game.", at: q(".rx-page"), open: true },
  { say: "Play it, just the big moments, or sim it.", at: q(".cr-ways") },
  { say: "The gold button is always your next thing.", at: q("[data-next]") },
  { say: "People text you here.", at: button(".rx-nav-bar", "Phone") },
];
const ALL = STEPS.map((_, i) => i).join("");

const read = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return ALL;
  }
};
const write = (v: string) => {
  try {
    localStorage.setItem(KEY, v);
  } catch {
    /* private mode */
  }
};

/** "Show me again". */
export const replayCareer = () => write("");

/** Called from Career's front page: decides once, for good, whether he is new. */
export async function startIntro(): Promise<void> {
  if (read() !== null) return;
  let old = false;
  try {
    old = !!localStorage.getItem(OLD);
  } catch {
    old = true;
  }
  const saved = old ? [] : (await Promise.all([listCareers("nfl"), listCareers("nba")])).flat().filter(Boolean);
  if (read() === null) write(old || saved.length ? ALL : "");
}

/** Whether he could tap it: on screen, with nothing over it. */
function clear(el: Element): boolean {
  const r = el.getBoundingClientRect();
  if (!r.width) return false;
  const hit = document.elementFromPoint(r.left + r.width / 2, Math.min(r.top + r.height / 2, window.innerHeight - 1));
  return !!hit && el.contains(hit);
}

export function CareerIntro() {
  const [at, setAt] = useState<number | null>(null);
  useEffect(() => {
    const look = () =>
      setAt((now) => {
        if (now !== null) {
          const el = STEPS[now]?.at?.();
          return el && clear(el) ? now : null;
        }
        const seen = read();
        if (seen === null || seen === ALL) return null;
        const found = STEPS.findIndex((s, i) => {
          const el = !seen.includes(String(i)) && s.at?.();
          return !!el && clear(el);
        });
        return found < 0 ? null : found;
      });
    const t = setInterval(look, 500);
    return () => clearInterval(t);
  }, []);
  // A step counts as seen the moment it is up: never twice.
  useEffect(() => {
    const seen = read();
    if (at !== null && seen !== null && !seen.includes(String(at))) write([...seen, String(at)].sort().join(""));
  }, [at]);
  const step = at === null ? undefined : STEPS[at];
  const one = useStable(step);
  return one ? <Guide key={at} steps={one} end="Got it" onDone={() => setAt(null)} onSkip={() => (write(ALL), setAt(null))} /> : null;
}

/** The same one-step list for as long as it is the same step (the pointer watches the list itself). */
function useStable(step: GuideStep | undefined): GuideStep[] | null {
  const [list, setList] = useState<GuideStep[] | null>(null);
  if ((list?.[0] ?? undefined) !== step) setList(step ? [step] : null);
  return list;
}

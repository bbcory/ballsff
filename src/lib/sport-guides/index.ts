import type { SportKey } from "@/lib/sports-config";
import type { SportGuide } from "./types";

export type { GuideSection, GuideVisual, SportGuide, GuidePlayer } from "./types";

/**
 * Sport explainers ("How it works" on Scores). Each guide is its own file and
 * only loads when someone opens it, so the Scores board never pays for the text.
 */
const LOADERS: Record<SportKey, () => Promise<{ default: SportGuide }>> = {
  nfl: () => import("./nfl"),
  ncaaf: () => import("./ncaaf"),
  nba: () => import("./nba"),
  ncaam: () => import("./ncaam"),
  ncaaw: () => import("./ncaaw"),
  wnba: () => import("./wnba"),
  mlb: () => import("./mlb"),
  ncaabsb: () => import("./ncaabsb"),
  nhl: () => import("./nhl"),
  soccer: () => import("./soccer"),
  ufc: () => import("./ufc"),
  f1: () => import("./f1"),
  nascar: () => import("./nascar"),
  golf: () => import("./golf"),
  tennis: () => import("./tennis"),
};

export function loadSportGuide(sport: SportKey): Promise<SportGuide> {
  return LOADERS[sport]().then((m) => m.default);
}

/** Button label on Scores: short and the same shape for every sport. */
export function guideButtonLabel(longName: string) {
  return `How ${longName} works`;
}

/** Split a paragraph into plain and **bold** runs. */
export function boldRuns(text: string): { text: string; bold: boolean }[] {
  const out: { text: string; bold: boolean }[] = [];
  const re = /\*\*(.+?)\*\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ text: text.slice(last, m.index), bold: false });
    out.push({ text: m[1]!, bold: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), bold: false });
  return out;
}

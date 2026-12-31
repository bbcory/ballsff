/**
 * What's new after an update, as up to three cards (new look only): a picture, a headline and one line each, out of the patch
 * notes, shipped with the update. Once per update, never for somebody who hasn't played yet, never over a draft or a game.
 */
export interface NewsCard {
  title: string;
  line: string;
  /** A clean picture out of public/whats-new/: no game buttons, no cut-off words. */
  picture: string;
}
export interface UpdateCards {
  /** New with every update that has cards: what has been seen is remembered by this. */
  id: string;
  cards: NewsCard[];
}

/** next-11's own three (Park menu's words). */
export const NEXT_11: UpdateCards = {
  id: "next-11",
  cards: [
    { title: "Halftime", line: "The score, the numbers that matter and your best player of the half, before you start the third quarter.", picture: "/whats-new/next-11-halftime.jpg" },
    { title: "Gold goes in", line: "Hit the gold at the line and it goes in. Better shooters get more gold.", picture: "/whats-new/next-11-free-throw.jpg" },
    { title: "Coach your five", line: "Your sub stays in until his next rest. Then the bench takes over again.", picture: "/whats-new/next-11-five.jpg" },
  ],
};

/** This update's cards. Nothing to show while it is null: put NEXT_11 here when its three pictures are in public/whats-new/. */
export const UPDATE_CARDS: UpdateCards | null = null;

export const CARDS_KEY = "bb-whats-new-cards";
/** Only on the two front pages: every draft and game is somewhere else. */
const FRONT = [/^\/$/, /^\/rebuild\/?$/];
export const onFrontPage = (path: string): boolean => FRONT.some((r) => r.test(path));

/** "newcomer" = nothing is new to him: put it down as seen and say nothing. */
export function cardsFor(at: { arcade: boolean; cards: UpdateCards | null; seen: string | null; played: boolean; path: string }): "show" | "newcomer" | "no" {
  if (!at.arcade || !at.cards?.cards.length || at.seen === at.cards.id || !onFrontPage(at.path)) return "no";
  return at.played ? "show" : "newcomer";
}

/** Has he played anything on this phone: a franchise, a career or Park. */
export async function hasPlayed(): Promise<boolean> {
  try {
    if (["bb-park-record", "bb-park-last", "bb-park-football", "bb-park-first-basket"].some((k) => localStorage.getItem(k) !== null)) return true;
    const [{ listEverySave }, { listCareers }] = await Promise.all([import("@/lib/rebuild/app"), import("@/lib/career/store")]);
    if ((await listEverySave()).length) return true;
    return (await Promise.all([listCareers("nfl"), listCareers("nba")])).some((l) => l.some(Boolean));
  } catch {
    return false;
  }
}

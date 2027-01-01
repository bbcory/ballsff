/**
 * City · long work in pieces: call the answer often; where `most` thousandths of a second have gone by since it last let go, it lets one
 * picture be drawn (the cover, its bar) and goes on. Elsewhere it costs nothing.
 */
export function sliced(most = 30, now: () => number = () => performance.now(), picture: () => Promise<void> = () => new Promise((ok) => void requestAnimationFrame(() => setTimeout(ok, 0)))): () => Promise<void> {
  let since = now();
  return () => {
    if (now() - since < most) return Promise.resolve();
    return picture().then(() => void (since = now()));
  };
}

/** The longest a piece waits for its picture: then it is built anyway (a page whose pictures come seldom, or not at all). */
export const LONGEST = 200;
/** What is still not built after this long goes in large pieces, whatever it costs the pictures: it has to stand. */
export const HURRY = 20000;
const BIG = 50;

/**
 * The same for what is built behind the game, while he walks: pieces of `least` thousandths of a second, a picture between each. While the pictures
 * come on time (one came at most `late` after the one before, our piece in between) the pieces grow, one thousandth at a time up to `most`; the first
 * late one puts them back to `least`. At a fixed five the streets beside took most of their time waiting. Where the pictures come very seldom
 * anyway, a small piece between two of them only starves the work (Coral Street, on a test machine: not there after five minutes): a quarter of
 * the time between two, up to BIG; and after HURRY, BIG.
 */
export function fitted(gave?: (ms: number) => void, least = 5, most = 10, late = 19, now: () => number = () => performance.now(), picture: () => Promise<void> = () => new Promise((ok) => void requestAnimationFrame(() => ok())), wait: (ms: number) => Promise<void> = (ms) => new Promise((ok) => void setTimeout(ok, ms)), hurry?: () => boolean, /** As on the live City: no longest wait for a picture, and no larger pieces where pictures come seldom. */ plain?: () => boolean): () => Promise<void> {
  const began = now();
  let since = began, room = least, last = -Infinity;
  return () => {
    const spent = now() - since;
    if (spent < room) return Promise.resolve();
    gave?.(spent);
    const asLive = !!plain?.();
    return (asLive ? picture() : Promise.race([picture(), wait(LONGEST)])).then(() => {
      const t = now(), gap = t - last;
      room = hurry?.() ? BIG : asLive ? (gap <= late ? Math.min(most, room + 1) : least) : t - began > HURRY ? BIG : gap <= late ? Math.min(most, room + 1) : gap > 100 && gap < Infinity ? Math.min(BIG, Math.max(least, gap / 4)) : least;
      last = since = t;
    });
  };
}

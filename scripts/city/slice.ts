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

/**
 * The same for what is built behind the game, while he walks: pieces of `least` thousandths of a second, a picture between each. While the pictures
 * come on time (one came at most `late` after the one before, our piece in between) the pieces grow, one thousandth at a time up to `most`; the first
 * late one puts them back to `least`. At a fixed five the streets beside took most of their time waiting.
 */
export function fitted(gave?: (ms: number) => void, least = 5, most = 10, late = 19, now: () => number = () => performance.now(), picture: () => Promise<void> = () => new Promise((ok) => void requestAnimationFrame(() => ok()))): () => Promise<void> {
  let since = now(), room = least, last = -Infinity;
  return () => {
    const spent = now() - since;
    if (spent < room) return Promise.resolve();
    gave?.(spent);
    return picture().then(() => {
      const t = now();
      room = t - last <= late ? Math.min(most, room + 1) : least;
      last = since = t;
    });
  };
}

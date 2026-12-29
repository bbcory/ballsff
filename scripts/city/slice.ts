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

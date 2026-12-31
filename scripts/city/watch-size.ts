/**
 * City · the screen's size, from the first moment. The streets take their size as their code loads, so a phone turned meanwhile stayed squashed:
 * the turn is listened for from the start, and the size is taken once more (the function handed back) when the street's code is in.
 */
type Win = Pick<Window, "innerWidth" | "innerHeight" | "addEventListener">;

export function watchSize(win: Win, take: (w: number, h: number) => void): () => void {
  const size = () => {
    if (win.innerWidth > 50 && win.innerHeight > 50) take(win.innerWidth, win.innerHeight);
  };
  win.addEventListener("resize", size);
  win.addEventListener("orientationchange", () => setTimeout(size, 300));
  return size;
}

/** A drawn field for as long as the real one is on its way (a slow phone: many seconds), or if it never comes: sky in his team's color, grass and lines. Never a dark screen. */
export const painted = (c: string) =>
  [`linear-gradient(to bottom, color-mix(in oklab, ${c} 55%, #5b7ba8) 0 27%, #eef2f4 27% 27.5%, transparent 27.5%)`, "repeating-linear-gradient(to bottom, transparent 0 8.7%, rgb(255 255 255 / 0.7) 8.7% 9%)", "repeating-linear-gradient(to bottom, #3f8a35 0 9%, #4a9a3e 9% 18%)"].join(", ");

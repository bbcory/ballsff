import { isHoops, isBaseball } from "@/lib/sports-config";
import type { SportKey } from "@/lib/sports-config";

/** Small, recognizable line marks designed to stay legible in the 3×3 Scores grid. */
export function SportGlyph({ sport, className = "h-5 w-5" }: { sport: SportKey; className?: string }) {
  const common = { className, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8 };
  if (sport === "nfl" || sport === "ncaaf") return (
    <svg {...common} aria-hidden><path d="M3.5 14.8c1.3-5.1 6-9.8 11.1-11.1 2.9-.7 5.4 1.8 4.7 4.7-1.3 5.1-6 9.8-11.1 11.1-2.9.7-5.4-1.8-4.7-4.7Z"/><path d="m7 17 10-10M9.4 10.4l4.2 4.2m-2.7-6.7 4.2 4.2"/></svg>
  );
  if (isHoops(sport)) return (
    <svg {...common} aria-hidden><circle cx="12" cy="12" r="9"/><path d="M3.4 10.2c5.8.8 9.6 4.3 10.4 10.5M20.6 13.8C14.8 13 11 9.5 10.2 3M4.8 17.2 19.2 6.8M6.8 4.8l10.4 14.4"/></svg>
  );
  if (isBaseball(sport)) return (
    <svg {...common} aria-hidden><circle cx="12" cy="12" r="9"/><path d="M7.3 4.3c2 2 2.1 4.1.2 6m9.2 9.4c-2-2-2.1-4.1-.2-6M6.2 7.1l2 1m7.6 7.9 2 1M5.4 10l2 .4m9.2 3.2 2 .4"/></svg>
  );
  if (sport === "nhl") return (
    <svg {...common} aria-hidden><ellipse cx="12" cy="16.5" rx="8.5" ry="3.5"/><path d="M3.5 16.5v2c0 1.9 3.8 3.5 8.5 3.5s8.5-1.6 8.5-3.5v-2M7 14.2V4h2l1 9.1"/></svg>
  );
  if (sport === "soccer") return (
    <svg {...common} aria-hidden><circle cx="12" cy="12" r="9"/><path d="m12 7 3 2.2-1.1 3.6h-3.8L9 9.2 12 7Zm-7.7 3.4L9 9.2M6.8 17l3.3-4.2m3.8 0 3.3 4.2m2.5-6.6L15 9.2M9.1 20.5 6.8 17H3.9m16.2 0h-2.9l-2.3 3.5"/></svg>
  );
  if (sport === "nascar") return (
    <svg {...common} aria-hidden><path d="M5 21V3.5"/><path d="M5 4h14v10H5"/><path d="M5 4h3.5v2.5H5zM12 4h3.5v2.5H12zM8.5 6.5H12V9H8.5zM15.5 6.5H19V9h-3.5zM5 9h3.5v2.5H5zM12 9h3.5v2.5H12zM8.5 11.5H12V14H8.5zM15.5 11.5H19V14h-3.5z" fill="currentColor" stroke="none"/></svg>
  );
  if (sport === "f1") return (
    <svg {...common} aria-hidden><path d="M2.5 14.5h3l2-3h6l3.5 3h4.5"/><path d="M9 11.5 10 8h3l.8 3.5M2.5 11v6M21.5 12v5"/><circle cx="7" cy="16.5" r="2.2"/><circle cx="17.5" cy="16.5" r="2.2"/></svg>
  );
  if (sport === "golf") return (
    <svg {...common} aria-hidden><path d="M11 20V3l7 3.5-7 3.5"/><ellipse cx="11" cy="20" rx="6" ry="1.6"/><circle cx="16.5" cy="17.2" r="1.1" fill="currentColor"/></svg>
  );
  if (sport === "tennis") return (
    <svg {...common} aria-hidden><circle cx="12" cy="12" r="9"/><path d="M5.6 5.6c3.4 3.4 3.4 9.4 0 12.8M18.4 5.6c-3.4 3.4-3.4 9.4 0 12.8"/></svg>
  );
  return (
    <svg {...common} aria-hidden><path d="M4 8.5 8.5 4 12 7.5 15.5 4 20 8.5 17 20H7L4 8.5Z"/><path d="m8.5 4 1 6M15.5 4l-1 6M7 20l3-10h4l3 10"/></svg>
  );
}
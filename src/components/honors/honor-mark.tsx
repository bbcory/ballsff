import { useId } from "react";
import { honorDefinition, type HonorKey } from "@/lib/profile-honors";

/** Bespoke insignia: decorative recognition, never a verification or permission symbol. */
export function HonorMark({ honorKey, large = false }: { honorKey: HonorKey; large?: boolean }) {
  const id = useId().replace(/:/g, "");
  const honor = honorDefinition(honorKey);
  if (!honor) return null;
  return <svg viewBox="0 0 64 64" aria-hidden className={`${honor.tone} honor-mark shrink-0 ${large ? "!h-20 !w-20" : "!h-6 !w-6"}`}>
    <defs><linearGradient id={`${id}-metal`} x1="0" y1="0" x2="1" y2="1"><stop className="honor-stop-light" /><stop offset=".45" className="honor-stop-main" /><stop offset="1" className="honor-stop-dark" /></linearGradient></defs>
    <g fill="none" stroke={`url(#${id}-metal)`} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      {honorKey === "day-one" && <><path d="M13 47C5 36 8 20 19 13M51 47c8-11 5-27-6-34" /><path d="m13 41-5-3 1-6 5 3m-2-9-3-5 3-5 4 4m35 21 5-3-1-6-5 3m2-9 3-5-3-5-4 4" /><path d="M20 22a14 14 0 0 1 24 0M32 5v5M21 8l3 5m19-5-3 5" /><path d="M19 46h26M23 50h18" /><text x="32" y="41" textAnchor="middle" className="honor-number" stroke="none" fill={`url(#${id}-metal)`}>01</text></>}
      {honorKey === "test-pilot" && <><circle cx="32" cy="32" r="20" strokeDasharray="2 4" /><ellipse cx="32" cy="32" rx="29" ry="12" transform="rotate(-35 32 32)" /><path d="m32 13 5 14 14 5-14 5-5 14-5-14-14-5 14-5Z" /><path d="m32 24 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" /><path d="m50 8 2 4 4 2-4 2-2 4-2-4-4-2 4-2Z" /></>}
      {honorKey === "cornerstone" && <><path d="m15 13 17-6 17 6-5 33H20Z" /><path d="m21 18 11-4 11 4-4 23H25Z" /><path d="m32 22 2 4 5 1-4 3 1 5-4-2-4 2 1-5-4-3 5-1Z" /><path d="M10 48h44M14 53h36M20 58h24M24 48v5m16-5v5" /></>}
      {honorKey === "playmaker" && <><path d="M10 15h20M10 15v17m0 0 5-5m-5 5-5-5M44 50h10V29m0 0-5 5m5-5 5 5" /><circle cx="10" cy="10" r="3" /><circle cx="40" cy="50" r="3" /><path d="m37 7-20 28h14l-5 22 21-30H33Z" fill={`url(#${id}-metal)`} /><path d="m16 48 3 3m0-3-3 3M47 13l3 3m0-3-3 3" /></>}
      {honorKey === "above-and-beyond" && <><path d="m32 6 5 15 13-4-8 12 14 7-16 2 1 15-9-12-9 12 1-15-16-2 14-7-8-12 13 4Z" /><path d="m32 23 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z" /><path d="M9 43c3 9 9 14 16 15M55 43c-3 9-9 14-16 15M12 50l-1 6 7-1m34-5 1 6-7-1" /></>}
    </g>
  </svg>;
}

/** Jump In — the result of a down, slammed onto the field: bigger for the plays that deserve it. */
import type { PlayResult } from "@/lib/rebuild/play/sim";
import { bannerTone, headlineOf } from "./practice";

/** A play worth the big type: a score, a turnover, a sack, or 15 yards and up. */
export function isBigPlay(r: PlayResult): boolean {
  return Boolean(r.td || r.defTd) || r.kind === "int" || r.kind === "fum" || r.kind === "sack" || ((r.kind === "pass" || r.kind === "run") && r.yards >= 15);
}

export function ResultBanner({ r, def, first }: { r: PlayResult; def?: boolean | undefined; /** The play moved the chains. */ first?: boolean | undefined }) {
  const big = isBigPlay(r);
  return (
    <>
      <span className={`jump-slam rounded-xl px-4 py-1.5 font-display uppercase leading-none ${big ? "text-[2.6rem]" : "text-2xl"} ${bannerTone(r, def)}`}>{headlineOf(r)}</span>
      {first && <span className="jump-chain rounded-full bg-[#ffd21f] px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-black">First down</span>}
    </>
  );
}

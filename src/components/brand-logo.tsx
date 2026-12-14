import { BRAND_MARK } from "@/lib/brand";

/** The BB Sports gold bezel mark, shared by app chrome and creator exports. */
export function BrandLogo({ className = "h-12 w-12" }: { className?: string }) {
  return <img loading="lazy" decoding="async" src={BRAND_MARK} alt="BB Sports" onError={event => { if (!event.currentTarget.src.endsWith("/favicon.png")) event.currentTarget.src = "/favicon.png"; }} className={`shrink-0 rounded-full object-contain ${className}`} />;
}
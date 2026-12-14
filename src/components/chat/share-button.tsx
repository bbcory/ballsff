/**
 * The light half of sharing (Dec 14, 2026 speed pass): the paper-plane button and openShare().
 * Screens import these from here, NOT from share-sheet.tsx: the sheet itself draws live cards (the
 * whole card-art engine), and importing the button from that file made every screen with a Share
 * button load it. The sheet (share-sheet.tsx ShareHost) loads the first time someone shares.
 */
import { Send } from "lucide-react";

import { haptic } from "@/lib/haptics";
import type { ShareInput } from "@/lib/chat-share";

export type ShareRequest = {
  share: ShareInput;
  /** Builds the item's image for "Share outside" (the same art Save uses). */
  image?: (() => Promise<Blob | null>) | undefined;
  filename?: string | undefined;
};

export const SHARE_EVENT = "bb:share-to-chat";
const EVENT = SHARE_EVENT;

export function openShare(req: ShareRequest) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<ShareRequest>(EVENT, { detail: req }));
}

/** The paper-plane button used everywhere. `share` can be built lazily at tap time. */
export function ShareButton({
  share,
  image,
  filename,
  label,
  className,
  size = "md",
}: {
  share: ShareInput | (() => ShareInput | null);
  image?: (() => Promise<Blob | null>) | undefined;
  filename?: string | undefined;
  /** Show a text label next to the icon ("Share"). */
  label?: string | undefined;
  className?: string | undefined;
  size?: "sm" | "md";
}) {
  const dims = size === "sm" ? "h-8 min-w-8" : "h-9 min-w-9";
  return (
    <button
      type="button"
      aria-label={label ?? "Share to chat"}
      title="Share to chat"
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        const built = typeof share === "function" ? share() : share;
        if (!built) return;
        haptic("light");
        openShare({ share: built, image, filename });
      }}
      className={
        className ??
        `inline-flex ${dims} shrink-0 items-center justify-center gap-1.5 rounded-full border border-border bg-surface-1 px-2 text-[12.5px] font-semibold text-foreground active:bg-surface-2`
      }
    >
      <Send className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} />
      {label && <span className="pr-0.5">{label}</span>}
    </button>
  );
}


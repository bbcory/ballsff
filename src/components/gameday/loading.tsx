import { useEffect } from "react";
import { startUp } from "@/lib/rebuild/start-load";
export function Loading({ bad, onClose, onRetry }: { bad: boolean; onClose: () => void; /** A game against the computer, new look: fetch again where he is, no reload. */ onRetry?: (() => void) | undefined }) {
  // (It won't come: the scene in front of it opens, or he couldn't press Try again.)
  useEffect(() => void (bad && startUp()), [bad]);
  return (
    <div className="rebuild gmd rx-full items-center justify-center p-6 text-center">
      <p role="status" className="font-display text-3xl leading-none">
        {bad ? "The teams didn't load" : "Getting the teams"}
      </p>
      {bad && (
        <>
          <p className="mt-2 text-[15px]">{onRetry ? "Check your connection." : "Check your connection. The game is still on for about half a minute."}</p>
          <button type="button" onClick={onRetry ?? (() => window.location.reload())} className="rx-cta mt-4 !w-64">
            Try again
          </button>
          <button type="button" onClick={onClose} className="rx-alt mt-2 !w-64">
            Leave
          </button>
        </>
      )}
    </div>
  );
}

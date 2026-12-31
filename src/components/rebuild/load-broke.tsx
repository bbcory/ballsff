/**
 * A franchise that is on the phone but couldn't be opened (no signal while an old save waits for the league's file, or the phone's storage
 * not answering): say so, and never "No save in this slot". Nothing in the save is touched. New look; the old one reads as it did.
 */
import { Link } from "@tanstack/react-router";
import { RebuildShell } from "./kit";

export function LoadBroke({ again }: { again: () => void }) {
  return (
    <RebuildShell title="Rebuild">
      <div className="py-16 text-center">
        <div className="font-display text-2xl">The league couldn't be loaded</div>
        <p className="mx-auto mt-2 max-w-xs text-sm text-muted-foreground">Your save is safe on this phone. Check your connection.</p>
        <button type="button" onClick={again} className="mt-4 min-h-12 rounded-2xl bg-primary px-7 font-bold text-primary-foreground">
          Try again
        </button>
        <div>
          <Link to="/rebuild" className="mt-4 inline-block text-sm font-semibold text-primary">
            Back to saves
          </Link>
        </div>
      </div>
    </RebuildShell>
  );
}

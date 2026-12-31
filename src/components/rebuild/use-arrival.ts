/** New look: after a trade or a signing, the new man takes his place on the chart, with one line and a tap to change it. */
import { useCallback } from "react";
import { useNavigate, useParams } from "@tanstack/react-router";
import { toast } from "sonner";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { placedLine, placeNewcomer, type Placed } from "@/lib/rebuild/newcomer";
import type { RebuildSave } from "@/lib/rebuild/season";
import type { Pos } from "@/lib/rebuild/types";

/** The position the depth chart should open on, asked for by the tap. */
let wanted: Pos | null = null;
export const DEPTH_ASKED = "bb-depth-asked";
export function takeWanted(): Pos | null {
  const p = wanted;
  wanted = null;
  return p;
}

export function useArrival(update: (fn: (s: RebuildSave) => void) => void) {
  const navigate = useNavigate();
  const { slot } = useParams({ strict: false }) as { slot?: string };
  return useCallback(
    (ids: string[]) => {
      if (!arcadeOn() || !ids.length) return;
      const placed: Placed[] = [];
      update((s) => {
        for (const id of ids) {
          const r = placeNewcomer(s, id);
          if (r) placed.push(r);
        }
      });
      for (const r of placed.slice(0, 3))
        toast(placedLine(r), {
          action: slot
            ? {
                label: "Change",
                onClick: () => {
                  wanted = r.p.p;
                  void navigate({ to: "/rebuild/$slot", params: { slot }, search: (prev) => ({ ...prev, tab: "team" as const, view: "depth", player: undefined, deal: undefined }) });
                  window.dispatchEvent(new Event(DEPTH_ASKED));
                },
              }
            : undefined,
        });
    },
    [update, navigate, slot],
  );
}

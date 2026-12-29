/**
 * "Ask before leaving" for screens where somebody makes something long (Dec 29, 2026). It asks only when something
 * was really changed, only on Back (the swipe, the back arrow, the phone's own back), and "Keep working" is the big
 * button. Saving or sending makes nothing changed, so it lets them go at once.
 * (The back arrow on a screen with no history behind it goes to the section's home by a push: that counts too.)
 */
import { useBlocker } from "@tanstack/react-router";

import { askConfirm } from "@/components/confirm-host";
import { SECTION_HOME, sectionOf } from "@/lib/nav-history";

export const askToLeave = (title = "Leave without saving?", description = "What you changed here isn't saved."): Promise<boolean> =>
  askConfirm({ title, description, confirmLabel: "Leave", cancelLabel: "Keep working", keepBig: true });

/** A whole screen: `changed` is true while there is something that would be lost. */
export function useAskBeforeLeaving(changed: boolean, description?: string): void {
  useBlocker({
    shouldBlockFn: async ({ action, current, next }) => {
      const section = sectionOf(current.pathname);
      const up = action === "PUSH" && next.pathname === (section ? SECTION_HOME[section] : "/") && next.pathname !== current.pathname;
      if (!changed || (action !== "BACK" && action !== "GO" && !up)) return false;
      return !(await askToLeave(undefined, description));
    },
    enableBeforeUnload: false,
    disabled: !changed,
  });
}

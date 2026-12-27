import type { LastScore } from "@/lib/park/last-score";
/** How it stands between him and the next team, before the advice. Never when: whoever comes back after three weeks finds the same bill open. */
export const billOf = (l: LastScore | null): string | null => (!l || l[0] === l[1] ? null : l[0] > l[1] ? `You beat them ${l[0]} to ${l[1]}.` : `They beat you ${l[1]} to ${l[0]}.`);

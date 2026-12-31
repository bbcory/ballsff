/** The deadline bell (new look, both franchises): one card, once a season. */
import type { Bell } from "@/lib/rebuild/deadline-bell";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { MvpCards } from "./mvp-card";

export function DeadlineBell({ bell, colors, store }: { bell: Bell | null; colors: { c: string; c2: string }; store: string }) {
  if (!bell || !arcadeOn()) return null;
  return <MvpCards store={store} cards={[{ tag: "Deadline passed", colors, got: bell.mine, ...(bell.biggest ? { line: bell.biggest } : {}), go: "Back to work" }]} />;
}

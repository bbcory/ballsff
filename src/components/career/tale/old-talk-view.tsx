/** Career — a scene from before the new story, on the new story's screen (old-talk.ts), with the sounds it always had. */
import { useEffect, useMemo } from "react";
import { unlockGameSound } from "@/components/rebuild/gameday/sound";
import { sceneSound } from "@/components/rebuild/gameday/audio/rooms";
import type { CareerSave } from "@/lib/career/contract";
import type { Played } from "@/lib/career/story/types";
import { asTalk } from "./old-talk";
import type { Colors } from "./people";
import { TaleView } from "./tale-view";

export function OldTalk({ scene, save, colors, more, onDone, onSkip }: { scene: Played; save: CareerSave; colors: Colors; more: number; onDone: (pick?: string) => void; onSkip: (pick?: string) => void }) {
  // (The phone buzzes, a door, the hum of a gym: rooms.ts.)
  useEffect(() => (unlockGameSound(), sceneSound(scene.kind, scene.place)), [scene.id, scene.kind, scene.place]);
  // (Who is who doesn't change while it is read.)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const talk = useMemo(() => asTalk(scene, save), [scene]);
  return <TaleView scene={talk} save={save} colors={colors} more={more} onDone={onDone} onLater={() => onSkip()} onSkip={onSkip} />;
}

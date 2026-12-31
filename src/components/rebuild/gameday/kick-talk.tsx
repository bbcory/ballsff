/** The booth's line under a kick's result (lib/rebuild/play/kick-lines.ts). Shows nothing while KICK_TALK is off. */
import { useState } from "react";
import type { Kick } from "@/lib/career/nfl/engine/kicks";
import { KICK_TALK, kickTalk, momentOf, type Words } from "@/lib/rebuild/play/kick-lines";

let talk = kickTalk(), lastAt = -1;
const heard = new Map<string, Words>();
/** (A place in the list that goes back is a new game. The same kick asked twice gets the same words.) */
export function wordsFor(kick: Kick): Words {
  const at = kick.at ?? 0, key = `${at}|${kick.text}`;
  const had = heard.get(key);
  if (had) return had;
  if (at < lastAt) (talk = kickTalk(at + kick.far)), heard.clear();
  lastAt = at;
  const w = talk(momentOf(kick));
  heard.set(key, w);
  return w;
}

export function KickTalk({ kick }: { kick: Kick }) {
  const [w] = useState(() => (KICK_TALK.on ? wordsFor(kick) : null));
  if (!w?.line) return null;
  return <span className="jp-chip max-w-[300px]">{w.line}</span>;
}

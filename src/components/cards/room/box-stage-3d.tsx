/**
 * The box opening's stage in 3D (Cards 3.0): the Card Room full screen with a
 * RoomBox on the table. BoxOpening keeps the steps and the server calls and
 * talks to the box through `apiRef`; taps and swipes on the box come back
 * through the callbacks.
 */
import { useEffect, useRef } from "react";

import { useAuth } from "@/lib/auth";
import type { PackArtSpec } from "@/lib/card-art";
import type { CardSetInfo } from "@/lib/packs";
import { favoriteIdentities } from "@/lib/team-identity";
import { basicRoomData } from "./pack-opening-3d";
import { acquireRoom, releaseRoom } from "./room-cache";
import type { RoomHub } from "./room-hub";
import { RoomBox } from "./room-box";

export interface BoxStageApi {
  tearWrap: () => void;
  openLid: () => void;
  setVisible: (on: boolean) => void;
}

export default function BoxStage3D({ set, spec, count, unsealed, dim, apiRef, onTapBox, onTapPack, onSwipe }: {
  set: CardSetInfo;
  spec: PackArtSpec & { size: number; hitLabel?: string | undefined };
  count: number;
  unsealed: boolean;
  /** The box summary is up: dim the room behind it. */
  dim: boolean;
  apiRef: { current: BoxStageApi | null };
  onTapBox: () => void;
  onTapPack: (i: number) => void;
  onSwipe: (dx: number, dy: number) => void;
}) {
  const { user, profile } = useAuth();
  const rootRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<RoomBox | null>(null);
  const cb = useRef({ onTapBox, onTapPack, onSwipe });
  cb.current = { onTapBox, onTapPack, onSwipe };
  const visible = useRef(true);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const name = profile?.display_name || profile?.username || "You";
    const teams = favoriteIdentities(profile?.favorite_teams, profile?.favorite_nfl_team);
    let box: RoomBox | null = null;
    // When a pack opening hands the room back, take the camera and lights back too.
    const back = (h: RoomHub) => { h.setOpening(true, true); box?.resume(); };
    const hub: RoomHub = acquireRoom(`${user?.id ?? "anon"}:${set.design}:${set.number}`, basicRoomData(set, name, teams), root, { onStation: () => undefined, onReady: () => back(hub) }, true);
    hub.setOpening(true, true);
    box = new RoomBox(hub.openingHost(), {
      spec, count, unsealed,
      onTapBox: () => cb.current.onTapBox(),
      onTapPack: (i) => cb.current.onTapPack(i),
      onSwipe: (dx, dy) => cb.current.onSwipe(dx, dy),
    });
    boxRef.current = box;
    apiRef.current = {
      tearWrap: () => box?.tearWrap(),
      openLid: () => box?.openLid(),
      setVisible: (on) => { visible.current = on; box?.setVisible(on); if (on) back(hub); },
    };
    return () => { apiRef.current = null; boxRef.current = null; box?.destroy(); hub.setOpening(false, true); releaseRoom(hub, root); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // packs opened leave the rows
  useEffect(() => { boxRef.current?.showPacksIfRisen(count); }, [count]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="absolute inset-0">
      <div ref={rootRef} className="absolute inset-0" />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-black/60 backdrop-blur-[2px] transition-opacity duration-500" style={{ opacity: dim ? 1 : 0 }} />
    </div>
  );
}

/**
 * The box opening in 3D (Cards 3.0): a RoomBox on the opening stage (dark table,
 * LED strips). While a pack from the box is opened, PackOpening puts its own
 * stage on top; this one waits underneath with the box hidden. BoxOpening keeps the steps and the server calls and
 * talks to the box through `apiRef`; taps and swipes on the box come back
 * through the callbacks.
 */
import { useEffect, useRef } from "react";

import type { PackArtSpec } from "@/lib/card-art";
import type { CardSetInfo } from "@/lib/packs";
import { RoomBox } from "./room-box";
import { OpeningStage } from "../stage/opening-stage";
import { loadOpeningArt } from "../stage/opening-art";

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
  const rootRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<RoomBox | null>(null);
  const cb = useRef({ onTapBox, onTapPack, onSwipe });
  cb.current = { onTapBox, onTapPack, onSwipe };
  const visible = useRef(true);
  const countRef = useRef(count);
  countRef.current = count;

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let stage: OpeningStage | null = null, box: RoomBox | null = null, gone = false, tore = false, opened = false;
    // steps asked for before the stage is up are kept and played as soon as it is
    apiRef.current = {
      tearWrap: () => { if (box) box.tearWrap(); else tore = true; },
      openLid: () => { if (box) box.openLid(); else opened = true; },
      setVisible: (on) => { visible.current = on; box?.setVisible(on); stage?.pause(!on); if (on) box?.resume(); },
    };
    void Promise.race([loadOpeningArt(), new Promise<null>((r) => setTimeout(() => r(null), 2500))]).then((art) => {
      if (gone) return;
      stage = new OpeningStage(root, { setColor: set.color, art });
      box = new RoomBox(stage.openingHost(), {
        spec, count: countRef.current, unsealed,
        onTapBox: () => cb.current.onTapBox(),
        onTapPack: (i) => cb.current.onTapPack(i),
        onSwipe: (dx, dy) => cb.current.onSwipe(dx, dy),
      });
      boxRef.current = box;
      if (tore) box.tearWrap();
      if (opened) box.openLid();
      if (!visible.current) { box.setVisible(false); stage.pause(true); }
    });
    return () => { gone = true; apiRef.current = null; boxRef.current = null; box?.destroy(); stage?.destroy(); };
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

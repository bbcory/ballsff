/** The sealed box on a shelf or in a pop-up: a photo of the real 3D box, with the CSS box standing in until it's ready. */
import { useEffect, useState } from "react";
import { BOX_H, BOX_W, type BoxArtSpec } from "@/lib/card-print";
import { Box3D } from "./live-box";
import { useCards4 } from "./use-cards4";

export function ShelfBox({ spec, width, sealed = true }: { spec: BoxArtSpec; width: number; sealed?: boolean }) {
  const [url, setUrl] = useState<string | null>(null);
  const key = JSON.stringify(spec);
  const on4 = useCards4();
  useEffect(() => {
    setUrl(null);
    if (!sealed || !on4) return;
    let gone = false;
    const px = Math.round(Math.min(640, width * 1.6 * Math.min(2.5, window.devicePixelRatio || 1)));
    void import("./room/box-still").then((m) => m.boxStill(spec, px)).then((u) => { if (!gone) setUrl(u); }).catch(() => null);
    return () => { gone = true; };
  }, [key, width, sealed, on4]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!url || !sealed) return <Box3D spec={spec} width={width} rx={-16} ry={-28} wrap={sealed ? 1 : 0} />;
  return (
    <div className="relative" style={{ width, height: (width * BOX_H) / BOX_W }}>
      <img src={url} alt="" draggable={false} className="pointer-events-none absolute left-1/2 top-1/2 max-w-none -translate-x-1/2 -translate-y-1/2 select-none" style={{ width: width * 1.6, filter: "drop-shadow(0 14px 16px rgba(0,0,0,.6))" }} />
    </div>
  );
}

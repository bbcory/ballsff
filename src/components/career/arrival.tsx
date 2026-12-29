/**
 * A new career's first moment, once: his street in the evening (a picture of the City, drifting), BANNER BAY, his parent at the door with the
 * talk screen's face, two lines, the first thing that waits for him, then the home. Nothing of the City loads for it. Skip from the start.
 */
import { useEffect, useState } from "react";
import { Extra } from "./tale/extra";
import { modelOf, someone, useStills, type Colors } from "./tale/people";
import type { CareerSave } from "@/lib/career/core";
import type { arriveWords } from "@/lib/career/arrive-words";
import "./arrival.css";

/** The beats: the street alone, the doorway, the door, what is first. Each moves on by itself (ms), or with a tap. */
const HOLD = [2200, 3200, 3600, 2800];
/** One palm frond, pointing right from its stem. */
const FROND = "M0 0C34-30 92-34 150 2C120-4 108 6 112 22C92 2 82 6 80 26C66 4 54 6 46 24C40 4 26 8 0 0Z";

export function Arrival({ save, colors, words, first, onDone }: { save: CareerSave; colors: Colors; words: ReturnType<typeof arriveWords>; first: string | null; onDone: () => void }) {
  const [beat, setBeat] = useState(0);
  const last = first ? 3 : 2;
  const [them] = useState(() => {
    const w = someone(save, "parent", words.who);
    return { w, drawn: modelOf(w, save.player, colors, true) };
  });
  const pics = useStills([{ ...them.drawn, near: "bust" }]);
  const pic = pics[them.drawn.id];
  useEffect(() => {
    const t = window.setTimeout(() => (beat < last ? setBeat(beat + 1) : onDone()), HOLD[beat]);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beat, last]);
  return (
    <div className="arr" data-beat={beat} onClick={() => (beat < last ? setBeat(beat + 1) : onDone())}>
      <picture className="arr-street">
        <source media="(orientation: landscape)" srcSet="/park/arrive-wide.webp" />
        <img src="/park/arrive-up.webp" alt="" onLoad={(e) => (e.currentTarget.dataset["on"] = "1")} />
      </picture>
      {["l", "r"].map((side) => (
        <svg key={side} className={`arr-palm arr-palm-${side}`} viewBox="-10 -40 170 130" aria-hidden>
          {[-8, 24, 58, 96].map((a) => (
            <path key={a} d={FROND} transform={`rotate(${a})`} />
          ))}
        </svg>
      ))}
      <header className="arr-name">
        <b>Banner Bay</b>
        <span>Your street</span>
      </header>
      {beat > 0 && (
        <div className="arr-them" aria-hidden>
          {pic ? <img src={pic} alt="" /> : pic === null ? <Extra w={them.w} c={colors.c} /> : null}
        </div>
      )}
      <div className="arr-foot" aria-live="polite">
        {(beat === 1 || beat === 2) && (
          <p key={beat} className="arr-say">
            <b>{words.who}</b>
            {beat === 1 ? words.first : words.line}
          </p>
        )}
        {beat === 3 && (
          <p key={beat} className="arr-say arr-first">
            <b>First up</b>
            {first}
          </p>
        )}
      </div>
      <button
        type="button"
        className="arr-skip"
        onClick={(e) => {
          e.stopPropagation();
          onDone();
        }}
      >
        Skip
      </button>
    </div>
  );
}

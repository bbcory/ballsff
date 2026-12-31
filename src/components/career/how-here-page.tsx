/** Career: the "How you got here" page (lib/career/how-here.ts): a road down his career, each stop in its school's or team's colors. */
import { ChevronRight } from "lucide-react";
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { Page } from "@/components/rebuild/app/frame";
import type { CareerPlayer, CareerSave } from "@/lib/career/contract";
import { howHere, type Colors, type HowLine, type HowPart } from "@/lib/career/how-here";
import { useArcade } from "./arcade-place";
import { clean } from "./bits";
import "./how-here.css";

/**
 * His picture in each uniform on the road, taken one at a time by one picture maker: a live figure at every stop
 * would be more than a phone's graphics can hold.
 */
function usePictures(player: CareerPlayer, teams: readonly Colors[]) {
  const [pics, setPics] = useState<Record<string, string>>({});
  const key = teams.map((t) => t.ab).join();
  useEffect(() => {
    let gone = false;
    let end = () => {};
    void (async () => {
      try {
        const { PlayerView, lookPatch } = await import("./player3d-view");
        if (gone) return;
        const view = new PlayerView(360);
        end = () => view.dispose();
        const gear = player.gear["home"] ?? {};
        for (const t of teams) {
          const pic = await view.snap({ id: player.id, last: player.last || "", num: player.num || "", ht: player.body.ht, wt: player.body.wt, look: lookPatch(player, gear), colors: { c: t.c, c2: t.c2, word: t.ab }, sport: player.sport, wear: gear }, "body");
          if (gone) return;
          if (pic) setPics((was) => ({ ...was, [t.ab]: pic }));
          await new Promise((ok) => window.setTimeout(ok, 60));
        }
        view.dispose();
        end = () => {};
      } catch {
        /* no 3D on this phone: the road reads without him */
      }
    })();
    return () => {
      gone = true;
      end();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player.id, key]);
  return pics;
}

const tint = (t?: Colors) => (t ? ({ "--hh-c": clean(t.c), "--hh-c2": clean(t.c2) }) as CSSProperties : undefined);

/** Signing day, the draft, each new team: him, large, in the colors. */
function Moment({ line, pic }: { line: HowLine; pic?: string | undefined }) {
  return (
    <div className="hh-moment" style={tint(line.team)}>
      {line.team && <span className="hh-pic" aria-hidden>{pic && <img src={pic} alt="" />}</span>}
      <div className="hh-words">
        {line.num && <strong>{line.num}</strong>}
        <span className="hh-what">{line.what}</span>
        {line.note && <span className="hh-note">{line.note}</span>}
      </div>
    </div>
  );
}

function body(part: HowPart, pics: Record<string, string>): ReactNode {
  const pic = (l: HowLine) => (l.team ? pics[l.team.ab] : undefined);
  if (part.id === "signing" || part.id === "draft" || part.id === "teams") return part.lines.map((l, i) => <Moment key={i} line={l} pic={pic(l)} />);
  if (part.id === "school") {
    const won = part.lines.filter((l) => l.num?.startsWith("W")).length;
    return (
      <div className="hh-card">
        <p className="hh-big"><strong>{won}-{part.lines.length - won}</strong> senior year</p>
        <ul>
          {part.lines.map((l, i) => (
            <li key={i}>
              <span className="min-w-0">
                <span className="block">{l.what}</span>
                {l.note && <span className="hh-note">{l.note}</span>}
              </span>
              <b data-won={l.num?.startsWith("W") ? "1" : undefined}>{l.num}</b>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return part.lines.map((l, i) => (
    <div key={i} className="hh-card">
      <p className="hh-big">{l.num && <strong>{l.num}</strong>} {l.what}</p>
      {l.schools?.length ? (
        <span className="hh-chips">
          {l.schools.map((s) => (
            <em key={s.name} style={tint(s)}>{s.name}</em>
          ))}
          {Number(l.num) > l.schools.length && <em>and {Number(l.num) - l.schools.length} more</em>}
        </span>
      ) : (
        l.note && <p className="hh-note">{l.note}</p>
      )}
    </div>
  ));
}

export function HowHerePage({ parts, player, onBack, over }: { parts: HowPart[]; player: CareerPlayer; onBack: () => void; /** Above a full-screen night (the farewell). */ over?: boolean }) {
  const teams = [...new Map(parts.flatMap((p) => p.lines).flatMap((l) => (l.team ? [[l.team.ab, l.team] as const] : []))).values()];
  const pics = usePictures(player, teams);
  return (
    <Page title="How you got here" onBack={onBack} {...(over ? { style: { zIndex: 100 } } : {})}>
      <ol className="hh-road">
        {parts.map((part) => (
          <li key={part.id} data-part={part.id}>
            <h2>{part.title}</h2>
            {body(part, pics)}
          </li>
        ))}
      </ol>
    </Page>
  );
}

/** The way in: a row (or a night's quiet button) that opens the road. Nothing in an old save to show: no button. */
export function HowHereLink({ save, className, over, label = "How you got here" }: { save: CareerSave; className: string; over?: boolean; label?: string }) {
  const arcade = useArcade();
  const parts = useMemo(() => (arcade ? howHere(save) : []), [arcade, save]);
  const [open, setOpen] = useState(false);
  if (!parts.length) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {label}
        <ChevronRight className="h-4 w-4 shrink-0" aria-hidden />
      </button>
      {open && <HowHerePage parts={parts} player={save.player} onBack={() => setOpen(false)} {...(over ? { over } : {})} />}
    </>
  );
}

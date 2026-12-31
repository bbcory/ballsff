/** Football, new look: your draft class as cards in one row, a plain word on each. A tap opens the pick card again. */
import { aboutFootball } from "@/lib/rebuild/about-him";
import { pickVerdict } from "@/lib/rebuild/draft-verdict";
import type { RebuildSave } from "@/lib/rebuild/season";
import { Face, faceSrc } from "./kit";
import { pickCard, Shirt } from "./pick-card";

export function DraftClass({ save }: { save: RebuildSave }) {
  const team = save.teams[save.team]!;
  const mine = (save.draft?.slots ?? []).flatMap((s) => {
    const p = s.own === save.team && s.id ? save.players.find((x) => x.id === s.id) : undefined;
    return p ? [{ s, p }] : [];
  });
  if (!mine.length) return null;
  return (
    <ul className="mt-3 flex snap-x gap-2 overflow-x-auto pb-1" data-no-swipe-back>
      {mine.map(({ s, p }) => {
        const word = pickVerdict(s.why);
        const tone = word === "Value" ? "text-success" : word === "Reach" ? "text-destructive" : "text-muted-foreground";
        return (
          <li key={s.n} className="w-[8.5rem] shrink-0 snap-start">
            <button
              type="button"
              className="ps-paper flex h-full w-full flex-col items-center rounded-2xl border border-border px-1.5 py-2 text-center"
              onClick={() => pickCard({ tag: `Round ${s.r} · Pick ${s.n}`, colors: team, name: p.n, number: p.j, sub: [p.p, p.col].filter(Boolean).join(" · "), line: [aboutFootball(p), s.why ?? s.note ?? ""].filter(Boolean).join(" "), go: "Close", face: faceSrc(p) ? <Face p={{ ...p, j: "" }} team={team} size={104} /> : null })}
            >
              {/* (No photo: a drawn shirt wears the number, so it shows once.) */}
              {faceSrc(p) ? (
                <>
                  <Face p={{ ...p, j: "" }} team={team} size={64} />
                  <span className="mt-1 font-display text-xl leading-none">{p.j ? `#${p.j}` : p.p}</span>
                </>
              ) : (
                <Shirt c={team.c} c2={team.c2} text={p.j || p.n.split(" ").map((w) => w[0]).join("").slice(0, 2)} size={76} />
              )}
              <span className="mt-1 w-full break-words text-[14px] font-semibold leading-tight">{p.n}</span>
              <span className="text-[12px] text-muted-foreground">{p.p} · Round {s.r}</span>
              <span className={`mt-auto pt-1 text-[14px] font-bold ${tone}`}>{word}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

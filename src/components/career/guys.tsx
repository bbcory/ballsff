/** Career: his guys. The teammates and rivals the game follows for the whole career: where they are, what they did, who drafted them. */
import { useState } from "react";
import { ChevronRight, Plus, Star } from "lucide-react";
import type { Guy, GuysView } from "@/lib/career/contract";
import type { CareerSave } from "@/lib/career/contract";
import type { Kit } from "@/lib/career/core";
import { Page } from "@/components/rebuild/app/frame";
import { askConfirm } from "@/components/confirm-host";
import { small } from "@/components/rebuild/gameday/small";

export type GuyAct = (todo: "guy:star" | "guy:drop", option: string) => void;

const bondWord = (g: Guy) =>
  g.kind === "rival" ? (g.bond >= 60 ? "You've been through a lot" : g.bond >= 35 ? "You know each other well" : "The man you're measured against") : g.bond >= 80 ? "Brothers" : g.bond >= 60 ? "Close" : g.bond >= 40 ? "Getting there" : "Teammates";

const whereOf = (g: Guy) => {
  if (g.done) return !g.draft ? "Out of football" : g.draft.round ? `Retired · round ${g.draft.round} pick in ${g.draft.year}` : g.draft.team ? `Retired · signed undrafted in ${g.draft.year}` : "Out of football · went undrafted";
  if (g.at.stage === "hs") return `${Math.floor(g.stars ?? 2)}-star recruit · with you`;
  return `${g.at.team}${g.at.with ? " · with you" : ""}`;
};

/** The list, for Season → Team and for Legacy. Shows nothing until there is someone to show or to add. */
export function GuysCard({ kit, save, onAct }: { kit: Kit; save: CareerSave; onAct?: GuyAct | undefined }) {
  const v: GuysView | undefined = kit.world.guys?.(save.world, save.player);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  if (!v || (!v.guys.length && !v.add.length)) return null;
  const guy = v.guys.find((g) => g.id === open);
  const hs = kit.world.now(save.world, save.player).stage === "hs";
  return (
    <>
      <h2 className="rx-h !mb-2">Your guys</h2>
      {v.guys.length > 0 ? (
        <ul className="rx-panel rx-rows">
          {v.guys.map((g) => (
            <li key={g.id}>
              <button type="button" onClick={() => setOpen(g.id)} className="flex min-h-[4.25rem] w-full items-center gap-3 py-2 pl-4 pr-2.5 text-left text-[15px]">
                <span className="w-9 shrink-0 text-[13px] font-semibold text-muted-foreground">{g.pos}</span>
                <span className="min-w-0 flex-1">
                  <b className="flex items-center gap-1.5">
                    <span className="truncate">{g.name}</span>
                    {g.mine && <Star className="h-3.5 w-3.5 shrink-0 fill-current text-primary" aria-label="You picked him" />}
                    {g.kind === "rival" && <span className={`shrink-0 rounded-full border border-border px-1.5 ${small("text-[11px]")} font-semibold text-muted-foreground`}>Rival</span>}
                  </b>
                  <span className="block truncate text-[13px] text-muted-foreground">{whereOf(g)}</span>
                  {g.line && !g.done && <span className="block text-[13px] leading-snug text-muted-foreground">{g.line}</span>}
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rx-panel px-4 py-4 text-[15px] text-muted-foreground">Nobody yet. Play a couple of games and the teammate you do the most with becomes one of your guys, or pick your own.</p>
      )}
      {onAct && v.room > 0 && v.add.length > 0 && (
        <button type="button" onClick={() => setAdding(true)} className="rx-panel mt-2 flex min-h-12 w-full items-center justify-center gap-2 text-[15px] font-semibold">
          <Plus className="h-4 w-4" aria-hidden /> Pick a teammate ({v.room} left)
        </button>
      )}
      {guy && (
        <Page title={guy.name} onBack={() => setOpen(null)}>
          <p className="mt-1 text-[15px] text-muted-foreground">
            {guy.pos}
            {guy.ovr ? ` · ${guy.ovr} overall` : ""} · {whereOf(guy)}
          </p>
          <div className="rx-panel mt-3 p-4">
            <div className="flex justify-between text-[15px]">
              <span className="font-semibold">{guy.kind === "rival" ? "History" : "Bond"}</span>
              <span className="text-muted-foreground">{bondWord(guy)}</span>
            </div>
            <div className="cr-wear !mt-2" data-good="1">
              <i style={{ width: `${Math.max(3, guy.bond)}%` }} />
            </div>
            {guy.kind === "mate" && guy.at.stage !== "pro" && !guy.done && <p className="mt-3 text-[13px] text-muted-foreground">Big games together bring you closer. The closer you are, the likelier he follows you to your next school.</p>}
          </div>
          {guy.draft && (
            <p className="rx-panel mt-2 px-4 py-3 text-[15px]">
              <b>{guy.draft.year} draft:</b> {guy.draft.round ? `round ${guy.draft.round}, pick ${guy.draft.pick}, ${guy.draft.team}` : guy.draft.team ? `signed with the ${guy.draft.team}` : "not drafted"}
            </p>
          )}
          <h2 className="rx-h !mb-2">His story</h2>
          <ol className="rx-panel rx-rows">
            {[...guy.log].reverse().map((l, i) => (
              <li key={i} className="flex items-start gap-3 px-4 py-3 text-[15px]">
                <span className="w-11 shrink-0 tabular-nums text-muted-foreground">{l.season}</span>
                <span className="min-w-0 flex-1">{l.t.replace(/^\d{4}: /, "")}</span>
              </li>
            ))}
          </ol>
          {onAct && guy.kind === "mate" && (
            <button
              type="button"
              className="mt-4 min-h-12 w-full text-[15px] font-semibold text-destructive"
              onClick={async () => {
                if (!(await askConfirm({ title: `Stop following ${guy.name}?`, description: "His story so far is removed. This can't be undone.", confirmLabel: "Stop following", destructive: true }))) return;
                setOpen(null);
                onAct("guy:drop", guy.id);
              }}
            >
              Stop following him
            </button>
          )}
        </Page>
      )}
      {adding && onAct && (
        <Page title="Pick a teammate" onBack={() => setAdding(false)}>
          <p className="mt-1 text-[15px] text-muted-foreground">You'll hear how he does for the rest of your career. {hs && "Your big games together raise his stock with recruiters. "}You can pick {v.room} more.</p>
          <ul className="rx-panel rx-rows mt-3">
            {v.add.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  className="flex min-h-14 w-full items-center gap-3 py-2 pl-4 pr-3 text-left text-[15px]"
                  onClick={() => {
                    setAdding(false);
                    onAct("guy:star", r.id);
                  }}
                >
                  <span className="w-9 shrink-0 text-[13px] font-semibold text-muted-foreground">{r.pos}</span>
                  <span className="min-w-0 flex-1">
                    <b className="block truncate">{r.name}</b>
                    <span className="block truncate text-[13px] text-muted-foreground">{r.note}</span>
                  </span>
                  <Plus className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </Page>
      )}
    </>
  );
}

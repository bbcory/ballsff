/**
 * Rebuild NBA — the one-player story on screen: the card on Home, his page (targets, work,
 * decisions, legacy, the career so far) and the button that starts it from a player's page.
 */
import { useState } from "react";
import { BookOpen, ChevronRight } from "lucide-react";
import { askConfirm } from "@/components/confirm-host";
import { Sheet } from "../kit";
import { Flag, Ghost, Meter, Plate } from "../ui";
import { Fact, NbBadge, NbFace, NbSection, nbVars } from "./nba-ui";
import type { NbaUpdate } from "./use-nba-save";
import { seasonText } from "@/lib/rebuild/nba/cba";
import { byId, per, type NbaSave } from "@/lib/rebuild/nba/save";
import { answerMoment, endStory, followHim, goalNow, HOF_BAR, legacyOf, momentOf, startStory, storyMan, WORKS } from "@/lib/rebuild/nba/story";
import type { NPlayer } from "@/lib/rebuild/nba/types";

function Decision({ save, update }: { save: NbaSave; update: NbaUpdate }) {
  const [said, setSaid] = useState<string | null>(null);
  const m = momentOf(save);
  if (said) return <p className="mt-3 border-l-2 border-[var(--tm-ink)] py-1 pl-3 text-sm leading-snug">{said}</p>;
  if (!m) return null;
  return (
    <div className="mt-3 rounded-md border-2 border-[var(--tm-ink)] p-3">
      <p className="text-[15px] leading-snug">{m.t}</p>
      <ul className="mt-3 space-y-2">
        {m.list.map((c) => (
          <li key={c.k}>
            <button
              type="button"
              onClick={() => {
                let r = "";
                update((s) => {
                  r = answerMoment(s, c.k);
                });
                setSaid(r);
              }}
              className="w-full rounded-md border border-border px-3 py-2 text-left active:bg-surface-2"
            >
              <span className="block text-sm font-semibold">{c.label}</span>
              <span className="block text-[11px] leading-snug text-muted-foreground">{c.note}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Goals({ save, p }: { save: NbaSave; p: NPlayer }) {
  const st = save.story!;
  if (!st.goals.length) return <p className="text-sm text-muted-foreground">His targets are set when the season starts.</p>;
  return (
    <ul className="space-y-2.5">
      {st.goals.map((g) => {
        const n = goalNow(save, p, g);
        return (
          <li key={g.k + g.v}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 text-sm font-semibold">{g.t}</span>
              <span className={`shrink-0 text-[12px] font-semibold ${n.ok ? "text-success" : "text-muted-foreground"}`}>{n.now}</span>
            </div>
            <Meter v={n.part * 100} className="mt-1" />
          </li>
        );
      })}
    </ul>
  );
}

/** Home: where his season stands, and the decision waiting for you. */
export function StoryCard({ save, update, open }: { save: NbaSave; update: NbaUpdate; open: () => void }) {
  const st = save.story;
  const p = storyMan(save);
  if (!st || !p) return null;
  const s = p.s;
  return (
    <NbSection title={st.over ? "A career finished" : "The story"}>
      <button type="button" onClick={open} className="flex w-full items-center gap-3 text-left">
        <NbFace p={p} team={p.t >= 0 ? save.teams[p.t] : undefined} size={56} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-xl leading-tight">{p.n}</span>
          <span className="block truncate text-[12px] text-muted-foreground">{s.gp && save.phase !== "off" ? `${per(s.pts, s.gp)} points, ${per(s.orb + s.drb, s.gp)} rebounds, ${per(s.ast, s.gp)} assists` : st.over ? "Retired" : `${p.age} years old`}</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
      </button>
      {!st.over && save.phase !== "off" && (
        <div className="mt-3">
          <Goals save={save} p={p} />
        </div>
      )}
      <Decision save={save} update={update} />
    </NbSection>
  );
}

export function StorySheet({ save, update, on, onClose, openPlayer }: { save: NbaSave; update: NbaUpdate; on: boolean; onClose: () => void; openPlayer: (id: string) => void }) {
  const st = save.story;
  const p = storyMan(save);
  if (!on || !st || !p) return null;
  const team = p.t >= 0 ? save.teams[p.t] : undefined;
  const lg = legacyOf(p);
  const away = !st.over && p.t >= 0 && p.t !== save.team;
  return (
    <div style={nbVars(team ?? save.teams[save.team])} className="nb">
      <Sheet title={`${p.n}: the story`} onClose={onClose}>
        <div className="flex items-start gap-3">
          <NbFace p={p} team={team} size={72} className="ring-2 ring-[var(--tm-ink)]" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-sm font-semibold">
              {team && <NbBadge team={team} size={20} />}
              <span className="truncate">{team ? `${team.city} ${team.n}` : st.over ? "Retired" : "Free agent"}</span>
            </div>
            <div className="mt-0.5 text-[12px] text-muted-foreground">
              {p.age} · {p.exp === 0 ? "Rookie" : `${p.exp} season${p.exp === 1 ? "" : "s"}`} · Following since {seasonText(st.since)}
            </div>
            <div className="mt-1 flex flex-wrap gap-1">
              {(p.hon ?? []).slice(-3).map((h) => (
                <Flag key={h} tone="gold">
                  {h}
                </Flag>
              ))}
            </div>
          </div>
          <Plate v={p.ovr} size="xl" />
        </div>

        {away && (
          <div className="mt-3 rounded-md border-2 border-warning p-3">
            <p className="text-sm leading-snug">
              He's with the {team!.n} now and you still run the {save.teams[save.team]!.n}. You can take over his new team and keep steering his career, or stay and watch from here.
            </p>
            <button
              type="button"
              className="mt-2 h-10 w-full rounded-md bg-foreground text-sm font-semibold text-background"
              onClick={async () => {
                const ok = await askConfirm({ title: `Take over the ${team!.n}?`, description: `You leave the ${save.teams[save.team]!.n} and run his team from today.`, confirmLabel: "Go with him" });
                if (ok) update((s) => followHim(s));
              }}
            >
              Go with him
            </button>
          </div>
        )}

        <Decision save={save} update={update} />

        {!st.over && (
          <>
            <NbSection title={`Targets for ${seasonText(save.season)}`}>
              <Goals save={save} p={p} />
              <p className="mt-2 text-[11px] leading-snug text-muted-foreground">Each one he hits lifts his mood. Hit two while he's young and his ceiling goes up a point.</p>
            </NbSection>
            <NbSection title="What he's working on">
              <div className="grid grid-cols-2 gap-2">
                {WORKS.map((w) => (
                  <button key={w.k} type="button" onClick={() => update((s) => void (s.story!.work = w.k))} className={`rounded-md border p-2.5 text-left ${st.work === w.k ? "border-[var(--tm-ink)] bg-surface-2" : "border-border"}`}>
                    <span className="block text-sm font-semibold leading-tight">{w.t}</span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">{w.x}</span>
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[11px] leading-snug text-muted-foreground">Pays off a little at a time through the season. Younger players get more out of it.</p>
            </NbSection>
          </>
        )}

        <NbSection title="Legacy">
          <div className="grid grid-cols-3 gap-3">
            <Fact label="Points">{(p.cs.pts + p.s.pts).toLocaleString()}</Fact>
            <Fact label="Games">{(p.cs.gp + p.s.gp).toLocaleString()}</Fact>
            <Fact label="Honors">{(p.hon ?? []).length}</Fact>
          </div>
          <div className="mt-3 flex items-baseline justify-between text-[12px]">
            <span className="font-semibold">Hall of Fame</span>
            <span className={lg >= HOF_BAR ? "font-semibold text-success" : "text-muted-foreground"}>{lg >= HOF_BAR ? "He's in when he retires" : `${Math.round((lg / HOF_BAR) * 100)}% of the way`}</span>
          </div>
          <Meter v={Math.min(100, (lg / HOF_BAR) * 100)} className="mt-1" />
        </NbSection>

        <NbSection title="The career so far">
          <ul className="nb-list">
            {st.log.map((l, i) => (
              <li key={i} className="flex gap-3 py-2">
                <span className="w-12 shrink-0 text-[11px] font-semibold text-muted-foreground">{seasonText(l.s)}</span>
                <span className="min-w-0 flex-1 text-[13px] leading-snug">{l.t}</span>
              </li>
            ))}
          </ul>
        </NbSection>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <Ghost onClick={() => openPlayer(p.id)}>His player page</Ghost>
          <Ghost
            onClick={async () => {
              const ok = await askConfirm({ title: "Stop following him?", description: "Your franchise carries on. His targets and career notes go away, and you can start a new story with anyone on your team.", confirmLabel: "Stop", destructive: true });
              if (!ok) return;
              update((s) => endStory(s));
              onClose();
            }}
          >
            End the story
          </Ghost>
        </div>
      </Sheet>
    </div>
  );
}

/** On a player's page: start his story, or open it. */
export function StoryButton({ save, p, update, open }: { save: NbaSave; p: NPlayer; update: NbaUpdate; open: () => void }) {
  if (save.league) return null;
  if (save.story?.id === p.id)
    return (
      <Ghost icon={BookOpen} className="col-span-2" onClick={open}>
        Open his story
      </Ghost>
    );
  if (p.t !== save.team || (save.story && !save.story.over)) return null;
  return (
    <Ghost
      icon={BookOpen}
      className="col-span-2"
      onClick={async () => {
        const ok = await askConfirm({ title: `Follow ${p.n}'s career?`, description: "He gets targets each season, you choose what he works on, and he'll come to you with decisions. You keep running the team as usual.", confirmLabel: "Start his story", cancelLabel: "Not now" });
        if (!ok) return;
        update((s) => startStory(s, p.id));
        open();
      }}
    >
      Follow his career
    </Ghost>
  );
}

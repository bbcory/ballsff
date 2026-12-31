import { askConfirm } from "@/components/confirm-host";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import { useLeague, useLeagueActions } from "@/lib/league-hooks";
import { deleteWeeklyRecap, saveWeeklyRecap } from "@/lib/league.functions";
import type { RecapAward, WeeklyRecap } from "@/lib/league-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const BLANK_AWARD: RecapAward = { label: "", winner: "", detail: "" };

function emptyDraft(season: number, week: number) {
  return {
    id: undefined as string | undefined,
    season,
    week,
    headline: "",
    body: "",
    matchup_home: "",
    matchup_away: "",
    matchup_note: "",
    awards: [
      { label: "Top scorer", winner: "", detail: "" },
      { label: "Closest matchup", winner: "", detail: "" },
      { ...BLANK_AWARD },
    ] as RecapAward[],
  };
}

export function RecapPanel() {
  const data = useLeague();
  const { run } = useLeagueActions();
  const save = useServerFn(saveWeeklyRecap);
  const remove = useServerFn(deleteWeeklyRecap);

  const nextWeek = (data.recaps[0]?.week ?? 0) + 1;
  const season = data.recaps[0]?.season ?? new Date().getFullYear();
  const [draft, setDraft] = useState(emptyDraft(season, nextWeek));

  function edit(recap: WeeklyRecap) {
    setDraft({
      id: recap.id,
      season: recap.season,
      week: recap.week,
      headline: recap.headline,
      body: recap.body,
      matchup_home: recap.matchup_home,
      matchup_away: recap.matchup_away,
      matchup_note: recap.matchup_note,
      awards: recap.awards.length ? recap.awards : [{ ...BLANK_AWARD }],
    });
  }

  function setAward(index: number, patch: Partial<RecapAward>) {
    setDraft((d) => ({
      ...d,
      awards: d.awards.map((a, i) => (i === index ? { ...a, ...patch } : a)),
    }));
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
      <section className="panel space-y-4 p-5">
        <div>
          <h2 className="text-lg font-bold uppercase tracking-tight">
            {draft.id ? "Edit recap" : "New weekly recap"}
          </h2>
          <p className="text-xs text-muted-foreground">
            This is what the league sees on the dashboard.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Season
            <Input
              type="number"
              className="mt-1 bg-surface-2"
              value={draft.season}
              onChange={(e) => setDraft({ ...draft, season: Number(e.target.value) })}
            />
          </label>
          <label className="block text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Week
            <Input
              type="number"
              className="mt-1 bg-surface-2"
              value={draft.week}
              onChange={(e) => setDraft({ ...draft, week: Number(e.target.value) })}
            />
          </label>
        </div>

        <Input
          className="bg-surface-2"
          placeholder="Headline — e.g. Chaos in the championship race"
          value={draft.headline}
          onChange={(e) => setDraft({ ...draft, headline: e.target.value })}
        />
        <Textarea
          className="min-h-28 bg-surface-2"
          placeholder="Recap of the week…"
          value={draft.body}
          onChange={(e) => setDraft({ ...draft, body: e.target.value })}
        />

        <div className="rounded-lg border border-border p-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-primary">
            Matchup of the week
          </p>
          <div className="grid grid-cols-2 gap-3">
            <Input
              className="bg-surface-2"
              placeholder="Team A"
              value={draft.matchup_home}
              onChange={(e) => setDraft({ ...draft, matchup_home: e.target.value })}
            />
            <Input
              className="bg-surface-2"
              placeholder="Team B"
              value={draft.matchup_away}
              onChange={(e) => setDraft({ ...draft, matchup_away: e.target.value })}
            />
          </div>
          <Textarea
            className="mt-3 min-h-16 bg-surface-2"
            placeholder="Why it matters…"
            value={draft.matchup_note}
            onChange={(e) => setDraft({ ...draft, matchup_note: e.target.value })}
          />
        </div>

        <div className="rounded-lg border border-border p-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-primary">
            Weekly awards
          </p>
          <div className="space-y-2">
            {draft.awards.map((award, index) => (
              <div key={index} className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
                <Input
                  className="bg-surface-2"
                  placeholder="Award"
                  value={award.label}
                  onChange={(e) => setAward(index, { label: e.target.value })}
                />
                <Input
                  className="bg-surface-2"
                  placeholder="Winner"
                  value={award.winner}
                  onChange={(e) => setAward(index, { winner: e.target.value })}
                />
                <Input
                  className="bg-surface-2"
                  placeholder="Detail (e.g. 148.6 pts)"
                  value={award.detail}
                  onChange={(e) => setAward(index, { detail: e.target.value })}
                />
                <button
                  type="button"
                  className="justify-self-end px-2 text-muted-foreground transition-colors hover:text-destructive"
                  aria-label="Remove award"
                  onClick={() =>
                    setDraft((d) => ({ ...d, awards: d.awards.filter((_, i) => i !== index) }))
                  }
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="mt-3"
            onClick={() => setDraft((d) => ({ ...d, awards: [...d.awards, { ...BLANK_AWARD }] }))}
          >
            <Plus className="mr-1 h-3.5 w-3.5" /> Add award
          </Button>
        </div>

        <div className="flex gap-2">
          <Button
            onClick={async () => {
              const { id, ...rest } = draft;
              const ok = await run(
                () => save({ data: id ? { id, ...rest } : rest }),
                id ? "Recap updated" : "Recap posted",
              );
              if (ok && !id) setDraft(emptyDraft(draft.season, draft.week + 1));
            }}
          >
            {draft.id ? "Save changes" : "Post recap"}
          </Button>
          {draft.id && (
            <Button variant="outline" onClick={() => setDraft(emptyDraft(season, nextWeek))}>
              Cancel
            </Button>
          )}
        </div>
      </section>

      <section className="panel p-5">
        <h2 className="mb-3 text-lg font-bold uppercase tracking-tight">Posted recaps</h2>
        {data.recaps.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing posted yet.</p>
        ) : (
          <ul className="space-y-2">
            {data.recaps.map((recap) => (
              <li
                key={recap.id}
                className="flex items-start justify-between gap-3 rounded-lg border border-border bg-surface-2 p-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold">
                    {recap.season} · Week {recap.week}
                  </p>
                  <p className="truncate text-sm text-muted-foreground">
                    {recap.headline || "No headline"}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Button size="sm" variant="ghost" onClick={() => edit(recap)}>
                    Edit
                  </Button>
                  <button
                    className="text-muted-foreground transition-colors hover:text-destructive"
                    aria-label="Delete recap"
                    onClick={async () => { if (await askConfirm({ title: "Delete this recap?", confirmLabel: "Delete recap", cancelLabel: "Keep it", destructive: true })) run(() => remove({ data: { id: recap.id } }), "Recap deleted"); }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

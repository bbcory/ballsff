import { askConfirm } from "@/components/confirm-host";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";

import { useCommish } from "@/lib/commish";
import { useLeague, useLeagueActions } from "@/lib/league-hooks";
import { deleteHistoryEntry, saveHistoryEntry } from "@/lib/league.functions";
import { PageHeader } from "@/components/league/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { DraftsTab, HeadToHead, ManagersList, RecordBook, SuperlativesTab, TradesTab, TrophyCase } from "@/components/history/lore";
import { HistoryOverview } from "@/components/history/overview";
import { GoatLadder } from "@/components/history/goat-ladder";

export const Route = createFileRoute("/_league/history")({
  head: () => ({
    meta: [
      { title: "League History — BB Sports" },
      {
        name: "description",
        content: "A living archive of champions, records, rivalries and the dumb stuff nobody should forget.",
      },
      { property: "og:title", content: "League History — BB Sports" },
      { property: "og:description", content: "Champions, records and legendary league moments." },
    ],
  }),
  // "trophies" was the old champions tab; it's part of Seasons now.
  validateSearch: (s: Record<string, unknown>): { tab?: TabKey | undefined } => ({
    tab: s["tab"] === "trophies" ? "seasons" : TABS.some((t) => t.key === s["tab"]) ? (s["tab"] as TabKey) : undefined,
  }),
  component: HistoryPage,
});

const TABS = [
  { key: "home", label: "Home" },
  { key: "seasons", label: "Seasons" },
  { key: "managers", label: "Managers" },
  { key: "records", label: "Records" },
  { key: "h2h", label: "Head-to-Head" },
  { key: "goat", label: "GOAT Ladder" },
  { key: "drafts", label: "Drafts" },
  { key: "trades", label: "Trades" },
  { key: "awards", label: "Awards" },
  { key: "timeline", label: "Timeline" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

const CATEGORIES = ["Champion", "Record", "Moment", "Rivalry", "Rule"];
const empty = { title: "", season_year: "", category: "Moment", body: "" };

function HistoryPage() {
  const data = useLeague();
  const { run } = useLeagueActions();
  const save = useServerFn(saveHistoryEntry);
  const remove = useServerFn(deleteHistoryEntry);

  const isCommish = useCommish();
  const tab = Route.useSearch().tab ?? "home";
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(empty);
  const [filter, setFilter] = useState("All");

  const categories = ["All", ...CATEGORIES];
  const entries = data.history.filter((e) => filter === "All" || e.category === filter);

  return (
    <>
      <PageHeader
        eyebrow="Archive"
        title="League History"
        description="Every season's champion and bracket, the record book, rivalries and the stories that get retold every August."
        action={
          isCommish && tab === "timeline" ? (
            <Button
              size="sm"
              onClick={() => {
                setEditingId(null);
                setForm(empty);
                setOpen(true);
              }}
            >
              <Plus className="mr-1.5 h-3.5 w-3.5" /> Add entry
            </Button>
          ) : undefined
        }
      />

      <div className="-mx-1 no-scrollbar sticky top-0 z-10 mb-5 flex gap-2 overflow-x-auto overscroll-x-contain bg-background/95 px-1 py-1.5 backdrop-blur [touch-action:pan-x_pan-y] [-webkit-overflow-scrolling:touch]" data-no-swipe-back data-no-pull>
        {TABS.map((t) => (
          <Link key={t.key} to="/history" search={{ tab: t.key }} replace className={`min-h-9 shrink-0 rounded-full border px-3.5 py-2 text-xs font-semibold ${tab === t.key ? "border-primary/60 bg-primary/15 text-primary" : "border-border bg-surface text-muted-foreground"}`}>
            {t.label}
          </Link>
        ))}
      </div>
      {tab === "home" && <HistoryOverview />}
      {tab === "goat" && <GoatLadder />}
      {tab === "records" && <RecordBook />}
      {tab === "seasons" && <TrophyCase />}
      {tab === "managers" && <ManagersList />}
      {tab === "h2h" && <HeadToHead />}
      {tab === "drafts" && <DraftsTab />}
      {tab === "trades" && <TradesTab />}
      {tab === "awards" && <SuperlativesTab />}
      {tab === "timeline" && (<>

      {open && isCommish && (
        <section className="panel mb-6 space-y-3 p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Title"
                className="bg-surface-2"
              />
            </div>
            <Input
              value={form.season_year}
              onChange={(e) => setForm({ ...form, season_year: e.target.value })}
              placeholder="Season (e.g. 2024)"
              className="bg-surface-2"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setForm({ ...form, category: cat })}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold uppercase tracking-widest transition-colors ${
                  form.category === cat
                    ? "border-primary/60 bg-primary/15 text-primary"
                    : "border-border bg-surface-2 text-muted-foreground hover:text-foreground"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <Textarea
            value={form.body}
            onChange={(e) => setForm({ ...form, body: e.target.value })}
            placeholder="Tell the story. Line breaks are kept."
            className="min-h-32 bg-surface-2"
          />
          <div className="flex gap-2">
            <Button
              disabled={!form.title.trim()}
              onClick={async () => {
                const ok = await run(
                  () =>
                    save({
                      data: {
                        ...(editingId ? { id: editingId } : {}),
                        title: form.title,
                        season_year: form.season_year ? Number(form.season_year) : null,
                        category: form.category,
                        body: form.body,
                      },
                    }),
                  editingId ? "Entry updated" : "Entry added",
                );
                if (ok) {
                  setOpen(false);
                  setForm(empty);
                }
              }}
            >
              Save entry
            </Button>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </section>
      )}

      <div className="mb-5 flex flex-wrap gap-2">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setFilter(cat)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold uppercase tracking-widest transition-colors ${
              filter === cat
                ? "border-primary/60 bg-primary/15 text-primary"
                : "border-border bg-surface text-muted-foreground hover:text-foreground"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {entries.length === 0 ? (
        <p className="panel px-6 py-14 text-center text-sm text-muted-foreground">
          Nothing in the archive yet.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {entries.map((entry) => (
            <article key={entry.id} className="panel p-5">
              <div className="mb-2 flex items-start justify-between gap-3">
                <div>
                  <div className="mb-1 flex items-center gap-2">
                    <Badge
                      variant="outline"
                      className="border-primary/40 bg-primary/10 text-[10px] font-semibold uppercase tracking-widest text-primary"
                    >
                      {entry.category}
                    </Badge>
                    {entry.season_year && (
                      <span className="num text-[11px] uppercase tracking-widest text-muted-foreground">
                        {entry.season_year}
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg font-bold">{entry.title}</h2>
                </div>
                {isCommish && (
                  <div className="flex shrink-0 gap-1">
                    <button
                      className="p-1 text-muted-foreground transition-colors hover:text-foreground"
                      aria-label="Edit entry"
                      onClick={() => {
                        setEditingId(entry.id);
                        setForm({
                          title: entry.title,
                          season_year: entry.season_year ? String(entry.season_year) : "",
                          category: entry.category,
                          body: entry.body,
                        });
                        setOpen(true);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      className="p-1 text-muted-foreground transition-colors hover:text-destructive"
                      aria-label="Delete entry"
                      onClick={async () => { if (await askConfirm({ title: "Delete this history entry?", confirmLabel: "Delete entry", cancelLabel: "Keep it", destructive: true })) run(() => remove({ data: { id: entry.id } }), "Entry deleted"); }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
              {entry.body && (
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">{entry.body}</p>
              )}
            </article>
          ))}
        </div>
      )}
      </>)}
    </>
  );
}

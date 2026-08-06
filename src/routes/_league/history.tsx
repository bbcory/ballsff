import { createFileRoute } from "@tanstack/react-router";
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

export const Route = createFileRoute("/_league/history")({
  head: () => ({
    meta: [
      { title: "League History — Balls League" },
      {
        name: "description",
        content: "A living archive of champions, records, rivalries and the dumb stuff nobody should forget.",
      },
      { property: "og:title", content: "League History — Balls League" },
      { property: "og:description", content: "Champions, records and legendary league moments." },
    ],
  }),
  component: HistoryPage,
});

const CATEGORIES = ["Champion", "Record", "Moment", "Rivalry", "Rule"];
const empty = { title: "", season_year: "", category: "Moment", body: "" };

function HistoryPage() {
  const data = useLeague();
  const { run } = useLeagueActions();
  const save = useServerFn(saveHistoryEntry);
  const remove = useServerFn(deleteHistoryEntry);

  const isCommish = useCommish();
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
        description="Champions, records, rivalries, and the stories that get retold every August."
        action={
          isCommish ? (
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

      {open && isCommish && (
        <section className="panel mb-6 space-y-3 p-5">
          <div className="grid gap-3 sm:grid-cols-3">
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
        <div className="grid gap-4 md:grid-cols-2">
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
                      onClick={() => run(() => remove({ data: { id: entry.id } }), "Entry deleted")}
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
    </>
  );
}

import { askConfirm } from "@/components/confirm-host";
import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { AdminShell } from "@/components/admin/admin-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UpdateCard } from "@/components/whats-new/update-card";
import { useBallerOn } from "@/components/baller/use-baller-on";
import { useRebuildPublic } from "@/lib/rebuild-flag";
import { RECENT_HIGHLIGHTS, freshBullets, visibleHighlights, joinBullet, parseBullet, type UpdateNote } from "@/lib/whats-new";

export const Route = createFileRoute("/_league/admin_/whats-new")({
  head: () => ({
    meta: [
      { title: "What's New editor — BB Sports Admin" },
      { name: "description", content: "Draft and publish app update notes." },
      { property: "og:title", content: "What's New editor — BB Sports Admin" },
      { property: "og:description", content: "Draft and publish app update notes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminWhatsNew,
});

const KEY = ["admin", "app-updates"];

function AdminWhatsNew() {
  const { user, isSiteAdmin } = useAuth();
  const highlights = visibleHighlights(RECENT_HIGHLIGHTS, useBallerOn(), useRebuildPublic());
  const qc = useQueryClient();
  const { data: notes = [] } = useQuery({
    queryKey: KEY,
    enabled: isSiteAdmin,
    queryFn: async () => {
      const { data, error } = await supabase.from("app_updates").select("id,title,bullets,status,published_at").order("created_at", { ascending: false });
      if (error) throw error;
      return data as UpdateNote[];
    },
  });
  const [editId, setEditId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [bullets, setBullets] = useState<string[]>([""]);
  const [busy, setBusy] = useState(false);

  const published = notes.filter((n) => n.status === "published" && n.id !== editId).map((n) => n.bullets);
  const allPublished = notes.filter((n) => n.status === "published").map((n) => n.bullets);
  const pending = freshBullets(highlights, allPublished);
  const reset = () => { setEditId(null); setTitle(""); setBullets([""]); };
  const refresh = () => qc.invalidateQueries({ queryKey: KEY }).then(() => qc.invalidateQueries({ queryKey: ["whats-new"] }));

  async function save(status: "draft" | "published") {
    const clean = bullets.map((b) => b.trim()).filter(Boolean);
    if (!clean.length) { toast.error("Add at least one bullet"); return; }
    if (status === "published" && !(await askConfirm({ title: "Publish this note?", description: "Everyone will see it once next time they open the app.", confirmLabel: "Publish" }))) return;
    setBusy(true);
    const existing = notes.find((n) => n.id === editId);
    const row = {
      title: title.trim(), bullets: clean, status, updated_at: new Date().toISOString(),
      published_at: status === "published" ? (existing?.published_at ?? new Date().toISOString()) : existing?.published_at ?? null,
    };
    const { error } = editId
      ? await supabase.from("app_updates").update(row).eq("id", editId)
      : await supabase.from("app_updates").insert({ ...row, created_by: user?.id ?? null });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success(status === "published" ? "Published" : "Draft saved");
    reset(); void refresh();
  }

  async function setStatus(n: UpdateNote, status: "published" | "unpublished") {
    const { error } = await supabase.from("app_updates").update({ status, published_at: n.published_at ?? new Date().toISOString() }).eq("id", n.id);
    if (error) { toast.error(error.message); return; }
    toast.success(status === "published" ? "Republished" : "Unpublished — hidden from users");
    void refresh();
  }

  async function remove(n: UpdateNote) {
    if (!(await askConfirm({ title: n.status === "draft" ? "Delete this draft?" : "Delete this note for good?", description: n.status === "draft" ? undefined : "It disappears from everyone's archive.", confirmLabel: "Delete", destructive: true }))) return;
    await supabase.from("app_updates").delete().eq("id", n.id);
    if (editId === n.id) reset();
    void refresh();
  }

  function loadHighlights() {
    const current = bullets.filter((b) => b.trim());
    const add = freshBullets(highlights, [...published, current]);
    if (!add.length) { toast("All recent highlights were already published"); return; }
    setBullets([...current, ...add]);
  }

  const setAt = (i: number, v: string) => setBullets((bs) => bs.map((b, j) => (j === i ? v : b)));
  const preview: UpdateNote = { id: "p", title, bullets: bullets.filter((b) => b.trim()), status: "draft", published_at: null };

  return (
    <AdminShell title="What's New" description="Write short update notes. Each published note pops up once for every user.">
      {pending.length > 0 && !editId && (
        <section className="panel space-y-2 border-primary/40 p-4">
          <p className="text-sm font-bold">Ready to announce · {pending.length}</p>
          <p className="text-[11px] text-muted-foreground">Key changes shipped since your last published note (small fixes left out).</p>
          <ul className="space-y-1 text-xs">
            {pending.map((b) => { const p = parseBullet(b); return <li key={b}>• {p.text}{p.to && <span className="text-primary"> → {p.to}</span>}</li>; })}
          </ul>
          <Button size="sm" onClick={() => { setTitle((t) => t || "What's new"); setBullets(pending); }}>Load into new note</Button>
        </section>
      )}

      <section className="panel space-y-3 p-4">
        <p className="text-sm font-bold">{editId ? "Edit note" : "New note"}</p>
        <Input placeholder="Title (optional), e.g. Late October updates" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} className="bg-surface-2" />
        <div className="space-y-2">
          {bullets.map((b, i) => {
            const pb = parseBullet(b);
            return (
            <div key={i} className="flex gap-2">
              <div className="min-w-0 flex-1 space-y-1">
                <Input value={pb.text} onChange={(e) => setAt(i, joinBullet(e.target.value, pb.to))} placeholder="Short, user-friendly change" maxLength={140} className="bg-surface-2" />
                <Input value={pb.to ?? ""} onChange={(e) => setAt(i, joinBullet(pb.text, e.target.value))} placeholder="Take me there link (optional), e.g. /history" maxLength={80} className="h-8 bg-surface-2 text-xs" />
              </div>
              <Button size="icon" variant="ghost" aria-label="Remove bullet" onClick={() => setBullets((bs) => (bs.length > 1 ? bs.filter((_, j) => j !== i) : [""]))}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
            );
          })}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => setBullets((bs) => [...bs, ""])}><Plus className="mr-1 h-4 w-4" />Bullet</Button>
          <Button size="sm" variant="outline" onClick={loadHighlights}>Load recent highlights</Button>
        </div>
        <p className="text-[11px] text-muted-foreground">"Load recent highlights" skips anything already in a published note.</p>
        {preview.bullets.length > 0 && <div className="rounded-xl border border-border bg-background p-4"><UpdateCard note={preview} noLinks /></div>}
        <div className="flex gap-2">
          <Button disabled={busy} onClick={() => save("published")}>Publish</Button>
          <Button disabled={busy} variant="outline" onClick={() => save("draft")}>Save draft</Button>
          {editId && <Button variant="ghost" onClick={reset}>Cancel</Button>}
        </div>
      </section>

      <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">All notes</p>
      {notes.length === 0 && <p className="text-sm text-muted-foreground">None yet.</p>}
      {notes.map((n) => (
        <div key={n.id} className="panel space-y-3 p-4">
          <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${n.status === "published" ? "bg-primary/15 text-primary" : "bg-surface-2 text-muted-foreground"}`}>{n.status}</span>
          <UpdateCard note={n} noLinks />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => { setEditId(n.id); setTitle(n.title); setBullets(n.bullets.length ? n.bullets : [""]); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Edit</Button>
            {n.status === "published" && <Button size="sm" variant="outline" onClick={() => setStatus(n, "unpublished")}>Unpublish</Button>}
            {n.status === "unpublished" && <Button size="sm" variant="outline" onClick={() => setStatus(n, "published")}>Republish</Button>}
            <Button size="sm" variant="ghost" onClick={() => remove(n)}>Delete</Button>
          </div>
        </div>
      ))}
    </AdminShell>
  );
}

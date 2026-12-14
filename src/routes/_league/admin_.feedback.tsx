import { adminSetTemporaryPassword } from "@/lib/recovery.functions";
import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { AdminShell } from "@/components/admin/admin-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { closeSupportRequest, listSupportRequests, notifyFeedbackResolved, replyToFeedback, setFeedbackEnabled } from "@/lib/feedback.functions";
import {
  FEEDBACK_CATEGORIES, FEEDBACK_PRIORITIES, FEEDBACK_STATUSES, categoryLabel, statusLabel,
} from "@/lib/feedback";

export const Route = createFileRoute("/_league/admin_/feedback")({
  head: () => ({
    meta: [
      { title: "Feedback inbox — BB Sports Admin" },
      { name: "description", content: "Review and triage user feedback." },
      { property: "og:title", content: "Feedback inbox — BB Sports Admin" },
      { property: "og:description", content: "Review and triage user feedback." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminFeedback,
});

type Row = {
  id: string; user_id: string; category: string; sentiment: string | null; rating: number | null;
  message: string; screenshot_path: string | null; metadata: Record<string, string | null>;
  status: string; priority: string; admin_notes: string; created_at: string;
};
const KEY = ["admin", "feedback"];
const MOOD: Record<string, string> = { positive: "😀", neutral: "😐", frustrated: "😤" };

function AdminFeedback() {
  const { user, isSiteAdmin } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState<string>("new");
  const [cat, setCat] = useState<string>("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  const { data: rows = [] } = useQuery({
    queryKey: KEY, enabled: isSiteAdmin,
    queryFn: async () => {
      const { data, error } = await supabase.from("feedback_submissions").select("*").order("created_at", { ascending: false }).limit(500);
      if (error) throw error;
      return data as unknown as Row[];
    },
  });
  const ids = useMemo(() => [...new Set(rows.map((r) => r.user_id))], [rows]);
  const { data: names = {} } = useQuery({
    queryKey: [...KEY, "names", ids.join(",")], enabled: ids.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("user_id,username,display_name").in("user_id", ids);
      return Object.fromEntries((data ?? []).map((p) => [p.user_id, p.display_name || p.username || "Member"])) as Record<string, string>;
    },
  });
  const { data: enabled = true } = useQuery({
    queryKey: ["site-setting", "feedback_enabled"],
    queryFn: async () => {
      const { data } = await supabase.from("site_settings").select("value").eq("key", "feedback_enabled").maybeSingle();
      return (data?.value as { enabled?: boolean } | null)?.enabled !== false;
    },
  });

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: rows.length };
    for (const r of rows) c[r.status] = (c[r.status] ?? 0) + 1;
    return c;
  }, [rows]);
  const avg = useMemo(() => {
    const r = rows.filter((x) => x.rating);
    return r.length ? (r.reduce((s, x) => s + (x.rating ?? 0), 0) / r.length).toFixed(1) : "—";
  }, [rows]);

  const shown = rows.filter((r) =>
    (tab === "all" || r.status === tab) && (cat === "all" || r.category === cat) &&
    (!q || r.message.toLowerCase().includes(q.toLowerCase()) || (names[r.user_id] ?? "").toLowerCase().includes(q.toLowerCase())));

  async function update(id: string, patch: Partial<Row>) {
    const { error } = await supabase.from("feedback_submissions")
      .update({ ...patch, reviewed_by: user?.id ?? null, reviewed_at: new Date().toISOString() }).eq("id", id);
    if (error) { toast.error(error.message); return; }
    void qc.invalidateQueries({ queryKey: KEY });
  }

  async function toggle(on: boolean) {
    try {
      await setFeedbackEnabled({ data: { enabled: on } });
      toast.success(on ? "Feedback is open" : "Feedback paused");
      void qc.invalidateQueries({ queryKey: ["site-setting", "feedback_enabled"] });
    } catch (e) { toast.error((e as Error).message); }
  }

  return (
    <AdminShell title="Feedback" description="Everything members send from Send feedback. Only site admins can see this.">
      <section className="panel flex items-center justify-between gap-3 p-4">
        <div>
          <p className="text-sm font-bold">Feedback intake</p>
          <p className="text-[11px] text-muted-foreground">{enabled ? "Open — limit 5 per person per hour" : "Paused — members see a notice"}</p>
        </div>
        <Switch checked={enabled} onCheckedChange={toggle} aria-label="Feedback intake" />
      </section>

      <div className="grid grid-cols-4 gap-2">
        {[["Total", rows.length], ["New", counts["new"] ?? 0], ["Open", (counts["under_review"] ?? 0) + (counts["planned"] ?? 0)], ["Avg ★", avg]].map(([l, v]) => (
          <div key={l} className="panel p-3 text-center"><p className="text-lg font-black">{v}</p><p className="text-[10px] uppercase text-muted-foreground">{l}</p></div>
        ))}
      </div>

      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {([...FEEDBACK_STATUSES.map((s) => [s.key, s.label] as const), ["all", "All"] as const] as ReadonlyArray<readonly [string, string]>).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold ${tab === k ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground"}`}>
            {l}{counts[k] ? ` · ${counts[k]}` : ""}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <select value={cat} onChange={(e) => setCat(e.target.value)} className="rounded-md border border-border bg-surface-2 px-2 text-sm">
          <option value="all">All types</option>
          {FEEDBACK_CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
        </select>
        <Input placeholder="Search message or member" value={q} onChange={(e) => setQ(e.target.value)} className="bg-surface-2" />
      </div>

      <LockedOutRequests />

      {shown.length === 0 && <p className="text-sm text-muted-foreground">Nothing here.</p>}
      {shown.map((r) => (
        <FeedbackCard key={r.id} row={r} name={names[r.user_id] ?? "Member"} open={open === r.id}
          onToggle={() => setOpen(open === r.id ? null : r.id)} onUpdate={(p) => update(r.id, p)} />
      ))}
    </AdminShell>
  );
}

function FeedbackCard({ row: r, name, open, onToggle, onUpdate }: {
  row: Row; name: string; open: boolean; onToggle: () => void; onUpdate: (p: Partial<Row>) => void;
}) {
  const [notes, setNotes] = useState(r.admin_notes);
  const { data: shot } = useQuery({
    queryKey: ["admin", "feedback-shot", r.screenshot_path], enabled: open && !!r.screenshot_path,
    queryFn: async () => (await supabase.storage.from("feedback").createSignedUrl(r.screenshot_path!, 3600)).data?.signedUrl ?? null,
  });
  return (
    <div className="panel space-y-2 p-4">
      <button className="w-full text-left" onClick={onToggle}>
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="rounded-full bg-surface-2 px-2 py-0.5 font-bold uppercase">{categoryLabel(r.category)}</span>
          <span className={`rounded-full px-2 py-0.5 font-bold uppercase ${r.status === "new" ? "bg-primary/15 text-primary" : "bg-surface-2 text-muted-foreground"}`}>{statusLabel(r.status)}</span>
          {r.priority !== "medium" && <span className="font-bold uppercase text-destructive">{r.priority}</span>}
          {r.sentiment && <span>{MOOD[r.sentiment]}</span>}
          {r.rating && <span className="text-primary">{"★".repeat(r.rating)}</span>}
          <span className="ml-auto text-muted-foreground">{new Date(r.created_at).toLocaleString()}</span>
        </div>
        <p className="mt-2 text-sm font-semibold">{name}</p>
        <p className={`text-sm text-foreground/90 ${open ? "whitespace-pre-wrap" : "line-clamp-2"}`}>{r.message}</p>
      </button>
      {open && (
        <div className="space-y-3 border-t border-border pt-3">
          <Link to="/admin/people/$userId" params={{ userId: r.user_id }} className="text-xs font-semibold text-primary">Open member →</Link>
          <p className="text-[11px] text-muted-foreground">
            {[r.metadata?.["device"], r.metadata?.["screen"], r.metadata?.["route"]].filter(Boolean).join(" · ") || "No device info"}
          </p>
          {shot && <a href={shot} target="_blank" rel="noreferrer"><img loading="lazy" decoding="async" src={shot} alt="Screenshot" className="max-h-80 rounded-lg border border-border" /></a>}
          <div className="flex flex-wrap gap-2">
            <select value={r.status} onChange={(e) => { onUpdate({ status: e.target.value }); if (e.target.value === "resolved") void notifyFeedbackResolved({ data: { id: r.id } }); }} className="rounded-md border border-border bg-surface-2 px-2 py-1 text-sm">
              {FEEDBACK_STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
            <select value={r.priority} onChange={(e) => onUpdate({ priority: e.target.value })} className="rounded-md border border-border bg-surface-2 px-2 py-1 text-sm capitalize">
              {FEEDBACK_PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
          <FeedbackReply row={r} />
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Private admin notes" rows={2} className="bg-surface-2" />
          {notes !== r.admin_notes && <Button size="sm" onClick={() => onUpdate({ admin_notes: notes })}>Save note</Button>}
        </div>
      )}
    </div>
  );
}

/** Reply to the sender: they get a push and an Activity item. */
function FeedbackReply({ row }: { row: Row }) {
  const qc = useQueryClient();
  const existing = (row as Row & { admin_reply?: string | null }).admin_reply ?? null;
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  async function send() {
    setBusy(true);
    try {
      await replyToFeedback({ data: { id: row.id, reply: text, ...(row.status === "new" ? { status: "under_review" } : {}) } });
      toast.success("Reply sent.");
      setText("");
      void qc.invalidateQueries({ queryKey: KEY });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-1.5 rounded-lg border border-border bg-surface-2/50 p-2.5">
      {existing && <p className="text-[12px]"><span className="font-bold">Your reply:</span> {existing}</p>}
      <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Reply to them (they'll get a notification)" rows={2} className="bg-background" />
      <Button size="sm" disabled={busy || text.trim().length < 2} onClick={() => void send()}>{busy ? "Sending…" : "Send reply"}</Button>
    </div>
  );
}

/** Signed-out "I can't get in" requests, with a one-tap temporary password. */
function LockedOutRequests() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin", "support-requests"], queryFn: () => listSupportRequests() });
  const [temp, setTemp] = useState<Record<string, string>>({});
  const list = q.data?.requests ?? [];
  if (list.length === 0) return null;
  return (
    <section className="panel space-y-2 p-4">
      <p className="text-sm font-bold">Locked out · {list.length}</p>
      {list.map((r) => (
        <div key={r.id} className="space-y-1 border-t border-border pt-2 text-sm">
          <p><b>{r.username}</b> <span className="text-xs text-muted-foreground">· {new Date(r.created_at).toLocaleString()}</span></p>
          <p className="text-xs">Reach them: {r.contact}</p>
          {r.message && <p className="text-xs text-muted-foreground">{r.message}</p>}
          {temp[r.id] && <p className="rounded bg-surface-2 px-2 py-1 font-mono text-xs">Temporary password: {temp[r.id]}</p>}
          <div className="flex gap-2">
            {r.userId ? (
              <Button size="sm" variant="outline" onClick={() => void adminSetTemporaryPassword({ data: { userId: r.userId! } }).then((res) => setTemp((t) => ({ ...t, [r.id]: String((res as { password?: string }).password ?? "") }))).catch((e: Error) => toast.error(e.message))}>Set temporary password</Button>
            ) : (
              <span className="text-xs text-destructive">No account with that username.</span>
            )}
            <Button size="sm" variant="ghost" onClick={() => void closeSupportRequest({ data: { id: r.id } }).then(() => qc.invalidateQueries({ queryKey: ["admin", "support-requests"] }))}>Done</Button>
          </div>
        </div>
      ))}
    </section>
  );
}

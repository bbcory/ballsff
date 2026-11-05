import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Bell } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { LoadingLine } from "@/components/loading";

export type ActivityRow = {
  id: string;
  category: string;
  title: string;
  body: string;
  path: string | null;
  read_at: string | null;
  created_at: string;
};

export function useActivity() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["user-activity", user?.id],
    enabled: Boolean(user),
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("user_notifications")
        .select("id, category, title, body, path, read_at, created_at")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as ActivityRow[];
    },
  });
}

function ago(iso: string) {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h}h` : `${Math.round(h / 24)}d`;
}

/** Every alert you've been sent, pushed or quietly saved, newest first. */
export function ActivitySection() {
  const q = useActivity();
  const qc = useQueryClient();
  const { user } = useAuth();
  const list = q.data ?? [];
  const unread = list.filter((r) => !r.read_at).length;

  async function markAll() {
    await supabase.from("user_notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
    qc.invalidateQueries({ queryKey: ["user-activity", user?.id] });
  }
  async function markOne(id: string) {
    await supabase.from("user_notifications").update({ read_at: new Date().toISOString() }).eq("id", id);
    qc.invalidateQueries({ queryKey: ["user-activity", user?.id] });
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-surface">
      <h2 className="flex items-center gap-2 px-4 py-3 text-xs font-bold uppercase tracking-wider">
        <span className="grid size-7 place-items-center rounded-full bg-primary/15 text-primary"><Bell className="size-3.5" /></span>
        Activity
        {unread > 0 && (
          <button type="button" onClick={markAll} className="ml-auto text-[10px] font-bold normal-case text-primary">
            Mark all read
          </button>
        )}
      </h2>
      {q.isLoading ? (
        <LoadingLine className="px-4 pb-4 text-sm text-muted-foreground">Loading…</LoadingLine>
      ) : list.length === 0 ? (
        <p className="px-4 pb-4 text-sm text-muted-foreground">Alerts you receive will collect here.</p>
      ) : (
        <ul className="max-h-[50vh] divide-y divide-border overflow-y-auto border-t border-border">
          {list.map((r) => (
            <li key={r.id}>
              <Link to={r.path ?? "/"} onClick={() => { if (!r.read_at) void markOne(r.id); }} className="flex gap-3 px-4 py-3">
                <span className={`mt-1.5 size-2 shrink-0 rounded-full ${r.read_at ? "bg-transparent" : "bg-primary"}`} />
                <div className="min-w-0 flex-1">
                  <p className={`truncate text-sm ${r.read_at ? "text-muted-foreground" : "font-semibold"}`}>{r.title}</p>
                  <p className="line-clamp-2 text-xs text-muted-foreground">{r.body}</p>
                </div>
                <span className="shrink-0 text-[10px] text-muted-foreground">{ago(r.created_at)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

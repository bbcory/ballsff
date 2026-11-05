import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Users, UserPlus, UserMinus, Search } from "lucide-react";
import { toast } from "sonner";
import { getCreatorTeam, changeCreatorAccess } from "@/lib/creator.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { LoadingLine } from "@/components/loading";

export function CreatorTeamAccess() {
  const [open, setOpen] = useState(false), [search, setSearch] = useState(""), [term, setTerm] = useState(""), [busy, setBusy] = useState<string | null>(null);
  const client = useQueryClient(), load = useServerFn(getCreatorTeam), change = useServerFn(changeCreatorAccess);
  const q = useQuery({ queryKey: ["admin", "creator-team", term], queryFn: () => load({ data: { search: term } }), enabled: open, staleTime: 0 });
  // Search as you type so names appear without pressing the button.
  useEffect(() => { const v = search.trim(); if (v.length === 1) return; const t = setTimeout(() => setTerm(v), 250); return () => clearTimeout(t); }, [search]);
  async function toggle(id: string, grant: boolean) {
    setBusy(id);
    try { await change({ data: { userId: id, grant } }); await client.invalidateQueries({ queryKey: ["admin", "creator-team"] }); toast.success(grant ? "Creator access granted" : "Creator access removed"); }
    catch { toast.error("Couldn’t change Studio access"); } finally { setBusy(null); }
  }
  return <><Button variant="outline" onClick={() => setOpen(true)}><Users className="h-4 w-4" />Team & access</Button><Sheet open={open} onOpenChange={setOpen}><SheetContent className="overflow-y-auto"><SheetHeader><SheetTitle>Studio team</SheetTitle><SheetDescription>Creators have private rankings and content tools. Only site administrators manage access and approve app-wide rankings.</SheetDescription></SheetHeader><form className="my-5 flex gap-2" onSubmit={(e) => { e.preventDefault(); setTerm(search.trim()); }}><Input aria-label="Find Studio member" placeholder="Start typing a name or @username" value={search} onChange={(e) => setSearch(e.target.value.replace(/^@/, ""))} /><Button type="submit" size="icon" aria-label="Search accounts" disabled={search.trim().length === 1}><Search className="h-4 w-4" /></Button></form>{term && <Button variant="link" onClick={() => { setTerm(""); setSearch(""); }}>Show current team</Button>}{q.isPending && <LoadingLine>Loading team…</LoadingLine>}{q.isError && <p role="alert" className="text-destructive">Couldn’t load team.<Button variant="link" onClick={() => void q.refetch()}>Retry</Button></p>}<div className="divide-y divide-border">{q.data?.map((m) => <div key={m.user_id} className="flex items-center gap-3 py-4"><div className="min-w-0 flex-1"><p className="truncate font-semibold">{m.display_name || m.username}</p><p className="text-sm text-muted-foreground">@{m.username} · {m.studio_role === "admin" ? "Administrator" : m.studio_role === "creator" ? "Creator" : "Member"}</p></div>{m.studio_role !== "admin" && <Button variant={m.studio_role === "creator" ? "outline" : "default"} size="sm" disabled={busy !== null} onClick={() => void toggle(m.user_id, m.studio_role !== "creator")}>{m.studio_role === "creator" ? <UserMinus className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}{busy === m.user_id ? "Saving…" : m.studio_role === "creator" ? "Remove" : "Grant access"}</Button>}</div>)}</div>{q.data?.length === 0 && <p className="py-8 text-muted-foreground">No matching accounts.</p>}</SheetContent></Sheet></>;
}
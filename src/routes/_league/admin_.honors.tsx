import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Search, ChevronRight } from "lucide-react";
import { HONORS } from "@/lib/profile-honors";
import { searchHonorMembers } from "@/lib/profile-honors.functions";
import { useAuth } from "@/lib/auth";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminHonorEditor } from "@/components/honors/admin-honor-editor";
import { HonorMark } from "@/components/honors/honor-mark";
import { ProfileHonors } from "@/components/honors/profile-honors";
import { UserAvatar } from "@/components/league/identity";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/_league/admin_/honors")({
  head: () => ({ meta: [
    { title: "Profile Honors — BB Sports Admin" },
    { name: "description", content: "Personally recognize original members and exceptional contributions with BB Sports profile honors." },
    { property: "og:title", content: "Profile Honors — BB Sports Admin" },
    { property: "og:description", content: "Admin-awarded member recognition, separate from achievements." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }), component: HonorsPage,
});
function HonorsPage() {
  const { ready, isSiteAdmin } = useAuth();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [member, setMember] = useState<{ userId: string; name: string; username: string | null; avatarPath: string | null } | null>(null);
  useEffect(() => { const timer = setTimeout(() => setDebounced(search), 250); return () => clearTimeout(timer); }, [search]);
  const { data: members, error, isLoading } = useQuery({ queryKey: ["admin", "honor-members", debounced], queryFn: () => searchHonorMembers({ data: { search: debounced } }), enabled: ready && isSiteAdmin, staleTime: 30_000 });
  return <AdminShell title="Profile honors">
    {member ? <><Button variant="ghost" size="sm" onClick={() => setMember(null)}>← All members</Button><div className="flex items-center gap-3"><UserAvatar name={member.name} path={member.avatarPath} size={48} /><div className="min-w-0 flex-1"><p className="truncate text-lg font-bold">{member.name}</p><p className="text-xs text-muted-foreground">@{member.username}</p></div><ProfileHonors userId={member.userId} /></div><AdminHonorEditor key={member.userId} userId={member.userId} name={member.name} /></> : <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{HONORS.map(h => <article key={h.key} className="honor-gallery-item rounded-lg border border-border p-4"><div className="flex items-center gap-3"><HonorMark honorKey={h.key} large /><div><h2 className="text-lg font-bold">{h.name}</h2><p className={`honor-label ${h.tone} text-[11px] font-semibold uppercase`}>{h.subtitle}</p></div></div><p className="mt-2 text-sm leading-relaxed">{h.description}</p><p className="mt-2 text-xs leading-relaxed text-muted-foreground">{h.detail}</p></article>)}</div>
      <section className="space-y-3 border-t border-border pt-5"><h2 className="text-base font-bold">Recognize a member</h2><div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="Search members to recognize" placeholder="Search name or username" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" /></div>
      {error && <p className="text-sm text-destructive">Members could not be loaded.</p>}{isLoading && <LoadingLine className="text-sm text-muted-foreground">Loading members…</LoadingLine>}
      <div className="divide-y divide-border">{members?.map(m => <Button key={m.user_id} variant="ghost" className="h-auto w-full justify-start gap-3 rounded-none px-1 py-3" onClick={() => setMember({ userId: m.user_id, name: m.display_name || m.username || "Member", username: m.username, avatarPath: m.avatar_path })}><UserAvatar name={m.display_name || m.username || "Member"} path={m.avatar_path} size={36} /><span className="min-w-0 flex-1 text-left"><span className="block truncate font-semibold">{m.display_name || m.username}</span><span className="block text-xs font-normal text-muted-foreground">@{m.username}{m.created_at ? ` · Joined ${new Date(m.created_at).toLocaleDateString()}` : ""}</span></span><ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" /></Button>)}{members?.length === 0 && <p className="py-4 text-sm text-muted-foreground">No members match that search.</p>}</div></section>
    </>}
  </AdminShell>;
}

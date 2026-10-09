import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Award, Check, LoaderCircle, Minus } from "lucide-react";
import { toast } from "sonner";
import { HONORS, type HonorKey } from "@/lib/profile-honors";
import { changeProfileHonor } from "@/lib/profile-honors.functions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { HonorMark } from "./honor-mark";
import { HonorRow, profileHonorsQuery } from "./profile-honors";

export function AdminHonorEditor({ userId, name }: { userId: string; name: string }) {
  const queryClient = useQueryClient();
  const { data: honors = [], isLoading, error } = useQuery(profileHonorsQuery(userId));
  const change = useServerFn(changeProfileHonor);
  const [key, setKey] = useState<HonorKey>("day-one");
  const [citation, setCitation] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const definition = HONORS.find(h => h.key === key) ?? HONORS[0];
  const owned = honors.find(h => h.key === key);
  async function save(award: boolean) {
    setBusy(true);
    try {
      await change({ data: { userId, key, award, citation } });
      await queryClient.invalidateQueries({ queryKey: ["profile-honors", userId] });
      toast.success(award ? `${definition.name} awarded to ${name}` : `${definition.name} removed`);
      setCitation(""); setConfirmRemove(false);
    } catch (err) { toast.error(err instanceof Error ? err.message : "Could not update this honor."); }
    finally { setBusy(false); }
  }
  return <section className="space-y-4 border-y border-border py-5">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-sm font-bold"><Award className="h-4 w-4 text-primary" />Profile honors</h2><HonorRow honors={honors} /></div>
    {error && <p className="text-sm text-destructive">Could not load honors. Try again before awarding.</p>}
    <div className="flex flex-wrap gap-1.5">{HONORS.map(h => <Button key={h.key} variant={h.key === key ? "secondary" : "ghost"} className="h-auto gap-1.5 px-2 py-1.5 text-xs" onClick={() => { setKey(h.key); setCitation(""); setConfirmRemove(false); }}><HonorMark honorKey={h.key} />{h.name}{honors.some(o => o.key === h.key) && <Check className="h-3 w-3 text-success" />}</Button>)}</div>
    <div className="flex items-center gap-4"><HonorMark honorKey={key} large /><div className="min-w-0"><h3 className="text-lg font-bold">{definition.name}</h3><p className="text-xs text-muted-foreground">{definition.description}</p></div></div>
    <p className="text-xs leading-relaxed text-muted-foreground">{definition.guidance}</p>
    {owned ? <><p className="flex items-center gap-1.5 text-xs text-success"><Check className="h-3.5 w-3.5" />Awarded {new Date(owned.grantedAt).toLocaleDateString()}</p>{owned.citation && <p className="text-sm">{owned.citation}</p>}{confirmRemove ? <div className="space-y-2"><p className="text-sm">Remove {definition.name} from {name}’s profile?</p><div className="flex gap-2"><Button variant="destructive" size="sm" disabled={busy} onClick={() => save(false)}>Remove honor</Button><Button variant="outline" size="sm" disabled={busy} onClick={() => setConfirmRemove(false)}>Cancel</Button></div></div> : <Button size="sm" variant="outline" disabled={busy || isLoading || Boolean(error)} onClick={() => setConfirmRemove(true)}><Minus className="mr-1.5 h-4 w-4" />Remove honor</Button>}</> : <><label htmlFor={`honor-note-${userId}`} className="block text-xs font-semibold">Personal recognition <span className="font-normal text-muted-foreground">· optional, visible on the profile</span></label><Textarea id={`honor-note-${userId}`} value={citation} maxLength={240} onChange={e => setCitation(e.target.value)} placeholder="What made their contribution special?" className="min-h-20" /><div className="flex items-center justify-between"><Button disabled={busy || isLoading || Boolean(error)} onClick={() => save(true)}>{busy ? <LoaderCircle className="mr-1.5 h-4 w-4 animate-spin" /> : <Award className="mr-1.5 h-4 w-4" />}Award {definition.name}</Button><span className="text-xs text-muted-foreground">{citation.length}/240</span></div></>}
  </section>;
}

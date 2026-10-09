import { useState } from "react";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { getProfileHonors } from "@/lib/profile-honors.functions";
import { HONORS, honorDefinition, type ProfileHonor } from "@/lib/profile-honors";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { HonorMark } from "./honor-mark";

export const profileHonorsQuery = (userId: string) => queryOptions({ queryKey: ["profile-honors", userId], queryFn: () => getProfileHonors({ data: { userId } }), staleTime: 30_000 });
export function HonorRow({ honors }: { honors: ProfileHonor[] }) {
  const [selected, setSelected] = useState<ProfileHonor | null>(null);
  const definition = selected ? honorDefinition(selected.key) : null;
  if (!honors.length) return null;
  const sorted = [...honors].sort((a,b) => HONORS.findIndex(h => h.key === a.key) - HONORS.findIndex(h => h.key === b.key));
  return <><span className="inline-flex shrink-0 flex-wrap items-center gap-0.5" aria-label="Profile honors">{sorted.map(h => <Button key={h.key} variant="ghost" size="icon" className="h-8 w-8 rounded-full p-1" title={honorDefinition(h.key)?.name} aria-label={`${honorDefinition(h.key)?.name} profile honor`} onClick={() => setSelected(h)}><HonorMark honorKey={h.key} /></Button>)}</span>
    <Sheet open={Boolean(selected)} onOpenChange={open => { if (!open) setSelected(null); }}><SheetContent side="bottom" className="max-h-[80dvh] overflow-y-auto pb-[max(2rem,var(--safe-bottom))]">
      {selected && definition && <><SheetHeader><SheetTitle>{definition.name}</SheetTitle></SheetHeader><div className="mx-auto mt-5 flex max-w-md flex-col items-center gap-3"><HonorMark honorKey={selected.key} large /><p className={`honor-label ${definition.tone} text-xs font-bold uppercase`}>{definition.subtitle}</p><p className="text-center text-sm leading-relaxed">{definition.description}</p>{selected.citation && <blockquote className="w-full border-l-2 border-primary pl-3 text-sm text-muted-foreground">{selected.citation}</blockquote>}<p className="text-xs text-muted-foreground">Recognized by BB Sports · {new Date(selected.grantedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</p></div></>}
    </SheetContent></Sheet>
  </>;
}
export function ProfileHonors({ userId }: { userId: string | null | undefined }) {
  const { data } = useQuery({ ...profileHonorsQuery(userId ?? ""), enabled: Boolean(userId) });
  return <HonorRow honors={data ?? []} />;
}

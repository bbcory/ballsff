import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ticket } from "lucide-react";
import { toast } from "sonner";

import { Switch } from "@/components/ui/switch";
import { stubHighlights } from "@/components/stubs/stubs-extras";
import { stubResult, type Stub } from "@/lib/stubs";
import { getMemberStubsShowcase, getMyStubsShowcase, setMyStubsShowcase } from "@/lib/stubs-showcase.functions";

/** Privacy page switch: show my attended games on my profile (off by default). */
export function StubsShowcaseToggle() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["stubs-showcase", "me"], queryFn: () => getMyStubsShowcase() });
  const m = useMutation({
    mutationFn: (on: boolean) => setMyStubsShowcase({ data: { on } }),
    onSuccess: (r) => { qc.setQueryData(["stubs-showcase", "me"], r); toast.success(r.on ? "Stubs now show on your profile" : "Stubs hidden from your profile"); },
    onError: () => toast.error("Could not save that setting."),
  });
  return (
    <label className="mt-3 flex min-h-16 items-center justify-between gap-3 rounded-lg border border-border bg-surface-1 px-3">
      <span className="min-w-0">
        <span className="block text-sm font-semibold">Show my Stubs on my profile</span>
        <span className="block text-[11px] text-muted-foreground">Games, stadiums and your record. Notes and photos stay private.</span>
      </span>
      <Switch checked={Boolean(q.data?.on)} disabled={q.isLoading || m.isPending} onCheckedChange={(v) => m.mutate(v)} />
    </label>
  );
}

/** Profile section with a member's attended games, only when they opted in. */
export function MemberStubsShowcase({ userId }: { userId: string }) {
  const q = useQuery({ queryKey: ["stubs-showcase", userId], queryFn: () => getMemberStubsShowcase({ data: { userId } }), staleTime: 300_000 });
  const stubs = (q.data?.stubs ?? []) as unknown as Stub[];
  const h = useMemo(() => stubHighlights(stubs), [stubs]);
  if (!q.data?.on || !stubs.length) return null;
  let w = 0, l = 0, t = 0;
  for (const s of stubs) { const r = stubResult(s); if (r === "W") w++; else if (r === "L") l++; else if (r === "T") t++; }
  const tiles = [
    { label: "Games", value: String(stubs.length) },
    { label: "Stadiums", value: String(h.venues) },
    { label: "Record", value: `${w}-${l}${t ? `-${t}` : ""}` },
  ];
  return (
    <section className="panel p-4">
      <h2 className="mb-3 flex items-center gap-1.5 text-sm uppercase text-muted-foreground"><Ticket className="h-4 w-4" /> Stubs</h2>
      <div className="grid grid-cols-3 gap-1.5">
        {tiles.map((x) => (
          <div key={x.label} className="rounded-lg bg-surface-2 px-2 py-2 text-center">
            <p className="num font-display text-lg leading-none">{x.value}</p>
            <p className="mt-1 text-[9px] uppercase tracking-widest text-muted-foreground">{x.label}</p>
          </div>
        ))}
      </div>
      {h.fav && <p className="mt-2 text-xs text-muted-foreground">Rooting for {h.fav.name}: {h.fav.w}-{h.fav.l}{h.fav.t ? `-${h.fav.t}` : ""}</p>}
      <ul className="mt-2 divide-y divide-border">
        {stubs.slice(0, 5).map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-2 py-1.5 text-xs">
            <span className="min-w-0 truncate">{s.away_code || s.away_team} at {s.home_code || s.home_team}</span>
            <span className="num shrink-0 text-muted-foreground">{s.away_score ?? "–"}-{s.home_score ?? "–"} · {s.game_date}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

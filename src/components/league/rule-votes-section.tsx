import { askConfirm } from "@/components/confirm-host";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Vote, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { THRESHOLD_LABEL, type RuleThreshold } from "@/lib/rule-vote";
import { cancelRuleProposal, castRuleVote, listRuleVotes, proposeRule } from "@/lib/rule-votes.functions";

function timeLeft(iso: string) {
  const ms = Date.parse(iso) - Date.now();
  if (ms <= 0) return "closing now";
  const h = Math.round(ms / 3_600_000);
  return h >= 48 ? `${Math.round(h / 24)} days left` : h >= 1 ? `${h}h left` : "under an hour left";
}

/** Rules page: propose a rule change, vote on open ones, see recent results. */
export function RuleVotesSection({ leagueId }: { leagueId: string | null }) {
  const qc = useQueryClient();
  const list = useServerFn(listRuleVotes);
  const propose = useServerFn(proposeRule);
  const vote = useServerFn(castRuleVote);
  const cancel = useServerFn(cancelRuleProposal);
  const key = ["rule-votes", leagueId];
  const q = useQuery({ queryKey: key, queryFn: () => list({ data: { leagueId: leagueId! } }), enabled: Boolean(leagueId) });
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [threshold, setThreshold] = useState<RuleThreshold>("majority");
  const [days, setDays] = useState(3);
  const [busy, setBusy] = useState(false);
  const [changeKey, setChangeKey] = useState("");
  const [changeValue, setChangeValue] = useState("");

  async function run(fn: () => Promise<unknown>, done?: string) {
    setBusy(true);
    try {
      await fn();
      if (done) toast.success(done);
      await qc.invalidateQueries({ queryKey: key });
      void qc.invalidateQueries({ queryKey: ["league"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  if (!leagueId || !q.data) return null;
  const openVotes = q.data.proposals.filter((p) => p.status === "open");
  const recent = q.data.proposals.filter((p) => p.status === "passed" || p.status === "failed").slice(0, 5);

  return (
    <section className="panel mb-4 p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-muted-foreground"><Vote className="h-4 w-4" />League votes</h2>
        {!open && <Button size="sm" variant="outline" onClick={() => setOpen(true)}>Propose a rule</Button>}
      </div>

      {open && (
        <div className="mt-3 space-y-2 rounded-md border border-border p-3">
          <Input value={title} maxLength={120} placeholder="Rule title, e.g. Add a point per first down" onChange={(e) => setTitle(e.target.value)} />
          <textarea value={details} maxLength={2000} rows={3} placeholder="Details (optional): what changes and when it starts" onChange={(e) => setDetails(e.target.value)} className="w-full rounded-md border border-border bg-surface-2 p-2 text-sm" />
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[11px] text-muted-foreground">Needs
              <select value={threshold} onChange={(e) => setThreshold(e.target.value as RuleThreshold)} className="mt-1 h-10 w-full rounded-md border border-border bg-surface-2 px-2 text-sm text-foreground">
                <option value="majority">{THRESHOLD_LABEL.majority}</option>
                <option value="two_thirds">{THRESHOLD_LABEL.two_thirds}</option>
              </select>
            </label>
            <label className="text-[11px] text-muted-foreground">Voting lasts
              <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="mt-1 h-10 w-full rounded-md border border-border bg-surface-2 px-2 text-sm text-foreground">
                {[1, 2, 3, 5, 7].map((d) => <option key={d} value={d}>{d} day{d > 1 ? "s" : ""}</option>)}
              </select>
            </label>
          </div>
          {(q.data.menu ?? []).length > 0 && (
            <div className="space-y-2 rounded-md bg-surface-2 p-2">
              <label className="block text-[11px] text-muted-foreground">Change a setting if it passes (optional)
                <select value={changeKey} onChange={(e) => { setChangeKey(e.target.value); setChangeValue(""); }} className="mt-1 h-10 w-full rounded-md border border-border bg-card px-2 text-sm text-foreground">
                  <option value="">No setting: just add the rule</option>
                  {(q.data.menu ?? []).map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
                </select>
              </label>
              {changeKey && (() => {
                const m = (q.data.menu ?? []).find((x) => x.key === changeKey);
                if (!m) return null;
                return (
                  <label className="block text-[11px] text-muted-foreground">Change it to (now: {m.options.find((o) => o.value === m.current)?.label ?? m.current})
                    <select value={changeValue} onChange={(e) => setChangeValue(e.target.value)} className="mt-1 h-10 w-full rounded-md border border-border bg-card px-2 text-sm text-foreground">
                      <option value="">Pick one</option>
                      {m.options.filter((o) => o.value !== m.current).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                  </label>
                );
              })()}
            </div>
          )}
          <p className="text-[11px] text-muted-foreground">Everyone in the league gets one vote, and you start with a yes. At least half the league has to vote. If it passes, it's added to the rulebook{changeKey && changeValue ? " and the setting changes by itself right then" : ". If you picked a setting above it changes by itself; anything else the commissioner sets by hand"}.</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={busy || title.trim().length < 3 || Boolean(changeKey && !changeValue)} onClick={() => void run(async () => {
              await propose({ data: { leagueId, title, details, threshold, days, change: changeKey && changeValue ? { key: changeKey, value: changeValue } : null } });
              setOpen(false); setTitle(""); setDetails(""); setChangeKey(""); setChangeValue("");
            }, "Vote started")}>Start vote</Button>
          </div>
        </div>
      )}

      {openVotes.length === 0 && !open && <p className="mt-2 text-xs text-muted-foreground">No open votes. Want to change something? Propose it and let the league decide.</p>}

      <div className="mt-3 space-y-3">
        {openVotes.map((p) => (
          <article key={p.id} className="rounded-md border border-border p-3">
            <p className="text-sm font-bold">{p.title}</p>
            {p.details && <p className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">{p.details}</p>}
            {p.change && <p className="mt-1.5 rounded-md border border-primary/40 bg-primary/10 px-2 py-1.5 text-[11px] font-semibold text-foreground">If this passes, the setting changes by itself: {p.change}</p>}
            <p className="mt-1 text-[11px] text-muted-foreground">Proposed by {p.proposedBy} · {THRESHOLD_LABEL[p.threshold]} · {timeLeft(p.closesAt)} · {p.yes.length + p.no.length} of {q.data!.eligible} voted</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Button variant={p.myVote === true ? "default" : "outline"} disabled={busy} onClick={() => void run(() => vote({ data: { proposalId: p.id, vote: true } }))}><Check className="mr-1 h-4 w-4" />Yes ({p.yes.length})</Button>
              <Button variant={p.myVote === false ? "default" : "outline"} disabled={busy} onClick={() => void run(() => vote({ data: { proposalId: p.id, vote: false } }))}><X className="mr-1 h-4 w-4" />No ({p.no.length})</Button>
            </div>
            {(p.yes.length > 0 || p.no.length > 0) && (
              <p className="mt-2 text-[11px] text-muted-foreground">{p.yes.length > 0 && <>Yes: {p.yes.join(", ")}. </>}{p.no.length > 0 && <>No: {p.no.join(", ")}.</>}</p>
            )}
            {p.canCancel && <button type="button" className="mt-1 text-[11px] text-muted-foreground underline" disabled={busy} onClick={async () => { if (await askConfirm({ title: "Cancel this vote?", description: "Votes already cast are thrown out.", confirmLabel: "Cancel vote", cancelLabel: "Keep it", destructive: true })) void run(() => cancel({ data: { proposalId: p.id } }), "Vote cancelled"); }}>Cancel vote</button>}
          </article>
        ))}
      </div>

      {recent.length > 0 && (
        <div className="mt-3 border-t border-border pt-3">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Recent results</p>
          {recent.map((p) => (
            <p key={p.id} className="text-xs"><span className={p.status === "passed" ? "font-semibold text-success" : "font-semibold text-destructive"}>{p.status === "passed" ? "Passed" : "Failed"}</span> {p.title} ({p.yes.length}–{p.no.length})</p>
          ))}
        </div>
      )}
    </section>
  );
}

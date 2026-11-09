/** Invite friends: your personal link, what you both get, and who's joined. */
import { useQuery } from "@tanstack/react-query";
import { Check, Copy, Gift, Share2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { APP_CONFIG } from "@/lib/app-config";
import { useAuth } from "@/lib/auth";
import { inviteSummaryQuery } from "@/lib/growth.functions";

export function InviteFriendsCard({ className = "" }: { className?: string }) {
  const { user, ready } = useAuth();
  const q = useQuery({ ...inviteSummaryQuery(), enabled: ready && !!user });
  const d = q.data;
  if (!d?.username) return null;
  const link = `${APP_CONFIG.websiteUrl}/?ref=${encodeURIComponent(d.username)}`;
  const rewarded = d.friends.filter((f) => f.rewarded).length;
  const share = async () => {
    const text = `Come play on BB Sports with me — fantasy, live scores, cards and brackets. Use my link and we both get ${d.reward} BB Points.`;
    try {
      if (navigator.share) { await navigator.share({ title: "BB Sports", text, url: link }); return; }
    } catch { return; }
    await copy();
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); toast.success("Link copied"); } catch { toast.error("Couldn't copy the link."); }
  };
  return (
    <section className={`panel p-3 ${className}`}>
      <div className="flex items-center gap-2">
        <Gift className="h-5 w-5 text-primary" />
        <p className="flex-1 text-[14px] font-bold">Invite friends</p>
        {rewarded > 0 && <span className="text-[11px] font-semibold text-muted-foreground">{rewarded} joined</span>}
      </div>
      <p className="mt-1 text-[12px] text-muted-foreground">When a friend signs up with your link and checks in on 3 different days, you both get {d.reward} BB Points, and you get a bonus pack. Up to {d.maxRewards} friends.</p>
      <div className="mt-2 flex items-center gap-2 rounded-lg bg-surface-2 px-2.5 py-2">
        <span className="min-w-0 flex-1 truncate font-mono text-[11px]">{link.replace(/^https?:\/\//, "")}</span>
        <button type="button" onClick={() => void copy()} aria-label="Copy link" className="text-muted-foreground"><Copy className="h-4 w-4" /></button>
      </div>
      <Button className="mt-2 h-10 w-full" onClick={() => void share()}><Share2 className="mr-1.5 h-4 w-4" />Share my link</Button>
      {d.friends.length > 0 && (
        <ul className="mt-2 space-y-1">
          {d.friends.slice(0, 6).map((f, i) => (
            <li key={i} className="flex items-center gap-2 text-[12px]">
              <span className="min-w-0 flex-1 truncate">{f.name}</span>
              {f.rewarded ? <span className="inline-flex items-center gap-1 text-success"><Check className="h-3.5 w-3.5" />Paid</span> : <span className="text-muted-foreground">Needs 3 check-ins</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

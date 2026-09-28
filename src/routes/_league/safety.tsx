import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Ban, Flag, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/league/page-header";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useBlockedUsers } from "@/lib/moderation";
import { myAccountState, updateMyProfile } from "@/lib/profile.functions";
import { SUPPORT_EMAIL } from "@/lib/app-config";
import { usePredictEnabled } from "@/lib/predict-flag";

export const Route = createFileRoute("/_league/safety")({
  head: () => ({
    meta: [
      { title: "Safety & Privacy — BB Sports" },
      {
        name: "description",
        content:
          "Block members, review reported chat messages and choose what other people can see about you.",
      },
      { property: "og:title", content: "Safety & Privacy — BB Sports" },
      {
        property: "og:description",
        content: "Blocking, reporting and privacy controls for your BB Sports account.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SafetyPage,
});

type ReportRow = {
  id: string;
  reason: string;
  note: string | null;
  status: string;
  created_at: string;
  body_snapshot: string | null;
  reported_user_id: string | null;
};

function SafetyPage() {
  const predictEnabled = usePredictEnabled();
  const qc = useQueryClient();
  const blocking = useBlockedUsers();
  const loadState = useServerFn(myAccountState);
  const saveProfile = useServerFn(updateMyProfile);
  const [saving, setSaving] = useState(false);

  const account = useQuery({
    queryKey: ["account-state", "safety"],
    queryFn: () => loadState({}),
  });

  const blockedIds = Array.from(blocking.blocked);
  const names = useQuery({
    queryKey: ["blocked-names", blockedIds.join(",")],
    enabled: blockedIds.length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("user_id, display_name, username")
        .in("user_id", blockedIds);
      return data ?? [];
    },
  });

  const reports = useQuery({
    queryKey: ["content-reports"],
    staleTime: 30_000,
    queryFn: async () => {
      const { data } = await supabase
        .from("content_reports")
        .select("id, reason, note, status, created_at, body_snapshot, reported_user_id")
        .order("created_at", { ascending: false })
        .limit(50);
      return (data ?? []) as ReportRow[];
    },
  });

  const setFlag = async (patch: {
    hideProfileDetails?: boolean;
    hidePublicPicks?: boolean;
    allowMessagesFrom?: "friends" | "anyone";
  }) => {
    setSaving(true);
    try {
      await saveProfile({ data: patch });
      await qc.invalidateQueries({ queryKey: ["account-state"] });
      toast.success("Saved");
    } catch {
      toast.error("Couldn't save that.");
    }
    setSaving(false);
  };

  const resolve = async (id: string) => {
    const { error } = await supabase
      .from("content_reports")
      .update({ status: "resolved", resolved_at: new Date().toISOString() })
      .eq("id", id);
    if (error) toast.error("Only commissioners can close reports.");
    else {
      toast.success("Report closed");
      void reports.refetch();
    }
  };

  return (
    <div className="space-y-4 pb-6">
      <PageHeader title="Safety & Privacy" description="Blocking, reporting and what others see" />

      <section className="rounded-2xl border border-border bg-surface-1 p-4">
        <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide">
          <ShieldCheck className="h-4 w-4 text-primary" /> Privacy
        </h2>
        <Toggle
          label="Hide my bio, location and favorite team"
          hint="Only people in your leagues can see them."
          checked={Boolean(account.data?.hideProfileDetails)}
          disabled={saving}
          onChange={(v) => void setFlag({ hideProfileDetails: v })}
        />
        {predictEnabled ? (
          <Toggle
            label="Keep my picks off public leaderboards"
            hint="Your picks still count — your name just isn't listed."
            checked={Boolean(account.data?.hidePublicPicks)}
            disabled={saving}
            onChange={(v) => void setFlag({ hidePublicPicks: v })}
          />
        ) : null}
        <Toggle
          label="Let anyone message me"
          hint="Off means only friends can start a conversation with you."
          checked={account.data?.allowMessagesFrom === "anyone"}
          disabled={saving}
          onChange={(v) => void setFlag({ allowMessagesFrom: v ? "anyone" : "friends" })}
        />
      </section>

      <section className="rounded-2xl border border-border bg-surface-1 p-4">
        <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide">
          <Ban className="h-4 w-4 text-primary" /> Blocked accounts
        </h2>
        {blockedIds.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            You haven't blocked anyone. Tap any message in chat to report or block the sender.
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {blockedIds.map((id) => {
              const p = (names.data ?? []).find((r) => r.user_id === id);
              return (
                <li key={id} className="flex items-center justify-between gap-3">
                  <span className="text-sm">{p?.display_name ?? p?.username ?? "Member"}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => blocking.unblock.mutate(id)}
                  >
                    Unblock
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-border bg-surface-1 p-4">
        <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide">
          <Flag className="h-4 w-4 text-primary" /> Reports
        </h2>
        {(reports.data ?? []).length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Nothing reported. Keep it clean.</p>
        ) : (
          <ul className="mt-2 space-y-3">
            {(reports.data ?? []).map((r) => (
              <li key={r.id} className="rounded-xl border border-border bg-surface-2 p-3">
                <p className="text-sm font-semibold">{r.reason}</p>
                {r.body_snapshot && (
                  <p className="mt-1 line-clamp-3 text-xs text-muted-foreground">"{r.body_snapshot}"</p>
                )}
                {r.note && <p className="mt-1 text-xs text-muted-foreground">{r.note}</p>}
                <div className="mt-2 flex items-center justify-between">
                  <span className="text-[11px] uppercase tracking-wide text-muted-foreground">
                    {r.status} · {new Date(r.created_at).toLocaleDateString()}
                  </span>
                  {r.status === "open" && (
                    <Button size="sm" variant="outline" onClick={() => void resolve(r.id)}>
                      Mark handled
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-border bg-surface-1 p-4">
        <h2 className="text-sm font-bold uppercase tracking-wide">Report a problem</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Something serious, or a person to remove? Email{" "}
          <a className="underline" href={`mailto:${SUPPORT_EMAIL}`}>
            {SUPPORT_EMAIL}
          </a>
          . We answer reports within 24 hours.
        </p>
      </section>
    </div>
  );
}

function Toggle({
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="mt-3 flex items-start gap-3">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-5 w-5 shrink-0 rounded border-border bg-surface-2 accent-[hsl(var(--primary))]"
      />
      <span>
        <span className="block text-sm">{label}</span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
    </label>
  );
}

import { useState } from "react";
import { rememberHere } from "@/lib/growth";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ImagePlus, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { useKept } from "@/lib/typed";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { LegalShell } from "./privacy";
import { myFeedback } from "@/lib/feedback.functions";
import {
  FEEDBACK_CATEGORIES, FEEDBACK_MAX, deviceLabel, statusLabel, validFeedback, type FeedbackCategory,
} from "@/lib/feedback";

export const Route = createFileRoute("/feedback")({
  validateSearch: (s: Record<string, unknown>) => ({ from: typeof s["from"] === "string" ? s["from"] : undefined }),
  head: () => ({
    meta: [
      { title: "Send feedback | BB Sports" },
      { name: "description", content: "Report a bug, suggest an idea or rate your BB Sports experience." },
      { property: "og:title", content: "Send feedback | BB Sports" },
      { property: "og:description", content: "Tell the BB Sports team what's working and what isn't." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FeedbackPage,
});

const MOODS = [
  { key: "positive", label: "😀 Loving it" },
  { key: "neutral", label: "😐 It's okay" },
  { key: "frustrated", label: "😤 Frustrated" },
] as const;

const UNSENT = { category: "bug" as FeedbackCategory, mood: null as string | null, rating: null as number | null, message: "" };

function FeedbackPage() {
  const { user, ready } = useAuth();
  const { from } = Route.useSearch();
  const router = useRouter();
  // (Kept on this phone until it's sent: leave and come back and it's still here. The screenshot isn't.)
  const [typed, setTyped] = useKept(user?.id, "feedback", UNSENT);
  const { category, mood, rating, message } = typed;
  const setCategory = (category: FeedbackCategory) => setTyped((t) => ({ ...t, category }));
  const setMood = (mood: string | null) => setTyped((t) => ({ ...t, mood }));
  const setRating = (rating: number | null) => setTyped((t) => ({ ...t, rating }));
  const setMessage = (message: string) => setTyped((t) => ({ ...t, message }));
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const { data: enabled = true } = useQuery({
    queryKey: ["site-setting", "feedback_enabled"],
    queryFn: async () => {
      const { data } = await supabase.from("site_settings").select("value").eq("key", "feedback_enabled").maybeSingle();
      return (data?.value as { enabled?: boolean } | null)?.enabled !== false;
    },
  });

  const hint = FEEDBACK_CATEGORIES.find((c) => c.key === category)?.hint;
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";

  async function submit() {
    if (!user || !validFeedback(message)) return;
    setBusy(true);
    let screenshot_path: string | null = null;
    if (file) {
      const ext = file.name.split(".").pop()?.toLowerCase() || "png";
      const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("feedback").upload(path, file, { contentType: file.type });
      if (error) { setBusy(false); toast.error("Couldn't upload the screenshot"); return; }
      screenshot_path = path;
    }
    const { error } = await supabase.from("feedback_submissions").insert({
      user_id: user.id, category, sentiment: mood, rating, message: message.trim(), screenshot_path,
      metadata: {
        route: from ?? null, device: deviceLabel(ua), user_agent: ua.slice(0, 300),
        screen: `${window.innerWidth}x${window.innerHeight}`,
      },
    });
    setBusy(false);
    if (error) { toast.error(error.message.includes("paused") || error.message.includes("lot of feedback") ? error.message : "Couldn't send. Try again."); return; }
    setTyped(UNSENT);
    setSent(true);
    toast.success("Thanks! Your feedback was sent.");
  }

  if (sent) {
    return (
      <LegalShell title="Thanks!">
        <p>Your feedback went straight to the BB Sports team. We read every one.</p>
        <div className="mt-4 flex gap-2">
          <Button onClick={() => router.history.back()}>Go back</Button>
          <Button variant="outline" onClick={() => { setSent(false); setFile(null); }}>Send another</Button>
        </div>
      </LegalShell>
    );
  }

  return (
    <LegalShell title="Send feedback">
      {!enabled && <p className="rounded-lg border border-border bg-surface-2 p-3 text-sm">Feedback is paused right now. Check back soon, or email us from the Support page.</p>}
      {ready && !user && <p>Please <Link to="/login" onClick={rememberHere}>sign in</Link> to send feedback.</p>}
      {user && <MyFeedback />}
      {user && enabled && (
        <div className="not-prose space-y-5">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">What's it about?</p>
            <div className="flex flex-wrap gap-2">
              {FEEDBACK_CATEGORIES.map((c) => (
                <button key={c.key} type="button" onClick={() => setCategory(c.key)}
                  className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${category === c.key ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground"}`}>
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">How's the app treating you? (optional)</p>
            <div className="mb-3 flex gap-1" role="radiogroup" aria-label="Rating">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" aria-label={`${n} stars`} onClick={() => setRating(rating === n ? null : n)}
                  className={`text-2xl leading-none ${rating && n <= rating ? "text-primary" : "text-muted-foreground/40"}`}>★</button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {MOODS.map((m) => (
                <button key={m.key} type="button" onClick={() => setMood(mood === m.key ? null : m.key)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold ${mood === m.key ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground"}`}>
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <Textarea value={message} onChange={(e) => setMessage(e.target.value.slice(0, FEEDBACK_MAX))} placeholder={hint} rows={6} className="bg-surface-2" />
            <p className="mt-1 text-right text-[11px] text-muted-foreground">{message.length}/{FEEDBACK_MAX}</p>
          </div>

          <div>
            {file ? (
              <div className="flex items-center gap-2 text-sm">
                <span className="truncate">{file.name}</span>
                <Button size="icon" variant="ghost" aria-label="Remove screenshot" onClick={() => setFile(null)}><X className="h-4 w-4" /></Button>
              </div>
            ) : (
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-border px-3 py-2 text-sm text-muted-foreground">
                <ImagePlus className="h-4 w-4" /> Add a screenshot (optional)
                <input type="file" accept="image/*" className="hidden" onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f && f.size > 5 * 1024 * 1024) { toast.error("Screenshot must be under 5 MB"); return; }
                  setFile(f ?? null);
                }} />
              </label>
            )}
          </div>

          <p className="rounded-lg bg-surface-2 px-3 py-2 text-[11px] text-muted-foreground">
            We'll include: {deviceLabel(ua)}{from ? ` · ${from}` : ""}. This helps us find bugs faster.
          </p>

          <Button className="w-full" disabled={busy || !validFeedback(message)} onClick={submit}>
            {busy ? "Sending…" : "Send feedback"}
          </Button>
        </div>
      )}
    </LegalShell>
  );
}

/** What you've sent before, with replies. */
function MyFeedback() {
  const q = useQuery({ queryKey: ["my-feedback"], queryFn: () => myFeedback() });
  const items = q.data?.items ?? [];
  if (items.length === 0) return null;
  return (
    <div className="not-prose mb-5 space-y-2 rounded-xl border border-border p-3">
      <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Your recent feedback</p>
      {items.map((f) => (
        <div key={f.id} className="border-t border-border pt-2 text-sm first:border-0 first:pt-0">
          <p className="line-clamp-2">{f.message}</p>
          <p className="text-[11px] text-muted-foreground">{new Date(f.created_at).toLocaleDateString()} · {statusLabel(f.status)}</p>
          {f.admin_reply && <p className="mt-1 rounded-lg bg-primary/10 p-2 text-[13px]"><b>Reply:</b> {f.admin_reply}</p>}
        </div>
      ))}
    </div>
  );
}

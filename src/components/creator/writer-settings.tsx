import { useEffect, useState } from "react";
import { PenLine } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { WRITER_TONES, type WriterProfile, type WriterTone } from "./graphic-summary";

const lines = (t: string) => t.split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 10).map((s) => s.slice(0, 80));
const words = (t: string) => t.split(",").map((s) => s.trim()).filter((s) => s.length >= 2).slice(0, 20).map((s) => s.slice(0, 40));

/** The account's writing style for drafted takes: tone, own phrases, never-use words. */
export function WriterSettings({ profile, available, onSave }: { profile: WriterProfile; available: boolean; onSave: (p: WriterProfile) => Promise<void> }) {
  const [tone, setTone] = useState<WriterTone>(profile.tone), [phrases, setPhrases] = useState(profile.phrases.join("\n")), [banned, setBanned] = useState(profile.banned.join(", ")), [busy, setBusy] = useState(false);
  useEffect(() => { setTone(profile.tone); setPhrases(profile.phrases.join("\n")); setBanned(profile.banned.join(", ")); }, [profile.tone, profile.phrases.join("\n"), profile.banned.join(",")]);
  async function save() {
    setBusy(true);
    try { await onSave({ tone, phrases: lines(phrases), banned: words(banned) }); toast.success("Writing style saved. New takes will use it."); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Couldn't save your writing style"); }
    finally { setBusy(false); }
  }
  return <details className="rounded-md border border-border bg-surface px-3 py-2">
    <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold"><PenLine className="h-4 w-4 text-dynasty" />Writing style <span className="ml-auto text-xs font-normal text-muted-foreground">{WRITER_TONES.find((t) => t.key === profile.tone)?.label}</span></summary>
    <div className="mt-3 space-y-3">
      <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Tone">{WRITER_TONES.map((t) => <Button key={t.key} size="sm" role="radio" aria-checked={tone === t.key} variant={tone === t.key ? "secondary" : "outline"} className="h-auto flex-col items-start whitespace-normal py-2 text-left" onClick={() => setTone(t.key)}><span className="text-xs font-semibold">{t.label}</span><span className="text-[11px] font-normal text-muted-foreground">“{t.example}”</span></Button>)}</div>
      <label className="block space-y-1 text-xs text-muted-foreground">Your phrases (one per line, up to 10)
        <textarea aria-label="Your phrases" value={phrases} onChange={(e) => setPhrases(e.target.value)} placeholder={"Book it\nI'm all in"} className="min-h-16 w-full rounded-md border border-border bg-background p-2 text-sm text-foreground" />
      </label>
      <label className="block space-y-1 text-xs text-muted-foreground">Never use (comma separated)
        <Input aria-label="Words to never use" value={banned} onChange={(e) => setBanned(e.target.value)} placeholder="smash, elite" />
      </label>
      {!available && <p className="text-[11px] text-muted-foreground">Style saving turns on after the next Publish.</p>}
      <Button size="sm" disabled={busy || !available} onClick={() => void save()}>{busy ? "Saving…" : "Save writing style"}</Button>
    </div>
  </details>;
}

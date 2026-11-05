import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { updateMyProfile } from "@/lib/profile.functions";
import { savedAppearance } from "@/lib/appearance";
import { PREMIUM_GROUNDS, PREMIUM_THEMES, premiumGround, premiumTheme } from "@/lib/design";

/**
 * Premium appearance: 5 metal themes, 3 backgrounds, density. Saves into the
 * same profile fields as the classic editor, so a theme picked here maps back
 * to a matching classic trim if the app is ever switched to classic.
 */
export function PremiumAppearanceEditor() {
  const { profile, refresh } = useAuth();
  const save = useServerFn(updateMyProfile);
  const original = savedAppearance(profile);
  const [theme, setTheme] = useState(() => premiumTheme(original.profileAccent));
  const [ground, setGround] = useState(() => premiumGround(original.profileBackground));
  const [density, setDensity] = useState(original.displayDensity);
  const [busy, setBusy] = useState(false);
  const dirty = theme !== premiumTheme(original.profileAccent) || ground !== premiumGround(original.profileBackground) || density !== original.displayDensity;
  const t = PREMIUM_THEMES.find((x) => x.id === theme)!;
  const g = PREMIUM_GROUNDS.find((x) => x.id === ground)!;

  async function saveChoice() {
    setBusy(true);
    try {
      await save({ data: { profileAccent: t.accent, profileBackground: g.background, displayDensity: density } });
      await refresh();
      toast.success("Appearance saved.");
    } catch {
      toast.error("Could not save your appearance. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const metal = (stops: readonly string[]) => `linear-gradient(135deg, ${stops[0]} 0%, ${stops[1]} 46%, ${stops[2]} 100%)`;

  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-2xl border border-border p-4" style={{ background: g.swatch }}>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: t.stops[1] }}>Preview</p>
        <div className="mt-2 flex items-center justify-between">
          <div><p className="font-display text-3xl leading-none">128.4</p><p className="text-[11px] text-muted-foreground">Your team</p></div>
          <span className="font-display text-sm text-muted-foreground">VS</span>
          <div className="text-right"><p className="font-display text-3xl leading-none text-muted-foreground">112.9</p><p className="text-[11px] text-muted-foreground">Opponent</p></div>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full w-3/5" style={{ background: metal(t.stops) }} /></div>
        <div className="mt-3 flex gap-2">
          <span className="flex h-9 flex-1 items-center justify-center rounded-xl text-xs font-extrabold" style={{ background: metal(t.stops), color: "#120d04" }}>Set lineup</span>
          <span className="flex h-9 flex-1 items-center justify-center rounded-xl border text-xs font-bold" style={{ borderColor: `${t.stops[1]}66`, color: t.stops[0] }}>Matchup</span>
        </div>
      </div>

      <section>
        <h2 className="mb-3 text-base">Theme</h2>
        <div className="grid grid-cols-2 gap-2">
          {PREMIUM_THEMES.map((x) => (
            <button key={x.id} type="button" aria-pressed={theme === x.id} disabled={busy} onClick={() => setTheme(x.id)}
              className={`relative flex flex-col gap-2 rounded-2xl border bg-card p-3 text-left ${theme === x.id ? "border-primary ring-2 ring-primary/30" : "border-border"}`}>
              <span className="h-11 rounded-xl" style={{ background: metal(x.stops), boxShadow: "inset 0 1px 0 rgba(255,255,255,.5), inset 0 -10px 20px rgba(0,0,0,.25)" }} />
              <span><span className="block text-sm font-bold">{x.name}</span><span className="block text-[11px] text-muted-foreground">{x.blurb}</span></span>
              {theme === x.id && <Check className="absolute right-3 top-3 h-4 w-4 text-primary" />}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-base">Background</h2>
        <div className="grid grid-cols-3 gap-2">
          {PREMIUM_GROUNDS.map((x) => (
            <button key={x.id} type="button" aria-pressed={ground === x.id} disabled={busy} onClick={() => setGround(x.id)}
              className={`flex flex-col gap-2 rounded-xl border bg-card p-2 ${ground === x.id ? "border-primary" : "border-border"}`}>
              <span className="h-10 rounded-lg border border-border" style={{ background: x.swatch }} />
              <span className="text-xs font-semibold">{x.name}</span>
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-base">Spacing</h2>
        <div className="grid grid-cols-2 gap-2">
          {(["compact", "comfortable"] as const).map((d) => (
            <Button key={d} variant={density === d ? "default" : "outline"} aria-pressed={density === d} disabled={busy} className="capitalize" onClick={() => setDensity(d)}>{d}</Button>
          ))}
        </div>
      </section>

      <div className="sticky bottom-0 flex gap-2 border-t border-border bg-background py-3 pb-[max(0.75rem,var(--safe-bottom))]">
        <Button variant="outline" disabled={!dirty || busy} onClick={() => { setTheme(premiumTheme(original.profileAccent)); setGround(premiumGround(original.profileBackground)); setDensity(original.displayDensity); }}>Cancel</Button>
        <Button className="flex-1" disabled={!dirty || busy} onClick={() => void saveChoice()}>
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}{busy ? "Saving…" : "Save appearance"}
        </Button>
      </div>
    </div>
  );
}

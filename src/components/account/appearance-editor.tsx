import { useState } from "react";
import { Check, Loader2, RotateCcw } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { useAuth } from "@/lib/auth";
import { updateMyProfile } from "@/lib/profile.functions";
import { setMyDesign, useDesignChoice, useDesignMode } from "@/components/design-mode";
import { PremiumAppearanceEditor } from "./premium-appearance-editor";
import { APPEARANCE_PRESETS, BACKGROUND_OPTIONS, LIGHT_CARDS_KEY, TRIM_OPTIONS, appearanceSchema, savedAppearance } from "@/lib/appearance";

export function AppearanceEditor() {
  const design = useDesignMode();
  return <div className="space-y-6">
    <DesignPicker />
    <LightCards />
    {design === "premium" ? <PremiumAppearanceEditor /> : <ClassicAppearanceEditor />}
  </div>;
}

/** The new look's cards: dark (the start) or cream. Only there while the new look is on. */
function LightCards() {
  const [light, setLight] = useState(() => typeof document !== "undefined" && document.documentElement.dataset["cards"] === "light");
  if (!arcadeOn()) return null;
  const pick = (on: boolean) => {
    setLight(on);
    if (on) document.documentElement.dataset["cards"] = "light";
    else delete document.documentElement.dataset["cards"];
    try {
      localStorage.setItem(LIGHT_CARDS_KEY, on ? "1" : "0");
    } catch { /* still applied */ }
  };
  return <section className="flex items-center justify-between gap-3">
    <div>
      <h2 className="text-base">Light cards</h2>
      <p className="text-xs text-muted-foreground">Cream cards in Gameday and Career. Off keeps them dark.</p>
    </div>
    <Switch checked={light} onCheckedChange={pick} aria-label="Light cards" />
  </section>;
}

/** Premium (default) or the original Classic look, just for this person on this device. */
function DesignPicker() {
  const { site, mine } = useDesignChoice();
  const active = mine ?? site;
  const options = [
    { id: "premium", name: "Premium", blurb: "Black and metal" },
    { id: "classic", name: "Classic", blurb: "The original look" },
  ] as const;
  return <section>
    <h2 className="mb-1 text-base">App style</h2>
    <p className="mb-3 text-xs text-muted-foreground">Everything works the same in both. Changes right away.</p>
    <div className="grid grid-cols-2 gap-2">
      {options.map((o) => <Button key={o.id} type="button" variant={active === o.id ? "default" : "outline"} aria-pressed={active === o.id}
        className="h-auto flex-col items-start gap-0.5 px-3 py-2.5 text-left"
        onClick={() => setMyDesign(o.id === site ? null : o.id)}>
        <span className="text-sm font-semibold">{o.name}{o.id === site ? " · Default" : ""}</span>
        <span className="text-xs font-normal opacity-80">{o.blurb}</span>
      </Button>)}
    </div>
  </section>;
}

function ClassicAppearanceEditor() {
  const { profile, refresh } = useAuth();
  const save = useServerFn(updateMyProfile);
  const [choice, setChoice] = useState(() => savedAppearance(profile));
  const [busy, setBusy] = useState(false);
  const original = savedAppearance(profile);
  const dirty = JSON.stringify(choice) !== JSON.stringify(original);
  async function saveChoice() {
    setBusy(true);
    try {
      appearanceSchema.parse(choice);
      await save({ data: choice });
      await refresh();
      toast.success("Appearance saved.");
    } catch { toast.error("Could not save your appearance. Try again."); }
    finally { setBusy(false); }
  }
  return <div className="space-y-6">
    <div data-background={choice.profileBackground} data-accent={choice.profileAccent} className="appearance-preview overflow-hidden rounded-lg border border-border bg-background text-foreground">
      <div className="flex items-center justify-between border-b border-border bg-card px-4 py-3"><span className="font-display text-xl">BB SPORTS</span><span className="text-xs font-semibold text-primary">Your look</span></div>
      <div className="space-y-3 p-4"><div className="flex items-center justify-between"><span className="text-xs text-muted-foreground">Matchup · Week 6</span><span className="text-xs font-semibold text-success">Live</span></div><div className="flex items-center justify-between"><div><p className="text-sm font-semibold">Home team</p><p className="num text-2xl">108.4</p></div><div className="text-right"><p className="text-sm font-semibold">Away team</p><p className="num text-2xl">96.2</p></div></div><div className="h-1.5 overflow-hidden rounded-full bg-secondary"><div className="h-full w-3/5 bg-primary" /></div><div className="flex items-center justify-between border-t border-border pt-3"><span className="text-xs text-muted-foreground">My Team</span><span className="rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">Matchup</span></div></div>
    </div>
    <section><h2 className="mb-3 text-base">Quick looks</h2><div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{APPEARANCE_PRESETS.map(p => <Button key={p.name} variant="outline" disabled={busy} className="h-auto justify-start gap-2 px-3 py-2.5" onClick={() => setChoice({ ...choice, profileBackground: p.background, profileAccent: p.accent })}><span data-background={p.background} data-accent={p.accent} className="appearance-preview flex h-7 w-7 shrink-0 items-center justify-center rounded border border-border bg-background"><span className="h-3 w-3 rounded-full bg-primary" /></span><span className="text-xs">{p.name}</span></Button>)}</div></section>
    <section><div className="mb-3 flex items-center justify-between"><h2 className="text-base">Background</h2><span className="text-xs text-muted-foreground">{BACKGROUND_OPTIONS.find(o => o.id === choice.profileBackground)?.name}</span></div><div className="grid grid-cols-3 gap-2">{BACKGROUND_OPTIONS.map(o => <Button key={o.id} variant="outline" aria-pressed={choice.profileBackground === o.id} disabled={busy} onClick={() => setChoice({ ...choice, profileBackground: o.id })} className={`relative h-auto flex-col gap-2 p-2 ${choice.profileBackground === o.id ? "border-primary ring-1 ring-primary" : ""}`}><span data-background={o.id} className="appearance-preview flex h-12 w-full items-end gap-1 rounded border border-border bg-background p-1.5"><span className="h-6 flex-1 rounded-sm bg-card"/><span className="h-8 flex-1 rounded-sm bg-surface-2"/></span><span className="text-xs">{o.name}</span>{choice.profileBackground === o.id && <Check className="absolute right-2 top-2 h-3 w-3 text-primary"/>}</Button>)}</div></section>
    <section><div className="mb-3 flex items-center justify-between"><h2 className="text-base">Trim color</h2><span className="text-xs text-muted-foreground">{TRIM_OPTIONS.find(o => o.id === choice.profileAccent)?.name}</span></div><div className="grid grid-cols-4 gap-2 sm:grid-cols-7">{TRIM_OPTIONS.map(o => <Button key={o.id} variant="ghost" disabled={busy} aria-pressed={choice.profileAccent === o.id} onClick={() => setChoice({ ...choice, profileAccent: o.id })} className="h-auto min-w-0 flex-col gap-2 px-1 py-2"><span data-accent={o.id} className="appearance-preview flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground">{choice.profileAccent === o.id && <Check className="h-4 w-4"/>}</span><span className="text-[11px]">{o.name}</span></Button>)}</div></section>
    <section><h2 className="mb-3 text-base">Spacing</h2><div className="grid grid-cols-2 gap-2">{(["compact", "comfortable"] as const).map(d => <Button key={d} variant={choice.displayDensity === d ? "default" : "outline"} aria-pressed={choice.displayDensity === d} disabled={busy} className="capitalize" onClick={() => setChoice({ ...choice, displayDensity: d })}>{d}</Button>)}</div></section>
    <div className="sticky bottom-0 flex gap-2 border-t border-border bg-background py-3 pb-[max(0.75rem,var(--safe-bottom))]"><Button variant="outline" size="icon" aria-label="Reset to original appearance" title="Reset to original appearance" disabled={busy} onClick={() => setChoice({ profileAccent: "blue", profileBackground: "midnight", displayDensity: "compact" })}><RotateCcw className="h-4 w-4"/></Button><Button variant="outline" disabled={!dirty || busy} onClick={() => setChoice(original)}>Cancel</Button><Button className="flex-1" disabled={!dirty || busy} onClick={() => void saveChoice()}>{busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Check className="mr-2 h-4 w-4"/>}{busy ? "Saving…" : "Save appearance"}</Button></div>
  </div>;
}
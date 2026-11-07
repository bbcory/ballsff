import { useState } from "react";
import { ChevronDown, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GRAPHIC_TEMPLATES, templateInfo, type GraphicTemplate } from "./graphic-model";

/** One-tap posts that fill themselves from this week's data. */
export const QUICK_POSTS: { template: GraphicTemplate; label: string }[] = [
  { template: "booms", label: "Booms" },
  { template: "duds", label: "Duds" },
  { template: "waiver", label: "Waiver adds" },
  { template: "risers", label: "Risers" },
];

/** Topic choice as tiles grouped by category, each saying the question the graphic answers. Collapsed to the current topic once picked. */
export function TopicPicker({ value, onChange, onQuick, quickDisabled = false }: { value: GraphicTemplate; onChange: (t: GraphicTemplate) => void; onQuick: (t: GraphicTemplate) => void; quickDisabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const current = templateInfo(value);
  const groups = [...new Set(GRAPHIC_TEMPLATES.map((t) => t.category))];
  return <section className="space-y-3" aria-label="Post topic">
    <div className="space-y-1.5">
      <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-dynasty"><Zap className="h-3.5 w-3.5" />This week's posts</p>
      <div className="grid grid-cols-2 gap-1.5">{QUICK_POSTS.map((p) => <Button key={p.template} size="sm" variant="outline" disabled={quickDisabled} className="h-auto justify-start whitespace-normal py-2 text-left" onClick={() => { onQuick(p.template); setOpen(false); }}>{p.label}</Button>)}</div>
      <p className="text-[11px] text-muted-foreground">Picks the players and writes the takes. Check it, then share.</p>
    </div>
    <Button variant="ghost" aria-expanded={open} className="flex h-auto w-full items-start justify-between gap-2 whitespace-normal rounded-md border border-border bg-surface px-3 py-2 text-left" onClick={() => setOpen(!open)}>
      <span className="min-w-0"><span className="block text-[10px] font-bold uppercase text-muted-foreground">Topic · {current.category}</span><span className="block text-sm font-semibold">{current.title}</span><span className="block text-xs text-muted-foreground">{current.question}</span></span>
      <ChevronDown className={`mt-1 h-4 w-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
    </Button>
    {open && <div className="space-y-3">{groups.map((g) => <div key={g}>
      <p className="mb-1 text-[10px] font-bold uppercase text-muted-foreground">{g}</p>
      <div className="grid gap-1.5">{GRAPHIC_TEMPLATES.filter((t) => t.category === g).map((t) => <Button key={t.key} variant={t.key === value ? "secondary" : "outline"} aria-pressed={t.key === value} className="h-auto flex-col items-start whitespace-normal px-3 py-2 text-left" onClick={() => { onChange(t.key); setOpen(false); }}><span className="text-sm font-semibold">{t.title}</span><span className="text-xs font-normal text-muted-foreground">{t.question}</span></Button>)}</div>
    </div>)}</div>}
  </section>;
}

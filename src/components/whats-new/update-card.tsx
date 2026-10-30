import { Sparkles } from "lucide-react";
import type { UpdateNote } from "@/lib/whats-new";

export function UpdateCard({ note }: { note: UpdateNote }) {
  const date = note.published_at
    ? new Date(note.published_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })
    : "Draft";
  return (
    <div className="space-y-3">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-primary/40 bg-primary/10 text-primary">
          <Sparkles className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wide text-primary">What's new · {date}</p>
          <h2 className="text-base font-extrabold leading-tight">{note.title || "Latest updates"}</h2>
        </div>
      </div>
      <ul className="space-y-1.5 text-sm leading-snug">
        {note.bullets.map((b, i) => (
          <li key={i} className="flex gap-2">
            <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
            <span>{b}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

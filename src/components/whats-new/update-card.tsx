import { ArrowRight, Sparkles } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { parseBullet, type UpdateNote } from "@/lib/whats-new";

/** onGo runs before a "Take me there" jump (e.g. to close the popup); omit links in previews with noLinks. */
export function UpdateCard({ note, onGo, noLinks }: { note: UpdateNote; onGo?: () => void; noLinks?: boolean }) {
  const navigate = useNavigate();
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
        {note.bullets.map((raw, i) => {
          const { text, to } = parseBullet(raw);
          return (
            <li key={i} className="flex gap-2">
              <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              <span className="min-w-0 flex-1">
                {text}
                {to && (
                  <button
                    type="button"
                    disabled={noLinks}
                    onClick={() => { onGo?.(); void navigate({ href: to }); }}
                    className="ml-1.5 inline-flex items-center gap-0.5 whitespace-nowrap text-xs font-bold text-primary disabled:opacity-60"
                  >
                    Take me there<ArrowRight className="h-3 w-3" />
                  </button>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

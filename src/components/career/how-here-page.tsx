/** Career: the "How you got here" page (lib/career/how-here.ts). Plain rows: the look is to come. */
import { Page } from "@/components/rebuild/app/frame";
import type { HowPart } from "@/lib/career/how-here";

export function HowHerePage({ parts, onBack }: { parts: HowPart[]; onBack: () => void }) {
  return (
    <Page title="How you got here" onBack={onBack}>
      {parts.map((part) => (
        <section key={part.id} data-part={part.id}>
          <h2 className="rx-h !mb-2">{part.title}</h2>
          <ul className="rx-panel rx-rows">
            {part.lines.map((l, i) => (
              <li key={i} className="flex min-h-12 items-center justify-between gap-3 px-4 py-2 text-[15px]">
                <span className="min-w-0">
                  <span className="block">{l.what}</span>
                  {l.note && <span className="block text-[13px] text-muted-foreground">{l.note}</span>}
                </span>
                {l.num && <b className="shrink-0 tabular-nums">{l.num}</b>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Page>
  );
}

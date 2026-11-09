/** Player search box shared by every guessing game. Searches the whole player base. */
import { useMemo, useState } from "react";
import { Search } from "lucide-react";

import { searchPlayers } from "@/lib/games/knowledge";
import type { PackIndex } from "@/lib/games/pack";
import { sfx } from "./kit";

export function GuessBox({
  index,
  onGuess,
  placeholder = "Search any player",
  exclude,
  disabled,
  autoFocus,
}: {
  index: PackIndex;
  onGuess: (p: number) => void;
  placeholder?: string;
  exclude?: ReadonlySet<number>;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  const [text, setText] = useState("");
  const hits = useMemo(() => (text.trim().length >= 2 ? searchPlayers(index, text, 8).filter((h) => !exclude?.has(h.p)) : []), [index, text, exclude]);
  return (
    <div className="relative">
      <div className="flex items-center gap-2 rounded-2xl g-panel-2 px-3 focus-within:ring-2 focus-within:ring-[color:var(--ga)]">
        <Search className="h-4 w-4 g-dim" />
        <input
          value={text}
          disabled={disabled}
          autoFocus={autoFocus}
          onChange={(e) => setText(e.target.value)}
          placeholder={placeholder}
          className="h-12 w-full bg-transparent text-base outline-none placeholder:text-[color:var(--g-dim)]"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
        />
      </div>
      {hits.length > 0 && (
        <ul className="absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-2xl border border-[color:var(--g-line)] bg-[color:var(--g-bg)] p-1 shadow-2xl">
          {hits.map((h) => (
            <li key={h.p}>
              <button
                type="button"
                onClick={() => {
                  sfx("tap");
                  setText("");
                  onGuess(h.p);
                }}
                className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left hover:bg-[color:var(--g-ink)]/5 active:bg-[color:var(--g-ink)]/10"
              >
                <span className="truncate text-[14px] font-bold">{h.name}</span>
                <span className="shrink-0 text-[11px] g-dim">{h.detail}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

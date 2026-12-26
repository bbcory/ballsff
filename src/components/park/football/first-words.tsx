/** The words of somebody's first go of ONE ON ONE (lib/park/football/one/first.ts says when): each over the thumb it is for. */
import type { FirstWord } from "@/lib/park/football/one/first";

const SAYS: Record<FirstWord, { text: string; at: string }> = {
  run: { text: "Run under it", at: "left-6" },
  jump: { text: "JUMP", at: "right-6" },
  take: { text: "Take it in", at: "left-6" },
};
export function FirstWords({ word }: { word: FirstWord | null }) {
  if (!word) return null;
  const { text, at } = SAYS[word];
  return (
    <div key={word} role="status" className={`absolute bottom-[152px] ${at} animate-in zoom-in-75 rounded-2xl bg-foreground px-4 py-2 font-display text-3xl leading-none text-background duration-150 motion-reduce:animate-none`}>
      {text}
      {/* (A corner that points at the thumb.) */}
      <i className={`absolute -bottom-1.5 h-4 w-4 rotate-45 bg-foreground ${word === "jump" ? "right-10" : "left-10"}`} aria-hidden />
    </div>
  );
}

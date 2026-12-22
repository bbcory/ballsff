/**
 * Rebuild — Jump In for basketball. A stand-in until playable basketball lands (branch
 * claude/nba-gameplay): swap the body for its practice court and exhibition game. The Rebuild app
 * shows this in the Jump In tab.
 */
export function NbaJump({ team }: { team?: number | undefined }) {
  void team;
  return (
    <div className="border border-dashed border-border p-5 text-center">
      <div className="font-display text-2xl leading-none">The court is being finished</div>
      <p className="mt-2 text-sm text-muted-foreground">Playable basketball opens here. Until then you can coach any night from inside a basketball franchise.</p>
    </div>
  );
}

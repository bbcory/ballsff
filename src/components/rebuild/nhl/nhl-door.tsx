/**
 * Rebuild NHL — the front door. A stand-in until hockey's screens land (branch claude/rebuild-nhl
 * brings the real one: saves in slots 300–302, addresses "h0"…"h2"). The Rebuild app shows this in
 * the Franchise tab; `begin` means "start a new franchise now, with this team open".
 */
export function NhlDoor({ begin }: { begin?: { team?: number | undefined } | undefined }) {
  void begin;
  return (
    <div className="border border-dashed border-border p-5 text-center">
      <div className="font-display text-2xl leading-none">The ice is going down</div>
      <p className="mt-2 text-sm text-muted-foreground">Hockey franchises open here as soon as they're finished.</p>
    </div>
  );
}

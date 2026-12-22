import { NbSection } from "./nba-ui";
import type { HomeProps } from "./nba-home";

/** Replaced in phase 3. */
export function OffseasonDesk(_props: HomeProps) {
  return (
    <NbSection title="Offseason">
      <p className="text-sm text-muted-foreground">The offseason opens here.</p>
    </NbSection>
  );
}

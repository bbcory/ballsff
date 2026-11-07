import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/league/page-header";
import { SectionCard } from "@/components/league/section-card";
import { useAuth } from "@/lib/auth";
import { BB_CURVES, BB_SPORTS, bbTier, weightsFor, type BBSport } from "@/lib/bb-score";
import { BBUpgradePanel } from "@/components/admin/bb-upgrade-panel";

export const Route = createFileRoute("/_league/bb-score")({
  head: () => ({
    meta: [
      { title: "BB Score Internals — BB Sports" },
      { name: "description", content: "Owner-only reference for how the BB Score grade is produced." },
      { property: "og:title", content: "BB Score Internals — BB Sports" },
      { property: "og:description", content: "Private reference for the BB Score grading model." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BBScoreInternals,
});

const SPORT_LABEL: Record<BBSport, string> = {
  nfl: "NFL",
  ncaaf: "College football",
  nba: "NBA",
  ncaam: "Men's college basketball",
  ncaaw: "Women's college basketball",
  mlb: "MLB",
  nhl: "NHL",
  soccer: "Soccer",
  wnba: "WNBA",
  ncaabsb: "College baseball",
};

function BBScoreInternals() {
  const { ready, isSiteAdmin } = useAuth();
  if (!ready) return null;
  if (!isSiteAdmin) {
    return (
      <div className="mx-auto max-w-sm pt-10">
        <div className="panel p-6">
          <h1 className="text-xl font-extrabold">Not available</h1>
          <p className="mt-1 text-sm text-muted-foreground">This page belongs to the platform owner.</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <PageHeader eyebrow="Private" title="BB Score internals" description="Owner-only reference for the grading model." />

      <SectionCard title="BB Score v2 upgrade">
        <BBUpgradePanel />
      </SectionCard>

      <SectionCard title="What people see">
        <p className="text-sm text-muted-foreground">
          Only the number and a tier word ever leave this page: {bbTier(96)} at 92+, {bbTier(85)} at 82+,{" "}
          {bbTier(72)} at 70+, {bbTier(60)} at 55+, {bbTier(45)} at 40+, {bbTier(30)} at 25+, {bbTier(10)} below that. The weights and curve stay private.
        </p>
      </SectionCard>

      <SectionCard title="How to explain it out loud">
        <p className="text-sm text-muted-foreground">
          "BB Score rates every performance in every sport on the same 0-100 scale. A normal night sits in the
          high 30s to mid 40s, a good starter night is around 55, a huge night is 70 to 85, and anything past 95
          is a performance people will still talk about in ten years. 100 is effectively unreachable on purpose."
        </p>
      </SectionCard>

      <SectionCard title="Two layers">
        <p className="text-sm text-muted-foreground">
          First a raw, uncapped impact value is built from the box score using sport-specific weights, then it is
          adjusted for efficiency (including catch rate and yards per target), clutch scoring from play-by-play,
          overtime, opponent defense and the team result. v2 maps impact to 0-100 with a curve per sport and
          position group calibrated from real games, so every score means the same rarity everywhere: 40 is a
          median line, 66 top 10%, 82 top 1.5%, 88 top 0.5%, 92 top 0.15%. The ladders below are the fallback
          for groups without enough games yet.
        </p>
      </SectionCard>

      {BB_SPORTS.map((sport) => {
        const curve = BB_CURVES[sport];
        const weights = weightsFor(sport);
        return (
          <SectionCard key={sport} title={`${SPORT_LABEL[sport]} model`}>
            <p className="mb-3 text-xs text-muted-foreground">
              Top anchor example: {curve.example}
            </p>
            <div className="mb-3 overflow-x-auto">
              <table className="w-full min-w-max text-[12px] tabular-nums">
                <thead>
                  <tr className="text-[10px] uppercase tracking-wide text-muted-foreground">
                    <th className="py-1 pr-3 text-left">Impact</th>
                    {curve.anchors.map(([impact]) => (
                      <th key={impact} className="px-2 py-1 text-right font-semibold">
                        {impact}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t border-border/60">
                    <td className="py-1 pr-3 text-left text-muted-foreground">Score</td>
                    {curve.anchors.map(([impact, score]) => (
                      <td key={impact} className="px-2 py-1 text-right font-semibold">
                        {score}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-3">
              {Object.entries(weights).map(([key, value]) => (
                <div key={key} className="flex items-center justify-between gap-2 border-b border-border/60 py-1">
                  <span className="truncate text-[11px] text-muted-foreground">{key}</span>
                  <span className="num text-[12px] font-semibold">{value}</span>
                </div>
              ))}
            </div>
          </SectionCard>
        );
      })}
    </>
  );
}

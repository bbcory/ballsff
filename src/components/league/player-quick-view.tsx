import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Activity, ChevronRight, ShieldCheck, Stethoscope } from "lucide-react";
import type { EspnCatalogPlayer } from "@/lib/espn-players.server";
import { espnPlayerDetailQuery } from "@/lib/espn-queries";
import { PlayerAvatar } from "./player-avatar";
import { PlayerSchedule } from "./player-schedule";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function PlayerQuickView({
  player,
  owner,
  open,
  onOpenChange,
}: {
  player: EspnCatalogPlayer | null;
  owner: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[82dvh] overflow-y-auto rounded-t-2xl border-border bg-background px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        {player && (
          <>
            <SheetHeader className="text-left">
              <SheetTitle className="sr-only">{player.name}</SheetTitle>
            </SheetHeader>
            <div className="flex items-center gap-3 border-b border-border pb-4 pt-2">
              <PlayerAvatar playerId={player.playerId} name={player.name} position={player.position} proTeam={player.proTeam} size={56} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-xl uppercase">{player.name}</h2>
                  <Badge variant="outline" className="border-primary/40 text-primary">{player.position}{player.posRank}</Badge>
                </div>
                <p className="text-xs uppercase text-muted-foreground">{player.proTeam} · Overall #{player.rank}</p>
              </div>
            </div>

            <Tabs defaultValue="overview" className="mt-3">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="schedule">Schedule</TabsTrigger>
              </TabsList>

              <TabsContent value="overview">
                <div className="grid grid-cols-3 gap-2 py-4">
                  <QuickStat label={`Week ${player.week}`} value={player.weekProjection ? player.weekProjection.toFixed(1) : "—"} sub="Projected" />
                  <QuickStat label="Season" value={player.seasonPoints ? player.seasonPoints.toFixed(1) : "—"} sub="Fantasy pts" />
                  <QuickStat label="Roster" value={owner ?? "FA"} sub={owner ? "Owned" : "Available"} good={!owner} />
                </div>

                <div className="space-y-2">
                  <InfoRow icon={Stethoscope} label="Status" value={player.injury || "Active"} />
                  <InfoRow icon={Activity} label="Next opponent" value={player.opponent || "Not available"} />
                  <InfoRow icon={ShieldCheck} label="Latest news" value={player.news || "No ESPN player update is available right now."} />
                </div>
              </TabsContent>

              <TabsContent value="schedule" className="pt-3">
                <ScheduleTab playerId={player.playerId} week={player.week} />
              </TabsContent>
            </Tabs>

            <Button asChild className="mt-4 h-11 w-full">
              <Link to="/players/$playerId" params={{ playerId: String(player.playerId) }}>
                Full player details <ChevronRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function ScheduleTab({ playerId, week }: { playerId: number; week: number }) {
  const detail = useQuery(espnPlayerDetailQuery(playerId, week));
  if (detail.isLoading) return <p className="p-4 text-center text-sm text-muted-foreground">Loading schedule…</p>;
  return <PlayerSchedule schedule={detail.data?.schedule ?? []} week={week} />;
}

function QuickStat({ label, value, sub, good }: { label: string; value: string; sub: string; good?: boolean }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-2.5 text-center">
      <p className="text-[10px] font-semibold uppercase text-muted-foreground">{label}</p>
      <p className={`num mt-1 truncate text-base font-bold ${good ? "text-success" : "text-foreground"}`}>{value}</p>
      <p className="text-[10px] text-muted-foreground">{sub}</p>
    </div>
  );
}

function InfoRow({ icon: Icon, label, value }: { icon: typeof Activity; label: string; value: string }) {
  return (
    <div className="flex gap-3 rounded-lg border border-border bg-surface px-3 py-2.5">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase text-muted-foreground">{label}</p>
        <p className="text-sm text-foreground">{value}</p>
      </div>
    </div>
  );
}

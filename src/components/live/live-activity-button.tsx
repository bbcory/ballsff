import { GameAlertMenu } from "@/components/live/game-alert-menu";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { BellRing, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { getLiveActivityFollow, registerLiveActivity, startLiveActivityFollow, stopLiveActivityFollow } from "@/lib/live-activities.functions";
import { requestNativeLiveActivity, stopNativeLiveActivity, type LiveActivitySport } from "@/lib/live-activity-contract";

type Props =
  | { sport: Exclude<LiveActivitySport, "fantasy">; competition?: string; externalEventId: string; deepLink: string; compact?: boolean }
  | { sport: "fantasy"; leagueId: string; matchupId: string; deepLink: string; compact?: boolean };

export function LiveActivityButton(props: Props) {
  const { user } = useAuth();
  if (!user) return null;
  // Real games: pick-your-moments drop-down. Fantasy matchups keep the live banner toggle.
  if (props.sport !== "fantasy") return <GameAlertMenu sport={props.sport} competition={props.competition ?? ""} externalGameId={props.externalEventId} compact={props.compact} />;
  return <FantasyLiveButton {...props} />;
}

function FantasyLiveButton(props: Props) {
  const { user } = useAuth();
  const getFollow = useServerFn(getLiveActivityFollow);
  const start = useServerFn(startLiveActivityFollow);
  const stop = useServerFn(stopLiveActivityFollow);
  const register = useServerFn(registerLiveActivity);
  const [followId, setFollowId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const target = props.sport === "fantasy"
      ? { sport: "fantasy" as const, leagueId: props.leagueId, matchupId: props.matchupId }
      : { sport: props.sport, competition: props.competition ?? "", externalEventId: props.externalEventId };
    void getFollow({ data: target }).then((result) => {
      if (active) setFollowId(result.follow?.id ?? null);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [getFollow, props, user]);

  useEffect(() => {
    const onToken = (event: Event) => {
      const detail = (event as CustomEvent<{ followId?: string; activityId?: string; pushToken?: string; expiresAt?: string }>).detail;
      if (!detail?.followId || detail.followId !== followId || !detail.activityId || !detail.pushToken) return;
      void register({ data: { followId: detail.followId, activityId: detail.followId, pushToken: detail.pushToken, ...(detail.expiresAt ? { expiresAt: detail.expiresAt } : {}) } });
    };
    window.addEventListener("bb-live-activity-token", onToken);
    return () => window.removeEventListener("bb-live-activity-token", onToken);
  }, [followId, register]);

  if (!user) return null;

  const toggle = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (followId) {
        await stop({ data: { followId } });
        stopNativeLiveActivity(followId);
        setFollowId(null);
        toast.success("Live Activity stopped.");
      } else {
        const target = props.sport === "fantasy"
          ? { sport: "fantasy" as const, leagueId: props.leagueId, matchupId: props.matchupId }
          : { sport: props.sport, competition: props.competition ?? "", externalEventId: props.externalEventId };
        const result = await start({ data: target });
        setFollowId(result.followId);
        const targetId = props.sport === "fantasy" ? props.matchupId : props.externalEventId;
        const nativeStarted = requestNativeLiveActivity({ followId: result.followId, sport: props.sport, targetId, deepLink: props.deepLink });
        toast.success(nativeStarted ? "Live Activity started." : "Saved. It will start after the iPhone app update.");
      }
    } catch {
      toast.error("Couldn't change this Live Activity.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      type="button"
      variant={followId ? "secondary" : "outline"}
      size={props.compact ? "sm" : "default"}
      onClick={(event) => { event.preventDefault(); event.stopPropagation(); void toggle(); }}
      className={props.compact ? "h-8 gap-1.5 text-[10px] uppercase" : "gap-2"}
    >
      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <BellRing className="h-3.5 w-3.5" />}
      {followId ? "Live Activity on" : "Alert me"}
    </Button>
  );
}
/** City with friends: your friends list, and Invite. Loaded only when somebody in a room opens it. */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { MOST } from "@/lib/city/friends-invite";
import { inviteToCity } from "@/lib/city/friends-invite.functions";
import { useFriends } from "@/lib/friends";
import { useBlockedUsers } from "@/lib/moderation";

export function CityInvite({ code, room }: { code: string; room: number }) {
  const { user } = useAuth();
  const friends = useFriends(user?.id ?? null);
  const { isBlocked } = useBlockedUsers(!!user);
  const [picked, setPicked] = useState<string[]>([]);
  const [said, setSaid] = useState("");
  const [busy, setBusy] = useState(false);
  const most = Math.min(MOST, room);
  const list = (friends.data?.friends ?? []).filter((f) => !isBlocked(f.userId));
  if (!user) return <p className="text-muted-foreground">Sign in to invite friends.</p>;
  if (friends.isLoading) return <p role="status">Getting your friends</p>;
  if (friends.isError) return <p role="status">Your friends didn't load. Try again.</p>;
  if (!list.length) return <p className="text-muted-foreground">Friends are people who follow each other. None yet.</p>;
  const send = async () => {
    setBusy(true);
    try {
      const { sent } = await inviteToCity({ data: { to: picked, code } });
      setSaid(sent ? `Invite sent to ${sent}.` : "Nobody could be invited.");
      setPicked([]);
    } catch (e) {
      setSaid(e instanceof Error ? e.message : "Couldn't send the invite.");
    }
    setBusy(false);
  };
  return (
    <div className="space-y-2">
      <ul className="max-h-40 space-y-1 overflow-y-auto">
        {list.map((f) => {
          const on = picked.includes(f.userId);
          return (
            <li key={f.userId}>
              <Button type="button" variant={on ? "default" : "outline"} aria-pressed={on} className="w-full justify-start" disabled={!on && picked.length >= most} onClick={() => setPicked((p) => (on ? p.filter((x) => x !== f.userId) : [...p, f.userId]))}>
                {f.name}
              </Button>
            </li>
          );
        })}
      </ul>
      <Button type="button" className="w-full" disabled={busy || !picked.length} onClick={() => void send()}>
        Send invite
      </Button>
      {said && <p role="status">{said}</p>}
    </div>
  );
}

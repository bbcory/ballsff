/**
 * The way in to football Park with a friend, for football's page (football/page.tsx): it brings the line to the
 * service and the person's name, as basketball's does in play.tsx, and loads only when somebody opens it.
 *
 *   {friend && <Suspense fallback={null}><FootFriendsDoor me={friend} onClose={() => setFriend(null)} /></Suspense>}
 *
 * Shown only where `footFriendsOn()` (lib/park/net/foot-on.ts) says so.
 */
import { lazy } from "react";
import type { LotYou } from "@/lib/park/football/you";

export const FootFriendsDoor = lazy(async () => {
  const [{ FootFriends }, { supabaseWire }, { useAuth }] = await Promise.all([
    import("@/components/park/foot-friends"),
    import("@/lib/park/net/supabase-wire"),
    import("@/lib/auth"),
  ]);
  return {
    default: function FootFriendsOpen({ me, onClose, two }: { me?: LotYou | undefined; onClose: () => void; /** TWO ON TWO together (lib/park/net/two-on.ts). */ two?: boolean | undefined }) {
      const { profile } = useAuth();
      return (
        <FootFriends
          me={me}
          onClose={onClose}
          two={two}
          makeWire={supabaseWire}
          name={profile?.display_name || profile?.username || "Player"}
        />
      );
    },
  };
});

import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Bell, BellOff } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { enablePush } from "@/lib/push";
import { pushStatus, registerPushToken } from "@/lib/push.functions";

/**
 * "Enable notifications" button for Profile. Handles every non-happy path with
 * plain-language copy instead of throwing.
 */
export function PushToggle({ onRegistered }: { onRegistered?: () => void } = {}) {
  const [busy, setBusy] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const register = useServerFn(registerPushToken);
  const checkStatus = useServerFn(pushStatus);

  useEffect(() => {
    let active = true;
    void checkStatus({})
      .then((status) => {
        if (active) setEnabled(status.deviceCount > 0);
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, [checkStatus]);

  async function handleEnable() {
    setBusy(true);
    try {
      const result = await enablePush();
      if (result.status === "registered") {
        await register({ data: { token: result.token, platform: result.platform } });
        setEnabled(true);
        onRegistered?.();
        toast.success("Notifications are on for this device.");
        return;
      }
      if (result.status === "open-in-new-tab") {
        toast.info("Open the app in its own tab (or the installed Median app) to allow notifications.");
      } else if (result.status === "denied") {
        toast.error("Notifications are blocked — allow them in your browser/site settings, then try again.");
      } else if (result.status === "unsupported") {
        toast.error("This device or browser doesn't support push notifications.");
      } else {
        const server = await checkStatus({}).catch(() => ({ configured: false }));
        toast.info(
          server.configured
            ? "Push isn't set up in this app view yet — try from the published app."
            : "Push notifications aren't connected yet — the commissioner is finishing setup.",
        );
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't turn on notifications.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button
      variant="outline"
      className="h-11 w-full"
      disabled={busy}
      onClick={() => void handleEnable()}
    >
      {enabled ? (
        <>
          <Bell className="mr-2 h-4 w-4 text-primary" /> Recheck notifications
        </>
      ) : (
        <>
          <BellOff className="mr-2 h-4 w-4" /> Enable notifications
        </>
      )}
    </Button>
  );
}

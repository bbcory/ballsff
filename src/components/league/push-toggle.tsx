import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Bell, BellOff } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { enablePush, rememberNativePushRegistration } from "@/lib/push";
import { pushStatus, registerPushToken } from "@/lib/push.functions";

function withDeadline<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timeout = window.setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (value) => {
        window.clearTimeout(timeout);
        resolve(value);
      },
      (error) => {
        window.clearTimeout(timeout);
        reject(error);
      },
    );
  });
}

/**
 * "Enable notifications" button for Profile. Handles every non-happy path with
 * plain-language copy instead of throwing.
 */
export function PushToggle({ onRegistered }: { onRegistered?: () => void } = {}) {
  const [busy, setBusy] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [diagnostic, setDiagnostic] = useState<string | null>(null);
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
    setDiagnostic("Checking phone permission…");
    const progressId = window.setTimeout(() => {
      setDiagnostic("Waiting for the installed app to answer…");
    }, 2500);
    try {
      const result = await withDeadline(
        enablePush(),
        30000,
        "Phone registration timed out. Fully close and reopen the app, then try again.",
      );
      if (result.status === "registered") {
        setDiagnostic("Saving this phone…");
        await withDeadline(
          register({ data: { token: result.token, platform: result.platform } }),
          12000,
          "The phone token was created, but saving it timed out. Check your connection and try again.",
        );
        const saved = await withDeadline(
          checkStatus({}),
          10000,
          "The phone was saved, but the confirmation check timed out. Reopen this screen to verify it.",
        );
        if (saved.deviceCount < 1) {
          throw new Error("The phone token was received, but it was not saved to your account.");
        }
        setEnabled(true);
        rememberNativePushRegistration();
        setDiagnostic("This phone is registered and ready for alerts.");
        onRegistered?.();
        toast.success("Notifications are on for this device.");
        return;
      }
      if (result.status === "open-in-new-tab") {
        toast.info("Open the app in its own tab (or the installed Median app) to allow notifications.");
      } else if (result.status === "denied") {
        toast.error("Notifications are blocked — allow them in your browser/site settings, then try again.");
      } else if (result.status === "unsupported") {
        setDiagnostic("This app build does not support phone notifications.");
        toast.error("This device or browser doesn't support push notifications.");
      } else if (result.status === "native-token-unavailable") {
        setDiagnostic(
          "Phone permission is on, but the app build did not return a notification token. Check that Firebase Messaging is enabled in Median and both phone setup files are included in this build.",
        );
        toast.error("Permission is on, but this app build could not register the phone.");
      } else if (result.status === "registration-failed") {
        setDiagnostic(
          result.detail
            ? `Phone registration failed: ${result.detail}`
            : "Phone registration failed before a device token was created.",
        );
        toast.error("Phone registration failed. See the status below the button.");
      } else {
        const server = await checkStatus({}).catch(() => ({ configured: false }));
        setDiagnostic("This app view cannot register a phone for native alerts.");
        toast.info(
          server.configured
            ? "Push isn't set up in this app view yet — try from the published app."
            : "Push notifications aren't connected yet — the commissioner is finishing setup.",
        );
      }
    } catch (e) {
      setDiagnostic(e instanceof Error ? e.message : "The phone could not be saved to your account.");
      toast.error(e instanceof Error ? e.message : "Couldn't turn on notifications.");
    } finally {
      window.clearTimeout(progressId);
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <Button
        variant="outline"
        className="h-11 w-full"
        disabled={busy}
        onClick={() => void handleEnable()}
      >
        {enabled ? (
          <>
            <Bell className="mr-2 h-4 w-4 text-primary" /> {busy ? "Checking…" : "Recheck notifications"}
          </>
        ) : (
          <>
            <BellOff className="mr-2 h-4 w-4" /> {busy ? "Registering phone…" : "Enable notifications"}
          </>
        )}
      </Button>
      {diagnostic ? (
        <p
          className={`rounded-lg border px-3 py-2 text-[11px] leading-relaxed ${
            enabled
              ? "border-primary/30 bg-primary/10 text-foreground"
              : "border-border bg-surface-2 text-muted-foreground"
          }`}
          role="status"
        >
          {diagnostic}
        </p>
      ) : null}
    </div>
  );
}

import { useEffect } from "react";
import { useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";

import { applyFullScreen, applyNormalScreen, initMedianNative, isNativeApp } from "@/lib/median-native";
import { useAuth } from "@/lib/auth";
import { hasRegisteredNativePush, syncNativePush } from "@/lib/push";
import { registerPushToken } from "@/lib/push.functions";

const FORM_SELECTOR =
  'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]), textarea, [contenteditable="true"]';

function hasFormFields() {
  try {
    return document.querySelector(FORM_SELECTOR) !== null;
  } catch {
    return false;
  }
}

function syncScreenMode() {
  if (!isNativeApp()) return;
  if (hasFormFields()) applyNormalScreen();
  else applyFullScreen();
}

/**
 * Applies Median's edge-to-edge screen settings inside the native app.
 * Does nothing in a normal browser.
 */
export function MedianNative() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { user } = useAuth();
  const registerToken = useServerFn(registerPushToken);

  useEffect(() => {
    let cancelled = false;
    void initMedianNative().then((native) => {
      if (!cancelled && native) syncScreenMode();
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Median owns native FCM/APNs registration. Refresh its token on app open
  // once permission has already been granted, since native tokens can rotate.
  useEffect(() => {
    // Never compete with the first user-triggered permission request. Silent
    // token refresh begins only after this installation has registered once.
    if (!user || !hasRegisteredNativePush()) return;
    let cancelled = false;
    let retryId: number | undefined;
    const sync = async () => {
      try {
        await initMedianNative();
        if (cancelled) return;
        const result = await syncNativePush();
        if (cancelled || result?.status !== "registered") return;
        await registerToken({
          data: { token: result.token, platform: result.platform },
        });
      } catch (error) {
        console.error("Native notification registration failed", error);
        if (!cancelled) retryId = window.setTimeout(() => void sync(), 5000);
      }
    };
    void sync();
    return () => {
      cancelled = true;
      if (retryId) window.clearTimeout(retryId);
    };
  }, [user, registerToken]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    // Let the new screen render before we look for inputs.
    const id = window.setTimeout(syncScreenMode, 60);
    return () => window.clearTimeout(id);
  }, [pathname]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onFocus = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.matches?.(FORM_SELECTOR)) applyNormalScreen();
    };
    document.addEventListener("focusin", onFocus);
    return () => document.removeEventListener("focusin", onFocus);
  }, []);

  return null;
}

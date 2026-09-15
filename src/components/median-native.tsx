import { useEffect } from "react";
import { useRouterState } from "@tanstack/react-router";

import { applyFullScreen, applyNormalScreen, initMedianNative, isNativeApp } from "@/lib/median-native";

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

  useEffect(() => {
    let cancelled = false;
    void initMedianNative().then((native) => {
      if (!cancelled && native) syncScreenMode();
    });
    return () => {
      cancelled = true;
    };
  }, []);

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

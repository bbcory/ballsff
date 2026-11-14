/**
 * After an admin search result navigates, finds the setting's visible text on the page
 * (inside an open sheet first), scrolls it into the middle of the screen and outlines it
 * for a moment. Waits for sections/sheets the result asked to open; gives up quietly
 * after a few seconds if the text never shows up.
 */
import { useEffect, useRef } from "react";
import { useRouterState } from "@tanstack/react-router";
import { ADMIN_INTENT_EVENT, dropOpen, pendingIntent, takeFind } from "@/lib/admin-intent";
import { useAuth } from "@/lib/auth";

const norm = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();

function visible(el: Element): boolean {
  if (el.closest("[data-admin-search]")) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

/** The element whose own text is (or starts with) `target`, searching open dialogs first. */
export function findText(target: string, doc: Document = document): HTMLElement | null {
  const want = norm(target);
  if (!want) return null;
  const dialogs = Array.from(doc.querySelectorAll<HTMLElement>('[role="dialog"]'));
  const roots: HTMLElement[] = [...dialogs.reverse(), doc.body];
  for (const root of roots) {
    const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let starts: HTMLElement | null = null;
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const t = norm(n.nodeValue ?? "");
      if (!t || t.length < Math.min(3, want.length)) continue;
      const el = n.parentElement;
      if (!el || !visible(el)) continue;
      if (t === want) return el;
      if (!starts && t.startsWith(want)) starts = el;
    }
    if (starts) return starts;
  }
  return null;
}

function flash(el: HTMLElement) {
  const box = (el.closest(".panel, label, li, [data-admin-target]") as HTMLElement | null) ?? el;
  box.scrollIntoView({ behavior: "smooth", block: "center" });
  const prev = { outline: box.style.outline, offset: box.style.outlineOffset, transition: box.style.transition };
  box.style.transition = "outline-color 400ms ease";
  box.style.outline = "2px solid var(--primary)";
  box.style.outlineOffset = "3px";
  window.setTimeout(() => { box.style.outlineColor = "transparent"; }, 2200);
  window.setTimeout(() => { box.style.outline = prev.outline; box.style.outlineOffset = prev.offset; box.style.transition = prev.transition; }, 2700);
}

/** Mounted once in __root; does nothing for anyone but the site admin. */
export function AdminFindHost() {
  const { isSiteAdmin } = useAuth();
  return isSiteAdmin ? <AdminFindRunner /> : null;
}

function AdminFindRunner() {
  const path = useRouterState({ select: (r) => r.location.pathname });
  const timer = useRef<number | null>(null);
  useEffect(() => {
    let started = Date.now();
    const tick = () => {
      const v = pendingIntent();
      if (!v?.find) return;
      if (v.open) {
        // Something on the page should open first (a section, a sheet). If nothing claims it, move on.
        if (Date.now() - started > 1800) dropOpen();
        timer.current = window.setTimeout(tick, 150);
        return;
      }
      const el = findText(v.find);
      if (el) { takeFind(); window.setTimeout(() => flash(el), 120); return; }
      if (Date.now() - started > 6000) { takeFind(); return; }
      timer.current = window.setTimeout(tick, 200);
    };
    const kick = () => {
      if (timer.current) window.clearTimeout(timer.current);
      started = Date.now();
      timer.current = window.setTimeout(tick, 250);
    };
    kick();
    window.addEventListener(ADMIN_INTENT_EVENT, kick);
    return () => {
      window.removeEventListener(ADMIN_INTENT_EVENT, kick);
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [path]);
  return null;
}

// What a phone keeps for itself: every word and button that lies under the notch, a round corner's side or the home bar, on whatever page this is called. The margins are given to shoot.ts
// ("852x393@2~59,0,59,21": left, top, right, bottom), which tells the browser, so the page's own env(safe-area-inset-...) is what is tested. And what lies under a resting thumb.
const probe = () => { const d = document.createElement("div"); d.style.cssText = "position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)"; document.body.append(d); const c = getComputedStyle(d), v = [c.paddingLeft, c.paddingTop, c.paddingRight, c.paddingBottom].map(parseFloat); d.remove(); return v as [number, number, number, number]; };
const told = new Set<string>();
export function edges(when: string) {
  const [l, t, r, b] = probe(), W = innerWidth, H = innerHeight, seen = (e: Element) => { for (let p: Element | null = e; p; p = p.parentElement) { const c = getComputedStyle(p); if (c.visibility === "hidden" || c.display === "none" || Number(c.opacity) < 0.15) return false; } return true; };
  if (!told.size) (told.add("margins"), console.log(`MARGINS left ${l} top ${t} right ${r} bottom ${b} on ${W}x${H}`));
  for (const e of document.querySelectorAll<HTMLElement>("body *")) {
    const btn = e.matches("button, a, input, [role=button]"), leaf = !!e.textContent?.trim() && [...e.children].every((x) => x.tagName === "svg") && !e.closest("style,script"); if ((!btn && !leaf) || !seen(e)) continue;
    let q = e.getBoundingClientRect(); if (leaf && !btn) { const g = document.createRange(); g.selectNodeContents(e); q = g.getBoundingClientRect(); } if (q.width < 2 || q.right <= 0 || q.bottom <= 0 || q.left >= W || q.top >= H) continue;
    const name = ((btn && e.getAttribute("aria-label")) || e.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40), under = [q.left < l - 1 ? `left ${Math.round(l - q.left)}` : "", q.top < t - 1 ? `top ${Math.round(t - q.top)}` : "", W - q.right < r - 1 ? `right ${Math.round(r - (W - q.right))}` : "", H - q.bottom < b - 1 ? `bottom ${Math.round(b - (H - q.bottom))}` : ""].filter(Boolean).join(", ");
    const key = `${btn ? "BUTTON" : "word"} ${name}`; if (under && !told.has(key)) (told.add(key), console.log(`UNDER ${under} px: ${key} (${when})`));
    // (What really takes the touch: an invisible edge round it counts.)
    if (btn && (q.width < 43.5 || q.height < 43.5)) { const x = q.x + q.width / 2, y = q.y + q.height / 2,  at = (m: number, n: number) => { const o = document.elementFromPoint(m, n); return e.contains(o) || (e.getAttribute("aria-label") === "Pause" && !!o?.hasAttribute("data-reach")); }; if (!at(x, y) && y > 0 && y < H) continue; let w = 0, h = 0; for (let d = -60; d <= 60; d++) (at(x + d, y) && w++, at(x, y + d) && h++); q = new DOMRect(q.x, q.y, Math.max(q.width, w), Math.max(q.height, h)); }
    if (btn && (q.width < 43.5 || q.height < 43.5) && !told.has(`s${key}`)) (told.add(`s${key}`), console.log(`SMALL ${Math.round(q.width)}x${Math.round(q.height)}: ${key} (${when})`));
  }
}

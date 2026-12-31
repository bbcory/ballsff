/** City · today's three on the screen: a small chip with what is done and the coins; a tap opens the board (src/lib/city/today.ts, coins.ts). */
import { COINS_PAID, purse } from "@/lib/city/coins";
import { doneToday, todayIn, todayLine } from "@/lib/city/today";

export function todayChip(): void {
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, css: string, into: HTMLElement) => {
    const e = into.appendChild(document.createElement(tag));
    e.style.cssText = css;
    return e;
  };
  el("style", "", document.head).textContent = "body.bb-shopping #bb-today{display:none!important}";
  const chip = el("button", "position:fixed;z-index:8;top:calc(env(safe-area-inset-top) + 56px);left:12px;padding:8px 12px;border:0;border-radius:999px;background:rgba(16,18,26,.72);color:#fff;font:800 13px system-ui,sans-serif", document.body);
  chip.id = "bb-today";
  const board = el("div", "position:fixed;z-index:9;top:calc(env(safe-area-inset-top) + 96px);left:12px;right:12px;max-width:360px;padding:14px 16px;border-radius:14px;background:rgba(16,18,26,.94);color:#fff;font:600 14px/1.4 system-ui,sans-serif;display:none", document.body);
  const draw = () => {
    const day = todayIn(new Date()), had = purse(), now = doneToday(day, had.did, had.won);
    chip.textContent = `Today ${now.done.filter(Boolean).length}/3 · ${had.coins} coins`;
    board.textContent = "";
    el("div", "font-weight:900;font-size:16px;margin-bottom:6px", board).textContent = now.say;
    day.things.forEach((x, i) => (el("div", `margin:6px 0;${now.done[i] ? "opacity:.55;text-decoration:line-through" : ""}`, board).textContent = todayLine(x)));
    el("div", "margin-top:8px;font-size:12px;opacity:.7", board).textContent = "Your coins live on this phone.";
  };
  chip.onclick = () => {
    draw();
    board.style.display = board.style.display === "none" ? "block" : "none";
  };
  board.onclick = () => (board.style.display = "none");
  for (const what of [COINS_PAID, "focus", "storage"]) window.addEventListener(what, draw);
  document.addEventListener("visibilitychange", draw);
  draw();
}

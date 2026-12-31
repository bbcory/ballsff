/**
 * City · the one way out of every room and shop: the same button, the same word, in the same place. It sits where the app's own
 * arrow is (top left, park/town-screen.tsx), which stands aside while he is inside (town.ts `within`).
 */
export const OUT = "Out";
export const OUT_CSS =
  "position:fixed;z-index:20;left:calc(env(safe-area-inset-left) + 12px);top:calc(env(safe-area-inset-top) + 12px);right:auto;bottom:auto;min-width:64px;height:44px;min-height:44px;box-sizing:border-box;margin:0;padding:0 16px;border:0;border-radius:22px;background:rgba(14,34,54,.9);color:#fff;font:700 15px system-ui,sans-serif;touch-action:manipulation;-webkit-tap-highlight-color:transparent";
/** Where a street's sign stands: under the arrow and under today's chip (today-chip.ts), never over them. */
export const SIGN_TOP = "calc(env(safe-area-inset-top) + 100px)";

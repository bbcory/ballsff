/**
 * Opens a link outside the app shell (system browser, mail app, dialer).
 * Median's wrapper treats target=_blank / window.open as an external request,
 * so internal navigation stays inside the app.
 */
export function openExternal(href: string) {
  if (typeof window === "undefined") return;
  if (/^(mailto:|tel:|sms:)/i.test(href)) {
    window.location.href = href;
    return;
  }
  window.open(href, "_blank", "noopener,noreferrer");
}

export const externalLinkProps = (href: string) => ({
  href,
  target: "_blank" as const,
  rel: "noopener noreferrer",
  onClick: (e: React.MouseEvent) => {
    e.preventDefault();
    openExternal(href);
  },
});

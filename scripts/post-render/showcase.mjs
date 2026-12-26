// Signs the recorder's browser in to the promo videos' own account (src/lib/showcase.ts). Works only inside the
// Post render workflow on main: the app checks GitHub's signed token. The session is used in memory, never printed.
export const canShowcase = () => Boolean(process.env.ACTIONS_ID_TOKEN_REQUEST_URL && process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN);

export async function showcase() {
  if (!canShowcase()) throw new Error("signing in to the showcase account only works in the Post render job");
  const tok = await fetch(`${process.env.ACTIONS_ID_TOKEN_REQUEST_URL}&audience=bbsports-post-render`, { headers: { Authorization: `bearer ${process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN}` } });
  if (!tok.ok) throw new Error(`GitHub token ${tok.status}`);
  const res = await fetch(`${process.env.HQ_URL || "https://bbsports.app"}/api/public/hooks/post-render`, {
    method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${(await tok.json()).value}` }, body: JSON.stringify({ action: "showcase" }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.session) throw new Error(`showcase sign-in ${res.status}: ${String(body.error ?? "").slice(0, 160)}`);
  return body;
}

/** Puts the session where the app looks for it, before any page opens. */
export const signIn = (ctx, { session, storageKey }) => ctx.addInitScript(([k, v]) => { try { if (location.hostname.endsWith("bbsports.app")) localStorage.setItem(k, v); } catch { /* blocked storage */ } }, [storageKey, JSON.stringify(session)]);

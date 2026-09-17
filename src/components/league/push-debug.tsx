import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";

/**
 * Temporary raw Median bridge debug panel. Only renders inside the native app.
 * Nothing here touches the normal notification flow.
 */

type Bridge = Record<string, unknown> | undefined;

function medianObject(): Bridge {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as { median?: Bridge; gonative?: Bridge };
  return w.median ?? w.gonative;
}

function fcm(): Record<string, unknown> | null {
  const m = medianObject() as { firebaseMessaging?: Record<string, unknown> } | undefined;
  const plugin = m?.firebaseMessaging;
  return plugin && typeof plugin === "object" ? plugin : null;
}

function isPromiseLike(v: unknown): v is PromiseLike<unknown> {
  return Boolean(
    v && (typeof v === "object" || typeof v === "function") &&
      typeof (v as { then?: unknown }).then === "function",
  );
}

function stringify(value: unknown): string {
  if (value instanceof Error) return `${value.name}: ${value.message}`;
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function tokenFrom(result: unknown): string | null {
  if (typeof result === "string" && result.trim()) return result.trim();
  if (result && typeof result === "object") {
    const obj = result as { token?: unknown; data?: unknown };
    if (typeof obj.token === "string" && obj.token.trim()) return obj.token.trim();
    if (obj.data !== undefined) return tokenFrom(obj.data);
  }
  return null;
}

/** Promise first, callback second, hard 15s deadline. */
function callBridge(action: string): Promise<unknown> {
  const plugin = fcm();
  if (!plugin) return Promise.reject(new Error("FCM plugin not present on this native build."));
  const method = plugin[action];
  if (typeof method !== "function") {
    return Promise.reject(new Error(`FCM plugin has no "${action}" method on this native build.`));
  }

  return new Promise<unknown>((resolve, reject) => {
    let settled = false;
    const finish = (value: unknown) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    const fail = (error: unknown) => {
      if (settled) return;
      settled = true;
      reject(error);
    };
    const timer = window.setTimeout(() => {
      fail(new Error("Native callback never returned."));
    }, 15000);
    const done = (value: unknown) => {
      window.clearTimeout(timer);
      finish(value);
    };

    try {
      const returned = (method as (args: { callback: (r: unknown) => void }) => unknown).call(
        plugin,
        { callback: done },
      );
      if (isPromiseLike(returned)) {
        void Promise.resolve(returned).then(done, (e) => {
          window.clearTimeout(timer);
          fail(e);
        });
      } else if (returned !== undefined) {
        done(returned);
      }
    } catch (error) {
      window.clearTimeout(timer);
      fail(error);
    }
  });
}

export function PushDebugPanel() {
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [log, setLog] = useState<string>("");
  const [token, setToken] = useState<string>("");

  useEffect(() => {
    setVisible(Boolean(medianObject()));
  }, []);

  if (!visible) return null;

  async function run(action: "checkPermission" | "register" | "getToken") {
    setBusy(action);
    // eslint-disable-next-line no-console
    console.log(`[push-debug] calling ${action}`);
    try {
      const result = await callBridge(action);
      // eslint-disable-next-line no-console
      console.log(`[push-debug] ${action} result`, result);
      setLog(`${action} →\n${stringify(result)}`);
      if (action === "getToken") {
        const t = tokenFrom(result);
        if (t) {
          setToken(t);
          window.alert(t);
        } else {
          window.alert(`No token in response:\n${stringify(result)}`);
        }
      }
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error(`[push-debug] ${action} error`, error);
      setLog(`${action} ERROR →\n${stringify(error)}`);
    } finally {
      setBusy(null);
    }
  }

  const missing = !fcm();

  return (
    <section className="panel space-y-3 p-4">
      <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">
        Push Debug
      </h2>
      {missing ? (
        <p className="text-xs text-destructive">FCM plugin not present on this native build.</p>
      ) : null}
      <div className="grid gap-2">
        <Button variant="outline" disabled={busy !== null} onClick={() => void run("checkPermission")}>
          {busy === "checkPermission" ? "Checking…" : "Check permission"}
        </Button>
        <Button variant="outline" disabled={busy !== null} onClick={() => void run("register")}>
          {busy === "register" ? "Registering…" : "Register for FCM"}
        </Button>
        <Button variant="outline" disabled={busy !== null} onClick={() => void run("getToken")}>
          {busy === "getToken" ? "Fetching…" : "Get FCM token"}
        </Button>
      </div>
      {token ? (
        <div className="space-y-2">
          <textarea
            readOnly
            value={token}
            rows={5}
            className="w-full select-all break-all rounded-lg border border-border bg-surface-2 p-2 font-mono text-[11px]"
            onFocus={(e) => e.currentTarget.select()}
          />
          <Button
            variant="secondary"
            onClick={() => {
              void navigator.clipboard?.writeText(token).catch(() => null);
            }}
          >
            Copy token
          </Button>
        </div>
      ) : null}
      {log ? (
        <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-border bg-surface-2 p-2 font-mono text-[11px]">
          {log}
        </pre>
      ) : null}
    </section>
  );
}

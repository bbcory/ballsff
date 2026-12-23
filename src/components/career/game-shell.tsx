/**
 * Career — what goes around a game or a drill, whichever sport drew it: a loading screen that says so (and offers a way
 * out when it takes too long), and a plain message instead of a dark screen when something breaks.
 */
import { Component, Suspense, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { reportClientError } from "@/lib/client-error-report";

function Dark({ children }: { children: ReactNode }) {
  return createPortal(<div className="rebuild gmd cr-shell">{children}</div>, document.body);
}
function Loading({ what, onLeave }: { what: string; onLeave: () => void }) {
  const [late, setLate] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => {
      setLate(true);
      reportClientError(new Error(`Career: ${what} is still loading after 12 seconds`));
    }, 12_000);
    return () => window.clearTimeout(t);
  }, [what]);
  return (
    <Dark>
      <span className="cr-wait" />
      <p>Loading the {what}</p>
      {late && (
        <>
          <small>This is taking longer than it should. Check your connection, or go back and try again.</small>
          <button type="button" onClick={onLeave} className="rx-alt">
            Go back
          </button>
        </>
      )}
    </Dark>
  );
}

class Catch extends Component<{ what: string; onLeave: () => void; children: ReactNode }, { broke: string | null }> {
  override state = { broke: null as string | null };
  static getDerivedStateFromError(e: unknown) {
    return { broke: e instanceof Error ? e.message : String(e) };
  }
  override componentDidCatch(e: unknown) {
    reportClientError(e, { boundary: `career ${this.props.what}` });
  }
  override render() {
    if (this.state.broke === null) return this.props.children;
    return (
      <Dark>
        <p>The {this.props.what} didn't open</p>
        <small>Nothing was lost: your career is where you left it. ({this.state.broke.slice(0, 140)})</small>
        <button type="button" onClick={this.props.onLeave} className="rx-cta">
          Go back
        </button>
      </Dark>
    );
  }
}
export function GameShell({ what, onLeave, children }: { what: string; onLeave: () => void; children: ReactNode }) {
  return (
    <Catch what={what} onLeave={onLeave}>
      <Suspense fallback={<Loading what={what} onLeave={onLeave} />}>{children}</Suspense>
    </Catch>
  );
}

/** Career — the contract table: every offer side by side, what his agent makes of it, and the line he signs on. */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronRight } from "lucide-react";
import type { CareerPlayer, Todo } from "@/lib/career/contract";
import { agentSays, dealOf, dollars } from "@/lib/career/deal";
import { Page } from "@/components/rebuild/app/frame";
import { haptic } from "@/lib/haptics";
import { clean } from "./bits";
import { ArcadePlace, useArcade } from "./arcade-place";
import { Figure } from "./figure";
import { Face } from "./story-view";
import { decideFor } from "@/lib/career/decide";

type Option = NonNullable<Todo["options"]>[number];

export function ContractTalks({ todo, me, agent, team, onPick, onBack }: { todo: Todo; me: CareerPlayer; agent: string | null; team: { name: string; ab: string; c: string; c2: string } | null; onPick: (id: string) => void; onBack: () => void }) {
  const [sign, setSign] = useState<Option | null>(null);
  const all = todo.options ?? [];
  const deals = all.map((o) => ({ o, d: dealOf(o) })).filter((x): x is { o: Option; d: NonNullable<ReturnType<typeof dealOf>> } => !!x.d);
  const rest = all.filter((o) => !deals.some((x) => x.o.id === o.id));
  const most = Math.max(1, ...deals.map((x) => x.d.total));
  const arcade = useArcade();
  const color = (o: Option) => clean(o.c ?? team?.c ?? "#3a3f4b");
  return (
    <Page title={todo.title} onBack={onBack}>
      {agent && (
        <div className="cr-agent">
          <Face name={agent} size={44} />
          <p>
            <b>{agent}</b>
            {deals.length || !todo.note ? agentSays(deals.map((x) => ({ name: x.o.label.replace(/^Re-sign with the /, ""), d: x.d }))) : todo.note}
          </p>
        </div>
      )}
      {todo.note && deals.length > 0 && <p className="mb-3 text-[14px] text-muted-foreground">{todo.note}</p>}
      <div className="cr-offers grid gap-3" data-arcade={arcade}>
        {deals.map(({ o, d }) => (
          <button key={o.id} type="button" disabled={!!o.locked} onClick={() => (haptic("light"), setSign(o))} className="cr-offer" style={{ "--cr-o": color(o) } as React.CSSProperties}>
            <span className="cr-offer-top">
              <b>{o.label}</b>
              <ChevronRight className="h-5 w-5 shrink-0 opacity-70" aria-hidden />
            </span>
            <span className="cr-offer-nums">
              <span>
                <strong>{d.years}</strong>
                {d.years === 1 ? "year" : "years"}
              </span>
              <span>
                <strong>{dollars(d.per)}</strong>a year
              </span>
              <span>
                <strong>{dollars(d.total)}</strong>in all
              </span>
            </span>
            <span className="cr-offer-bar" aria-hidden>
              <i style={{ width: `${(d.total / most) * 100}%` }} />
            </span>
            {(o.locked ?? d.rest) && <span className="cr-offer-why">{o.locked ?? d.rest}</span>}
          </button>
        ))}
      </div>
      <div className="mt-4 grid gap-2.5">
        {rest.map((o) => (
          <button key={o.id} type="button" disabled={!!o.locked} onClick={() => (haptic("medium"), onPick(o.id))} className="rx-choice !py-4 disabled:opacity-50">
            <span className="min-w-0 flex-1">
              <b>{o.label}</b>
              {(o.locked ?? o.note) && <span>{o.locked ?? o.note}</span>}
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
          </button>
        ))}
      </div>
      {arcade && decideFor(todo).length > 0 && (
        <button type="button" onClick={() => (haptic("light"), onPick(decideFor(todo)[0]!))} className="ar-decide">
          Decide for me
        </button>
      )}
      {sign && <Signing option={sign} color={color(sign)} me={me} onBack={() => setSign(null)} onSign={() => onPick(sign.id)} />}
    </Page>
  );
}

/** The pen. He signs with his finger; a few strokes are enough. */
export function Signing({ option, color, me, onBack, onSign }: { option: Option; color: string; me: CareerPlayer; onBack: () => void; onSign: () => void }) {
  const d = dealOf(option)!;
  const arcade = useArcade();
  const pad = useRef<HTMLCanvasElement>(null);
  const pen = useRef<{ x: number; y: number } | null>(null);
  const far = useRef(0);
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const c = pad.current;
    if (!c) return;
    const r = c.getBoundingClientRect();
    const k = Math.min(3, window.devicePixelRatio || 1);
    c.width = r.width * k;
    c.height = r.height * k;
    const g = c.getContext("2d")!;
    g.scale(k, k);
    g.lineCap = g.lineJoin = "round";
    g.strokeStyle = getComputedStyle(c).color;
  }, []);
  const at = (e: React.PointerEvent) => {
    const r = pad.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const move = (e: React.PointerEvent) => {
    if (!pen.current) return;
    const p = at(e);
    const g = pad.current!.getContext("2d")!;
    const step = Math.hypot(p.x - pen.current.x, p.y - pen.current.y);
    // Fast strokes thin out, like ink does.
    g.lineWidth = Math.max(1.7, 4.4 - step * 0.13);
    g.beginPath();
    g.moveTo(pen.current.x, pen.current.y);
    g.lineTo(p.x, p.y);
    g.stroke();
    pen.current = p;
    far.current += step;
    if (!ok && far.current > 90) (setOk(true), haptic("light"));
  };
  const clear = () => {
    const c = pad.current!;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    far.current = 0;
    setOk(false);
  };
  return createPortal(
    <div className="rebuild gmd cr-draft cr-sign" data-arcade={arcade} role="dialog" aria-modal="true" aria-label={`Sign with ${option.label}`} style={{ "--cr-a": color } as React.CSSProperties} data-no-pull data-no-swipe-back>
      {arcade && <ArcadePlace place="press" c={color} c2="#f4f4f2" />}
      <Figure player={me} colors={{ c: color, c2: "#f4f4f2", word: "" }} shot="body" className="cr-sign-fig" />
      <div className="cr-sign-text">
        <h2>{option.label.replace(/^Re-sign with the /, "")}</h2>
        <p>
          {d.years} {d.years === 1 ? "year" : "years"}, {dollars(d.total)}
        </p>
      </div>
      <div className="cr-pad">
        <canvas
          ref={pad}
          aria-label="Sign here with your finger"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            pen.current = at(e);
          }}
          onPointerMove={move}
          onPointerUp={() => (pen.current = null)}
          onPointerCancel={() => (pen.current = null)}
        />
        <span aria-hidden>
          {me.first} {me.last}
        </span>
        {ok ? (
          <button type="button" onClick={clear}>
            Clear
          </button>
        ) : (
          <em aria-hidden>Sign with your finger</em>
        )}
      </div>
      <div className="grid gap-1.5">
        <button type="button" disabled={!ok} onClick={() => (haptic("success"), onSign())} className="rx-cta">
          {ok ? "It's official" : "Sign above"}
        </button>
        <button type="button" onClick={onBack} className="h-11 text-[15px] font-semibold text-muted-foreground">
          Keep thinking
        </button>
        {arcade && (
          <button type="button" onClick={() => (haptic("success"), onSign())} className="h-11 text-[15px] font-semibold text-muted-foreground">
            Sign for me
          </button>
        )}
      </div>
      {/* Somebody who can't draw a line still gets to sign. */}
      {!ok && (
        <button type="button" className="sr-only" onClick={() => setOk(true)}>
          Sign without drawing
        </button>
      )}
    </div>,
    document.body,
  );
}

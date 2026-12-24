/**
 * The diamond gates from the opening stage, far off and out of focus behind the Cards
 * screens. One small drawing, no pictures to load, and it never moves (nothing to repaint while you scroll).
 */
const GATES = [470, 350, 262, 196, 146, 108];

export function GateBackdrop({ color }: { color: string }) {
  return (
    <div className="absolute inset-x-0 top-0 h-[68vh] overflow-hidden" style={{ maskImage: "linear-gradient(to bottom, #000 0%, rgba(0,0,0,.55) 45%, transparent 100%)", WebkitMaskImage: "linear-gradient(to bottom, #000 0%, rgba(0,0,0,.55) 45%, transparent 100%)" }}>
      <svg className="absolute left-1/2 top-0 h-full -translate-x-1/2" style={{ width: "max(100%, 640px)", color }} viewBox="-400 -330 800 860" preserveAspectRatio="xMidYMin slice" fill="none" stroke="currentColor">
        {GATES.map((r, i) => (
          <g key={r} opacity={0.26 - i * 0.026}>
            <path d={`M0 ${-r}L${r} 0L0 ${r}L${-r} 0Z`} strokeWidth={r * 0.085} opacity={0.18} />
            <path d={`M0 ${-r}L${r} 0L0 ${r}L${-r} 0Z`} strokeWidth={Math.max(1.4, r * 0.011)} />
          </g>
        ))}
        <path d="M0 -26L26 0L0 26L-26 0Z" fill="currentColor" stroke="none" opacity={0.3} />
      </svg>
    </div>
  );
}

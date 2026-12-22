/** The play drawn on the field: routes that draw themselves and a ball that flies the deep one. */
export function FieldArt() {
  const routes = [
    "M 62 150 L 62 96 Q 62 70 96 62", // post
    "M 118 150 L 118 118 L 86 118", // in
    "M 238 150 L 238 76", // go
    "M 196 150 L 196 124 Q 196 110 232 108", // out
  ];
  return (
    <div className="g-rb-stage" aria-hidden>
      <div className="g-rb-field">
        {Array.from({ length: 9 }, (_, i) => (
          <i key={i} className="g-rb-yard" style={{ top: `${(i + 1) * 10}%` }} />
        ))}
        <i className="g-rb-mid" />
      </div>
      <svg className="g-rb-play" viewBox="0 0 300 190" preserveAspectRatio="xMidYMid slice">
        {/* defense */}
        {[
          [70, 92], [112, 100], [150, 84], [190, 100], [238, 58], [150, 48], [92, 44],
        ].map(([x, y], i) => (
          <g key={`x${i}`} className="g-rb-x" transform={`translate(${x} ${y})`}>
            <path d="M -5 -5 L 5 5 M 5 -5 L -5 5" />
          </g>
        ))}
        {/* routes */}
        {routes.map((d, i) => (
          <path key={d} d={d} className="g-rb-route" style={{ animationDelay: `${0.35 + i * 0.12}s` }} pathLength={1} />
        ))}
        {/* offense */}
        {[62, 118, 138, 150, 162, 196, 238].map((x, i) => (
          <circle key={`o${i}`} cx={x} cy={150} r={i >= 2 && i <= 4 ? 5.5 : 6} className="g-rb-o" />
        ))}
        <circle cx={150} cy={168} r={6} className="g-rb-o g-rb-qb" />
        {/* the throw */}
        <path id="g-rb-arc" d="M 150 166 Q 210 96 238 80" fill="none" stroke="none" />
        <ellipse rx="5" ry="3" className="g-rb-ball">
          <animateMotion dur="3.6s" repeatCount="indefinite" keyPoints="0;0;1;1" keyTimes="0;0.52;0.8;1" calcMode="linear" rotate="auto">
            <mpath href="#g-rb-arc" />
          </animateMotion>
        </ellipse>
      </svg>
      <div className="g-rb-lights" />
    </div>
  );
}

// Draws second t of a story: the spinner first, then one picture per line, hard cuts, slow push-ins.
"use strict";
(function (root) {
  const K = root.KIT;
  const words = (lines, size, ys, fill) => lines.map((l, i) => K.text(l, 540, ys[i], size, fill || K.PAPER, `stroke="${K.INK}" stroke-width="${Math.round(size * 0.17)}" stroke-linejoin="round" paint-order="stroke" data-fit="920"`)).join("");

  function spin(S, t) {
    const land = S.land, done = t >= land;
    const drain = Math.max(0, Math.min(1, (t - S.drain) / 0.55));
    const p = Math.min(1, t / land), turn = 2 * Math.PI * 13 * (1 - Math.pow(1 - p, 2.2));
    let i = 0;
    while (i + 1 < S.ticks.length && S.ticks[i + 1][0] <= t) i++;
    const [, pick, year] = done ? [0, S.pick, S.year] : S.ticks[i];
    const bump = done ? 1 + 0.16 * Math.max(0, 1 - (t - land) / 0.22) : 1;
    K.drain(0.9 * drain);
    let s = K.sky() + K.ball(S.ball, 540, 835, turn, done ? 0 : 1 - p);
    s += `<path d="M480 560 L600 560 L540 645 Z" fill="${K.GOLD}" stroke="${K.INK}" stroke-width="11" stroke-linejoin="round"/>`;
    if (done) s += words([`PICK ${pick}.`], 150, [385], K.GOLD) + words([`${year}.`], 110, [510]);
    else s += words(S.title, 96, [330, 440, 550].slice(0, S.title.length));
    s += `<g transform="translate(540,1140) scale(${bump}) translate(-540,-1140)">` + words([`PICK ${pick}`], 110, [1140], done ? K.GOLD : K.PAPER) + "</g>";
    s += words([String(year)], 96, [1245]);
    return s;
  }

  function frame(S, t) {
    let at = 0;
    if (S.spin) {
      if (t < S.spin.sec) return spin(S.spin, t);
      at = S.spin.sec;
    }
    let b = S.beats[S.beats.length - 1], from = at;
    for (const x of S.beats) {
      if (t < at + x.sec) { b = x; from = at; break; }
      from = at;
      at += x.sec;
    }
    const u = Math.max(0, t - from);
    K.drain(b.mood === "warm" ? 0.1 : b.mood === "cold" ? 0.72 : 0.55);
    const [z0, z1] = b.push || [1.0, 1.07], z = z0 + (z1 - z0) * Math.min(1, u / b.sec);
    let s = `<g transform="translate(540,760) scale(${z}) translate(-540,-760)">${K.SCENES[b.scene](u, b.args || {})}</g>`;
    s += `<rect width="1080" height="1920" fill="url(#vig)"/>`;
    const lines = b.text ? b.text.split(" / ") : [];
    if (lines.length) s += words(lines, 100, lines.length > 1 ? [1112, 1228] : [1170]);
    return s;
  }

  root.ENGINE = {
    draw(svg, S, t) {
      svg.innerHTML = `<defs><radialGradient id="vig" cx="50%" cy="42%" r="70%"><stop offset="55%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity="0.55"/></radialGradient></defs>` + frame(S, t);
      for (const el of svg.querySelectorAll ? svg.querySelectorAll("[data-fit]") : []) {
        const w = el.getComputedTextLength(), max = +el.getAttribute("data-fit"), x = el.getAttribute("x");
        if (w > max) el.setAttribute("transform", `translate(${x},0) scale(${max / w},1) translate(${-x},0)`);
      }
    },
    frame,
  };
})(typeof window === "undefined" ? globalThis : window);

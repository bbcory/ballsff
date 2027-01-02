// The drawing kit: every scene and person of the series, drawn flat with thick ink outlines. A scene is a
// function of its own seconds (u), so any frame can be drawn on its own. A story names scenes; it draws nothing.
"use strict";
(function (root) {
  const INK = "#060b17", O = 11;
  const GOLD = "#f2b632", RED = "#e0443c", PAPER = "#eef2f7";   // never drained: gold = the pick and him, red = bad news
  let K = 0;                                                    // how drained the picture is, 0..1
  function c(hex) {
    const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const y = 0.3 * r + 0.59 * g + 0.11 * b, to = [y * 0.88, y * 0.96, y * 1.1], m = (v, i) => Math.round(Math.min(255, (v + (to[i] - v) * K) * (1 - 0.1 * K)));
    return `rgb(${m(r, 0)},${m(g, 1)},${m(b, 2)})`;
  }
  const line = (w = O) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
  const rect = (x, y, w, h, fill, rx = 0, sw = O) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${sw ? line(sw) : ""}/>`;
  const ell = (cx, cy, rx, ry, fill, sw = O) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" ${sw ? line(sw) : ""}/>`;
  const path = (d, fill = "none", sw = O, extra = "") => `<path d="${d}" fill="${fill}" ${sw ? line(sw) : ""} ${extra}/>`;
  const text = (s, x, y, size, fill = PAPER, extra = "") => `<text x="${x}" y="${y}" font-family="Story" font-size="${size}" text-anchor="middle" fill="${fill}" ${extra}>${s.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</text>`;
  const rnd = (i) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  const blink = (u, off) => { const p = (u + off) % 2.9; return p > 2.6 && p < 2.74 ? 1 : 0; };

  // ---------- people (all made up) ----------
  const LOOK = {
    you:     { skin: "#dba47c", shade: "#bc8462", hair: "#3a2a22", top: "#2d5c9e", w: 1.0 },
    brother: { skin: "#dfac85", shade: "#c08a68", hair: "#6a3f24", top: "#1f7a52", w: 0.94 },
    mom:     { skin: "#d9a079", shade: "#ba815f", hair: "#43231f", top: "#6b4a86", w: 1.0 },
    dad:     { skin: "#d49c76", shade: "#b37c5c", hair: "#5b5b63", top: "#4a6173", w: 1.08 },
  };
  function eye(x, y, lid, skin, gx) {
    const id = `e${Math.round(x)}_${Math.round(y)}`;
    const top = y - 50 + 100 * lid;
    return `<clipPath id="${id}"><ellipse cx="${x}" cy="${y}" rx="60" ry="48"/></clipPath>` + ell(x, y, 60, 48, c("#f3f5f8"), 0) +
      `<g clip-path="url(#${id})">${ell(x + gx, y + 10, 23, 23, INK, 0)}${ell(x + gx - 8, y + 2, 7, 7, PAPER, 0)}<rect x="${x - 70}" y="${y - 70}" width="140" height="${Math.max(0, top - y + 70)}" fill="${skin}"/></g>` +
      ell(x, y, 60, 48, "none", 9) + path(`M${x - 58} ${top} Q${x} ${top + (lid > 0.9 ? 16 : 8)} ${x + 58} ${top}`, "none", 10);
  }
  /** A head and shoulders centred on (0,0) = between the eyes. expr: tired, shock, smirk, glad, sad. */
  function person(who, x, y, s, expr, u, opt = {}) {
    const L = LOOK[who], skin = c(L.skin), shade = c(L.shade), hair = c(L.hair), top = c(L.top);
    const lid = blink(u, who.length * 0.7) ? 1 : { tired: 0.42, shock: 0.04, smirk: 0.46, glad: 0.34, sad: 0.5 }[expr];
    const gx = opt.look || 0, w = L.w;
    let g = `<g transform="translate(${x},${y}) scale(${s})">`;
    // shoulders, hood, neck
    g += path(`M${-330 * w} 760 Q${-320 * w} 360 ${-120} 320 L120 320 Q${320 * w} 360 ${330 * w} 760 Z`, top);
    g += path(`M-75 190 L-80 345 Q0 390 80 345 L75 190 Z`, shade);
    if (who === "you" || who === "brother") g += path("M-125 320 Q0 450 125 320", "none", 16) + path("M-45 400 L-55 500 M45 400 L55 500", "none", 9);
    if (who === "mom") g += path("M-120 322 L0 450 L120 322", c("#e8e4ef"), 10);
    if (who === "dad") g += path("M-110 322 L0 400 L110 322 L60 430 L0 400 L-60 430 Z", c("#dfe6ec"), 9);
    if (who === "mom") g += path("M-250 120 Q-300 -250 0 -275 Q300 -250 250 120 Q260 260 190 300 L-190 300 Q-260 260 -250 120 Z", hair) + ell(0, -280, 100, 75, hair);
    // ears, head
    g += ell(-212 * w, 25, 42, 58, skin) + ell(212 * w, 25, 42, 58, skin);
    const head = who === "brother" ? "M-205 -40 Q-215 -225 0 -230 Q215 -225 205 -40 Q200 150 120 215 Q0 285 -120 215 Q-200 150 -205 -40 Z"
      : `M${-210 * w} -60 Q${-215 * w} -250 0 -255 Q${215 * w} -250 ${210 * w} -60 Q${208 * w} 140 ${140 * w} 215 Q0 295 ${-140 * w} 215 Q${-208 * w} 140 ${-210 * w} -60 Z`;
    g += path(head, skin);
    // eyes, bags, brows, nose
    g += eye(-92, 0, lid, shade, gx) + eye(92, 0, lid, shade, gx);
    g += path("M-140 66 Q-92 88 -46 64 M46 64 Q92 88 140 66", "none", 7) + (expr === "tired" || expr === "sad" ? path("M-128 88 Q-92 102 -60 86 M60 86 Q92 102 128 88", "none", 5) : "");
    const br = { tired: [-92, -92], shock: [-128, -128], smirk: [-96, -118], glad: [-108, -108], sad: [-70, -104] }[expr];
    g += path(expr === "sad" ? "M-150 -72 Q-100 -96 -42 -112 M42 -112 Q100 -96 150 -72" : `M-150 ${br[0]} Q-95 ${br[0] - 22} -42 ${br[0] + 4} M42 ${br[1] + 4} Q95 ${br[1] - 22} 150 ${br[1]}`, "none", 19);
    g += path("M8 30 Q34 95 20 108 Q2 122 -22 108", "none", 9);
    // mouth
    if (expr === "shock") g += ell(0, 178, 42, 52, c("#3a1620"));
    else if (expr === "smirk") g += path("M-80 180 Q10 190 92 138", "none", 13) + path("M88 118 Q112 134 108 162", "none", 8);
    else if (expr === "glad") g += path("M-100 150 Q0 250 100 150 Z", c("#3a1620")) + path("M-82 160 L82 160", "none", 16, `stroke="${PAPER}"`).replace(`stroke="${INK}"`, "");
    else g += path(expr === "sad" ? "M-70 190 Q0 150 70 190" : "M-68 176 Q0 166 68 178", "none", 13);
    // hair on top
    if (who === "you") g += path("M-218 -50 Q-245 -290 20 -292 Q250 -285 222 -50 Q200 -170 120 -185 Q30 -120 -130 -160 Q-190 -130 -218 -50 Z", hair);
    if (who === "brother") g += path("M-212 -55 L-240 -190 L-160 -185 L-175 -290 L-75 -235 L-30 -330 L35 -240 L120 -305 L130 -215 L235 -235 L208 -55 Q170 -170 0 -165 Q-170 -170 -212 -55 Z", hair) +
      [-150, -118, -130, 120, 150, 132].map((fx, i) => ell(fx, 100 + (i % 3) * 16, 5, 5, shade, 0)).join("");
    if (who === "mom") g += path("M-212 -40 Q-230 -260 0 -262 Q230 -260 212 -40 Q150 -190 20 -195 Q-40 -110 -212 -40 Z", hair);
    if (who === "dad") g += path("M-214 -40 Q-235 -200 -150 -225 Q-175 -140 -214 -40 Z M214 -40 Q235 -200 150 -225 Q175 -140 214 -40 Z", hair) +
      path("M-95 148 Q0 120 95 148 Q40 168 0 150 Q-40 168 -95 148 Z", hair, 7) + path("M-60 -205 Q0 -222 60 -205", "none", 7);
    return g + "</g>";
  }

  // ---------- places ----------
  const full = (fill) => `<rect x="-60" y="-60" width="1200" height="2040" fill="${fill}"/>`;
  function sky() {
    let s = full(c("#0f1a33"));
    for (let i = 0; i < 90; i++) s += ell(rnd(i) * 1080, rnd(i + 99) * 900, 2 + rnd(i + 7) * 2, 2 + rnd(i + 7) * 2, c("#8fa3c8"), 0);
    for (const x of [90, 990]) {
      s += rect(x - 10, 420, 20, 1100, c("#223457"), 0, 7) + rect(x - 85, 330, 170, 100, c("#223457"), 16);
      for (let i = 0; i < 6; i++) s += ell(x - 52 + (i % 3) * 52, 360 + Math.floor(i / 3) * 44, 17, 17, c("#dfe9ff"), 5);
      s += `<path d="M${x - 80} 430 L${x + (x < 500 ? 420 : -420)} 1500 L${x + (x < 500 ? 60 : -60)} 1500 L${x + 80} 430 Z" fill="${c("#a9c1ea")}" opacity="0.07"/>`;
    }
    s += path("M-40 1480 Q540 1400 1120 1480 L1120 1960 L-40 1960 Z", c("#1f6b4a"));
    for (let i = 1; i < 6; i++) s += path(`M-40 ${1480 + i * 85} Q540 ${1440 + i * 85} 1120 ${1480 + i * 85}`, "none", 6, `opacity="0.35"`);
    return s;
  }
  function room(u, wall = "#1b3157") {
    let s = full(c(wall));
    for (let x = 40; x < 1080; x += 130) s += path(`M${x} -20 L${x} 1940`, "none", 4, `opacity="0.18"`);
    s += rect(70, 250, 250, 320, c("#0a1228"), 8) + path("M195 250 L195 570 M70 410 L320 410", "none", 10) + ell(255, 320, 34, 34, c("#dfe9ff"), 0);
    s += rect(800, 300, 200, 250, c("#27406a"), 8) + rect(830, 330, 140, 190, c("#1f6b4a"), 4, 6);
    return s;
  }
  /** The kitchen table with whoever is named; empty: a chair nobody sits in. */
  function table(u, a) {
    let s = room(u, "#203a5c");
    s += path("M540 -40 L540 330", "none", 8) + path("M420 430 Q540 260 660 430 Z", c("#274d3f")) + ell(540, 436, 60, 18, c("#fff1c4"), 5);
    s += `<path d="M430 450 L150 1150 L930 1150 L650 450 Z" fill="${c("#ffe9b0")}" opacity="${0.1 + 0.012 * Math.sin(u * 5)}"/>`;
    const seats = a.who || ["mom", "dad", "brother", "you"];
    const at = [[270, 680, 0.43], [810, 680, 0.43], [540, 640, 0.40], [540, 1290, 0.62]];
    seats.forEach((w, i) => {
      const [x, y, k] = at[i];
      if (i === 3) return;
      if (w === "empty") s += rect(x - 95, y - 70, 190, 380, c("#6a4630"), 24) + path(`M${x - 50} ${y - 30} L${x - 50} ${y + 250} M${x + 50} ${y - 30} L${x + 50} ${y + 250}`, "none", 14);
      else s += person(w, x, y, k, (a.expr && a.expr[i]) || "tired", u + i);
    });
    s += path("M60 900 Q540 800 1020 900 L1120 1180 Q540 1290 -40 1180 Z", c("#8a5a37")) + path("M-40 1180 Q540 1290 1120 1180 L1120 1260 Q540 1370 -40 1260 Z", c("#6a4228"));
    for (const [x, y] of [[250, 960], [540, 925], [830, 960]]) s += ell(x, y, 105, 40, c("#dfe6ee")) + ell(x, y - 6, 62, 22, c("#c9813f"), 6);
    s += rect(470, 1040, 140, 80, c("#0a1228"), 16) + ell(540, 1080, 34, 20, c("#9fc2ff"), 0);
    return s;
  }
  const jerseyBack = (num, x, y, s, bend) => {
    let g = `<g transform="translate(${x},${y}) scale(${s})">`;
    g += ell(0, 640, 250, 40, "#000", 0).replace("/>", ` opacity="0.28"/>`);
    // legs
    g += path(bend ? "M-105 250 L-150 440 L-120 620 L-30 620 L-55 450 L-5 300 Z" : "M-125 250 L-135 620 L-35 620 L-5 300 Z", c("#d7dde8"));
    g += path(bend ? "M105 250 L215 400 L120 560 L205 600 L315 400 L150 240 Z" : "M125 250 L135 620 L35 620 L5 300 Z", c("#d7dde8"));
    g += path(bend ? "M-140 610 L-150 660 L-20 660 L-30 610 Z M115 550 L80 590 L190 640 L215 590 Z" : "M-140 610 L-150 660 L-20 660 L-30 610 Z M140 610 L150 660 L20 660 L30 610 Z", INK);
    const up = `<g transform="rotate(${bend ? 13 : 0},0,250)">` +
      path("M-200 -130 Q-290 -20 -270 190 L-190 200 Q-195 60 -160 -20 Z", c("#c98f6a")) + path(bend ? "M200 -130 Q300 60 250 300 L160 320 Q210 110 150 -20 Z" : "M200 -130 Q290 -20 270 190 L190 200 Q195 60 160 -20 Z", c("#c98f6a")) +
      path("M-230 -150 Q-130 -215 -70 -205 L70 -205 Q130 -215 230 -150 L190 0 L150 -20 L140 270 L-140 270 L-150 -20 L-190 0 Z", GOLD) +
      path("M-142 235 L142 235", "none", 26) + text(String(num), 0, 140, 210, INK) +
      ell(0, -300, 128, 128, GOLD) + path("M0 -428 L0 -175", "none", 30) + path("M-110 -245 Q0 -200 110 -245", "none", 10) + "</g>";
    g += up;
    if (bend) g += ell(245, 405, 62, 62, "none", 0).replace("/>", ` stroke="${RED}" stroke-width="16"/>`) + ell(245, 405, 95, 95, "none", 0).replace("/>", ` stroke="${RED}" stroke-width="8" opacity="0.55"/>`);
    return g + "</g>";
  };
  function field(u, a) {
    const snow = !!a.snow;
    let s = full(c("#101b36"));
    s += path("M-40 640 L1120 640 L1120 900 L-40 900 Z", c("#27385c"));
    for (let i = 0; i < 130; i++) s += ell((i * 67) % 1100, 665 + Math.floor(i / 17) * 30, 11, 12, c(["#4b6396", "#7b8fb8", "#38507e"][i % 3]), 0);
    s += path("M-40 870 L1120 870 L1120 1960 L-40 1960 Z", c(snow ? "#b9c7da" : "#1f6b4a"));
    for (let i = 0; i < 6; i++) s += path(`M${-200 + i * 40} ${930 + i * i * 34} L${1280 - i * 40} ${930 + i * i * 34}`, "none", 7, `opacity="0.45"`);
    s += jerseyBack(a.number || 23, 540, 620, a.size || 0.86, a.pose === "knee");
    if (snow) for (let i = 0; i < 150; i++) {
      const v = 70 + 90 * rnd(i), x = (rnd(i + 3) * 1200 + 30 * Math.sin(u * 1.3 + i) - 60), y = (rnd(i + 5) * 2000 + u * v) % 2000 - 40, r = 3 + 7 * rnd(i + 9);
      s += ell(x, y, r, r, PAPER, 0);
    }
    return s;
  }
  function hand(x, y) {
    return path(`M${x - 40} 1960 L${x - 20} ${y + 260} Q${x - 120} ${y + 90} ${x - 70} ${y + 20} Q${x - 20} ${y - 10} ${x + 20} ${y + 70} L${x + 150} ${y + 190} L${x + 260} 1960 Z`, c("#dba47c"));
  }
  /** A phone in your hand. a.screen: "draft" (a name to take), "alert" (bad news), "search". */
  function phone(u, a) {
    let s = full(c("#0c1530"));
    s += `<ellipse cx="540" cy="640" rx="620" ry="520" fill="${c("#5b7fc4")}" opacity="${0.16 + 0.02 * Math.sin(u * 7)}"/>`;
    const buzz = a.screen === "alert" && u < 0.7 ? Math.sin(u * 90) * 12 : 0;
    s += `<g transform="translate(${buzz},0)">` + rect(190, 230, 700, 800, c("#1a2238"), 80, 14) + rect(222, 262, 636, 736, c("#e8edf6"), 52, 8);
    if (a.screen === "draft") {
      s += text(a.head || "YOUR PICK", 540, 360, 62, INK) + rect(270, 400, 540, 420, c("#16264a"), 36) +
        `<g transform="translate(540,560) scale(0.34)">` + path("M-230 -150 Q-130 -215 -70 -205 L70 -205 Q130 -215 230 -150 L190 0 L150 -20 L140 270 L-140 270 L-150 -20 L-190 0 Z", GOLD, 30) + text(String(a.number || 23), 0, 140, 210, INK) + "</g>" +
        text(a.name || "", 540, 770, 84, PAPER);
      const press = u > 0.35 ? 1 : 0;
      s += rect(320, 860 + press * 6, 440, 100, press ? c("#1f7a52") : c("#2d9466"), 50) + text(a.button || "DRAFT", 540, 930 + press * 6, 62, PAPER);
    } else if (a.screen === "alert") {
      const dy = Math.min(1, u / 0.18);
      s += text(a.time || "7:05", 540, 450, 140, INK) + `<g transform="translate(0,${(1 - dy) * -120})">` + rect(250, 560, 580, 230, c("#16264a"), 40) + ell(330, 640, 34, 34, RED, 7) +
        text(a.head || "", 590, 665, 60, PAPER) + text(a.name || "", 540, 750, 72, RED) + "</g>";
    }
    s += rect(440, 280, 200, 44, INK, 22, 0) + "</g>";
    s += hand(a.screen === "draft" ? 720 - (u > 0.35 ? 20 : 0) : 160, a.screen === "draft" ? 900 : 880);
    return s;
  }
  function tv(u, a) {
    let s = full(c("#0a1124"));
    const f = 0.16 + 0.06 * rnd(Math.floor(u * 9));
    s += `<ellipse cx="540" cy="640" rx="700" ry="560" fill="${c("#6d93dc")}" opacity="${f}"/>`;
    s += rect(110, 300, 860, 560, c("#060a14"), 30, 16) + `<svg x="140" y="330" width="800" height="500" viewBox="0 330 1080 675">${field(u, { number: a.number, size: 0.62, snow: a.snow })}</svg>`;
    s += path("M470 860 L440 960 L640 960 L610 860", c("#060a14"));
    s += path("M-40 1080 L1120 1080", "none", 10);
    // the backs of two heads on the couch
    s += ell(300, 1420, 180, 200, c("#1c2c50")) + ell(770, 1450, 160, 185, c("#14305a"));
    s += path("M-40 1500 Q540 1420 1120 1500 L1120 1960 L-40 1960 Z", c("#223a68"));
    return s;
  }
  function calendar(u, a) {
    let s = room(u);
    const pages = a.pages || ["WEEK 1"], each = a.each || 0.5;
    const i = Math.min(pages.length - 1, Math.floor(u / each)), v = (u - i * each) / each;
    const sheet = (label, mark) => rect(220, 420, 640, 640, PAPER, 30, 13) + rect(220, 420, 640, 150, c("#1f6b4a"), 30, 13) + text(label, 540, 790, 120, INK) +
      (mark ? text(mark, 540, 960, 120, RED) : "");
    s += sheet(pages[i], a.mark);
    if (i > 0 && v < 0.35) s += `<g transform="translate(540,420) rotate(${v * 110}) scale(1,${1 - v * 2}) translate(-540,-420)">${sheet(pages[i - 1], a.mark)}</g>`;
    for (const x of [360, 720]) s += path(`M${x} 370 L${x} 470`, "none", 22);
    return s;
  }
  function standings(u, a) {
    let s = room(u);
    s += rect(130, 280, 820, 760, c("#16264a"), 36, 13) + text(a.head || "STANDINGS", 540, 390, 84, PAPER);
    (a.rows || []).forEach((r, i) => {
      const y = 440 + i * 112, you = r === "You";
      s += rect(170, y, 740, 96, you ? RED : c("#27406a"), 22, 8) + text(`${i + 1}.  ${r}`, 540, y + 68, 60, PAPER);
    });
    return s;
  }
  function board(u, a) {
    let s = room(u);
    s += rect(60, 260, 960, 800, c("#6a4630"), 20, 13);
    const cols = [c("#2d5c9e"), c("#1f7a52"), c("#6b4a86"), c("#4a6173")];
    for (let y = 0; y < 6; y++) for (let x = 0; x < 4; x++) if (y < 1 || rnd(x + y * 7) > 0.35) s += rect(95 + x * 230, 295 + y * 124, 200, 100, cols[x], 12, 7);
    if (a.name) {
      const k = 1 + 0.03 * Math.sin(u * 6);
      s += `<g transform="translate(540,660) scale(${k}) rotate(-3)">` + rect(-330, -90, 660, 180, GOLD, 22, 12) + text(a.name, 0, 30, 90, INK) + "</g>";
    }
    return s;
  }
  function search(u, a) {
    let s = full(c("#0c1530"));
    const q = a.query || "", n = Math.min(q.length, Math.floor(Math.max(0, u - 0.3) / 0.09));
    s += rect(100, 420, 880, 150, PAPER, 75, 13) + ell(190, 488, 32, 32, "none", 12) + path("M214 514 L250 548", "none", 14) +
      text(q.slice(0, n) + (Math.floor(u * 2) % 2 ? "" : "|"), 600, 525, 76, INK);
    ["qwertyuiop", "asdfghjkl", "zxcvbnm"].forEach((row, j) => [...row].forEach((ch, i) => {
      const x = 540 - row.length * 50 + i * 100, y = 660 + j * 130, on = n > 0 && n < q.length && q[n - 1].toLowerCase() === ch;
      s += rect(x + 6, y, 88, 110, on ? PAPER : c("#27406a"), 18, 7) + text(ch, x + 50, y + 76, 56, on ? INK : PAPER);
    }));
    return s;
  }
  /** One person, close, in the living room. */
  function face(u, a) {
    return room(u, a.wall || "#1b3157") + person(a.who || "you", 540, 700, a.size || 1.12, a.expr || "tired", u, { look: a.look || 0 });
  }

  // ---------- the spinner ----------
  /** A globe-sized ball turning on its long axis. turn: radians; speed: 0..1 for the smear. */
  function ball(kind, cx, cy, turn, speed) {
    if (kind === "basketball") {
      const k = Math.sin(turn) * 150;
      return ell(cx, cy, 250, 250, c("#d9772f"), 16) + path(`M${cx - 250} ${cy} L${cx + 250} ${cy} M${cx + k} ${cy - 250} Q${cx - k} ${cy} ${cx + k} ${cy + 250}`, "none", 14) +
        path(`M${cx - 160} ${cy - 192} Q${cx - 40 + k / 2} ${cy} ${cx - 160} ${cy + 192} M${cx + 160} ${cy - 192} Q${cx + 40 + k / 2} ${cy} ${cx + 160} ${cy + 192}`, "none", 14);
    }
    const body = "M-390 0 Q-210 -236 0 -236 Q210 -236 390 0 Q210 236 0 236 Q-210 236 -390 0 Z";
    let g = `<g transform="translate(${cx},${cy}) rotate(-14)"><clipPath id="ballclip"><path d="${body}"/></clipPath>` + path(body, c("#8d4a2a"), 0) + `<g clip-path="url(#ballclip)">`;
    g += ell(0, 150, 430, 150, c("#6d3620"), 0) + ell(-90, -140, 200, 60, c("#a8603a"), 0);
    for (let i = 0; i < 4; i++) {   // four seams round the long axis; the first one carries the laces
      const th = turn + i * Math.PI / 2, y = Math.sin(th) * 215, front = Math.cos(th);
      if (front <= 0.02) continue;
      g += path(`M-390 0 Q0 ${y * 2.05} 390 0`, "none", 5 + 6 * front);
      if (i === 0) {
        const h = 92 * front;
        g += path(`M-130 ${y * 0.985} L130 ${y * 0.985}`, "none", 30 * front + 6, `stroke="${PAPER}"`).replace(`stroke="${INK}"`, "");
        for (let j = -3; j <= 3; j++) g += path(`M${j * 38} ${y - h / 2} L${j * 38} ${y + h / 2}`, "none", 26) + path(`M${j * 38} ${y - h / 2} L${j * 38} ${y + h / 2}`, "none", 13, `stroke="${PAPER}"`).replace(`stroke="${INK}"`, "");
      }
    }
    for (const x of [-255, 255]) g += path(`M${x} -250 Q${x * 1.16} 0 ${x} 250`, "none", 46, `stroke="${c("#eef2f7")}"`).replace(`stroke="${INK}"`, "");
    for (let i = 0; i < 16 && speed > 0.25; i++) {
      const y = -210 + ((i * 53 + turn * 140) % 420), x = -280 + rnd(i) * 420;
      g += `<path d="M${x} ${y} l${60 + 140 * speed} 0" stroke="${PAPER}" stroke-width="7" stroke-linecap="round" opacity="${0.22 * speed}"/>`;
    }
    return g + "</g>" + path(body, "none", 18) + "</g>";
  }

  const SCENES = { face, table, field, phone, tv, calendar, standings, board, search };
  root.KIT = { SCENES, sky, ball, person, text, c, GOLD, RED, INK, PAPER, drain: (k) => { K = k; } };
})(typeof window === "undefined" ? globalThis : window);

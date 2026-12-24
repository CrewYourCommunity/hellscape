/* Top-down sprites, drawn as shapes. Each faces right, centred on 0,0. */
const INK = "#1d2b2f", SHIP = "#a3adb0", DECK = "#c6cdcc", DARK = "#5e6a6e";
function poly(g, pts, fill, stroke) { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1.2; g.stroke(); } }
function box(g, x, y, w, h, fill) { g.fillStyle = fill; g.fillRect(x, y, w, h); }
function dot(g, x, y, r, fill) { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
function hull(g, L, B, fill) {
  const p = () => { g.beginPath(); g.moveTo(-L / 2, -B * 0.42); g.lineTo(L * 0.12, -B / 2); g.quadraticCurveTo(L * 0.38, -B * 0.42, L / 2, 0); g.quadraticCurveTo(L * 0.38, B * 0.42, L * 0.12, B / 2); g.lineTo(-L / 2, B * 0.42); g.closePath(); };
  g.save(); g.translate(3, 4); p(); g.fillStyle = "rgba(6,28,40,.35)"; g.fill(); g.restore();
  p(); g.fillStyle = fill; g.fill(); g.strokeStyle = "#4b575b"; g.lineWidth = 1.2; g.stroke();
}
const SHIPS = {
  escort(g) {
    hull(g, 84, 17, SHIP); box(g, -40, -6, 17, 12, DECK); dot(g, -31, 0, 4, "#8b979a");
    box(g, -20, -5, 13, 10, DARK); box(g, -4, -6, 15, 12, DECK); box(g, 1, -4, 7, 8, DARK); box(g, 13, -4, 8, 8, "#7d898c");
    dot(g, 28, 0, 3.4, DARK); g.strokeStyle = DARK; g.lineWidth = 1.6; g.beginPath(); g.moveTo(28, 0); g.lineTo(37, 0); g.stroke(); box(g, -4, -6, 15, 1.5, "#eef1ee");
  },
  transport(g, f) {
    hull(g, 96, 24, SHIP); poly(g, [[-46, -9], [-4, -9], [-4, 9], [-46, 9]], "#87938f"); g.strokeStyle = "#e6e9e2"; g.lineWidth = 1; for (const x of [-36, -16]) { g.beginPath(); g.arc(x, 0, 5, 0, 7); g.stroke(); }
    box(g, 0, -10, 20, 20, DECK); box(g, 4, -7, 8, 14, DARK); box(g, 0, -10, 20, 2, "#eef1ee"); box(g, 24, -5, 9, 10, "#7d898c");
    for (let i = 0; i < Math.min(8, f?.cargo ?? 5); i++) box(g, -44 + i * 5, 5.5, 3.4, 3, "#c23b2e");
  },
  sweeper(g) { hull(g, 50, 13, "#b4bdba"); box(g, -4, -4.5, 13, 9, DECK); box(g, 0, -3, 5, 6, DARK); g.strokeStyle = DARK; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-22, -5); g.lineTo(-10, 0); g.lineTo(-22, 5); g.stroke(); dot(g, -19, 0, 2.2, "#d9822b"); },
  craft(g) {
    g.save(); g.translate(2, 3); poly(g, [[-14, -6], [11, -6], [14, -4], [14, 4], [11, 6], [-14, 6]], "rgba(6,28,40,.35)"); g.restore();
    poly(g, [[-14, -6], [11, -6], [14, -4], [14, 4], [11, 6], [-14, 6]], "#7f8c86", "#3f4b4b"); box(g, -4, -3.8, 14, 7.6, "#55615c"); box(g, -1, -2.6, 7, 5.2, "#8a9068"); box(g, -13, -4, 6, 8, DECK); box(g, 11.5, -4, 2, 8, "#c23b2e");
  },
};
Object.assign(SHIPS, {
  hover(g) {
    const p = o => { g.beginPath(); g.roundRect(-18 + o, -11 + o, 36, 22, 8); }; g.fillStyle = "rgba(6,28,40,.35)"; p(3); g.fill(); g.fillStyle = "#2f3a3c"; p(0); g.fill();
    box(g, -13, -7, 27, 14, "#8b968f"); box(g, -4, -5, 13, 10, "#5e6a5c"); box(g, 9, -4, 5, 8, DARK); for (const y of [-5, 5]) { dot(g, -13, y, 4.2, "#1d2b2f"); g.strokeStyle = "#d8ded8"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-13, y - 3.4); g.lineTo(-13, y + 3.4); g.stroke(); } box(g, 15, -4, 2, 8, "#c23b2e");
  },
  heli(g, f) {
    const up = f?.beached ? 3 : 12, body = c => { g.fillStyle = c; g.beginPath(); g.ellipse(4, 0, 13, 5.5, 0, 0, 7); g.fill(); g.fillRect(-20, -1.6, 14, 3.2); g.fillRect(-21, -5, 3, 10); };
    g.save(); g.rotate(-(f?.heading || 0)); g.translate(up * 0.7, up); g.rotate(f?.heading || 0); body("rgba(6,28,40,.35)"); g.restore();
    body("#5d6a55"); box(g, 9, -3.4, 5, 6.8, "#22302f"); dot(g, -2, 0, 2.2, "#c23b2e"); dot(g, 3, 0, 19, "rgba(235,240,235,.22)");
    g.strokeStyle = "#1d2b2f"; g.lineWidth = 1.8; const a = performance.now() / 45; for (const k of [0, 1.571]) { g.beginPath(); g.moveTo(3 - Math.cos(a + k) * 18, -Math.sin(a + k) * 18); g.lineTo(3 + Math.cos(a + k) * 18, Math.sin(a + k) * 18); g.stroke(); }
  },
});
const truck = (g, body) => { box(g, -14, -5, 34, 13, "rgba(20,24,16,.3)"); box(g, -17, -7, 26, 14, body); box(g, 10, -6, 9, 12, "#6b7450"); box(g, 15, -5, 3, 10, "#22302f"); };
const DEFS = {
  boat(g, t = 0) {
    [[-6, -11], [8, 1], [-8, 12]].forEach(([x, y], i) => { const b = Math.sin(t * 1.7 + i * 2) * 1.2; g.save(); g.translate(x, y + b); poly(g, [[-9, -3], [5, -4], [13, 1], [5, 6], [-9, 5]], "rgba(6,28,40,.35)"); poly(g, [[-11, -4], [4, -4], [12, 0], [4, 4], [-11, 4]], "#22373d", "#e8efe9"); box(g, -5, -2, 6, 4, "#e2a33b"); g.restore(); });
  },
  mines(g, t = 0, ammo = 6) {
    const p = [[-26, -14], [4, -26], [28, -6], [14, 20], [-16, 22], [-2, 0]];
    p.forEach(([x, y], i) => { if (i >= ammo) return; const b = Math.sin(t * 1.3 + i) * 1; dot(g, x + 2, y + 3 + b, 6, "rgba(6,28,40,.3)"); g.strokeStyle = "#1b2426"; g.lineWidth = 1.6; for (let k = 0; k < 4; k++) { const a = k * 0.785; g.beginPath(); g.moveTo(x - Math.cos(a) * 8, y + b - Math.sin(a) * 8); g.lineTo(x + Math.cos(a) * 8, y + b + Math.sin(a) * 8); g.stroke(); } dot(g, x, y + b, 5.5, "#2d3a3c"); dot(g, x - 1.6, y - 1.6 + b, 1.6, "#93a2a2"); });
  },
  missile(g) { truck(g, "#5d6746"); for (const y of [-5.5, -1.8, 1.9]) { box(g, -20, y, 25, 3, "#8b9468"); box(g, -20, y, 2.5, 3, "#c23b2e"); } },
  rocket(g) { truck(g, "#6d6a48"); box(g, -18, -8, 19, 16, "#4d5338"); for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) dot(g, -14 + i * 5.5, -5.4 + j * 3.6, 1.5, "#1f2618"); },
  fpv(g, t = 0) {
    poly(g, [[-15, -8], [-2, -10], [0, 7], [-13, 10]], "#7a7a50", "#4a4d30"); g.strokeStyle = "#4a4d30"; g.lineWidth = 1; g.beginPath(); g.moveTo(-8, -9); g.lineTo(-7, 8); g.stroke();
    for (const [x, y, s] of [[12, -9, 1], [14, 9, 1.1]]) quad(g, x, y, s, t);
  },
};
Object.assign(DEFS, {
  gun(g) {
    dot(g, 2, 3, 14, "rgba(20,24,16,.3)"); dot(g, 0, 0, 14, "#b7a878"); g.strokeStyle = "#8a7b52"; g.lineWidth = 3; g.setLineDash([5, 2]); g.beginPath(); g.arc(0, 0, 12.5, 0, 7); g.stroke(); g.setLineDash([]);
    box(g, 2, -2, 19, 4, "#2f3a34"); box(g, 18, -3, 4, 6, "#1d2b2f"); box(g, -7, -6.5, 12, 13, "#5d6746"); box(g, -4, -3, 5, 6, "#3c4530");
  },
  aa(g) {
    truck(g, "#66704e"); g.fillStyle = "#4d5338"; g.beginPath(); g.arc(-4, 0, 6, 0, 7); g.fill(); g.save(); g.translate(-4, 0); g.rotate(-0.5); for (const y of [-6.5, 3.5]) { box(g, -7, y, 18, 3, "#e8e4d2"); box(g, 9, y, 3, 3, "#c23b2e"); } g.restore(); g.strokeStyle = "#e8efe9"; g.lineWidth = 1.4; g.beginPath(); g.arc(-13, 0, 4, 1.2, 5); g.stroke();
  },
});
function quad(g, x, y, s, t) { g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = "#1d2b2f"; g.lineWidth = 1.8; g.beginPath(); g.moveTo(-5, -5); g.lineTo(5, 5); g.moveTo(5, -5); g.lineTo(-5, 5); g.stroke(); for (const [a, b] of [[-5, -5], [5, 5], [5, -5], [-5, 5]]) { dot(g, a, b, 3, "rgba(245,248,240,.65)"); } dot(g, 0, 0, 2.2, "#c23b2e"); g.restore(); }
function drawShot(g, p) {
  g.save(); g.translate(p.x, p.y); g.rotate(p.heading);
  if (p.type === "boat") { g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 2; g.beginPath(); g.moveTo(-30, -6); g.lineTo(-8, 0); g.lineTo(-30, 6); g.stroke(); poly(g, [[-9, -3.4], [3, -3.4], [10, 0], [3, 3.4], [-9, 3.4]], "#22373d", "#e8efe9"); }
  else if (p.type === "fpv") quad(g, 0, 0, 0.75, 0);
  else if (p.type === "gun") { box(g, -16, -1.2, 18, 2.4, "#ffe08a"); dot(g, 2, 0, 2, "#fff6d0"); }
  else {
    const L = p.type === "missile" ? 46 : 24, q = g.createLinearGradient(-L, 0, 0, 0); q.addColorStop(0, "rgba(255,255,255,0)"); q.addColorStop(1, "rgba(255,255,255,.85)");
    g.strokeStyle = q; g.lineWidth = p.type === "missile" ? 4 : 2.6; g.beginPath(); g.moveTo(-L, 0); g.lineTo(0, 0); g.stroke();
    box(g, -4, -1.6, p.type === "missile" ? 14 : 8, 3.2, "#f6f4ea"); dot(g, -5, 0, 2.6, "#ffb13d");
  }
  g.restore();
}

/* Draws the coast once, as a satellite-style picture. Invented beaches on Taiwan's west coast. */
function hash(x, y) { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  const p = hash(i, j), q = hash(i + 1, j), r = hash(i, j + 1), s = hash(i + 1, j + 1);
  return p + (q - p) * a + (r - p) * b + (p - q - r + s) * a * b;
}
const fbm = (x, y, n) => { let t = 0, a = 0.5; for (; n--; a /= 2, x *= 2.03, y *= 2.03) t += a * noise(x, y); return t; };
function ramp(stops, v) {
  let i = 1; while (i < stops.length - 1 && v > stops[i][0]) i++;
  const a = stops[i - 1], b = stops[i], t = clamp((v - a[0]) / (b[0] - a[0]), 0, 1);
  return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
}
const SEA = [[0, 196, 200, 168], [14, 150, 190, 172], [70, 98, 170, 166], [170, 58, 142, 150], [290, 38, 115, 134], [520, 26, 88, 114], [760, 20, 70, 98], [1200, 15, 54, 82]];
const FIELDS = [[122, 146, 74], [146, 160, 84], [104, 134, 70], [168, 160, 98], [88, 120, 66], [132, 152, 92]];

// What stands on each coast, in the order of COASTS. hill: rocky, wooded high ground (0 to 1) at each y.
const SCENERY = [
  { hill: y => bump(y, 10, 130), rock: y => bump(y, 20, 80), roads: [[[1300, 452], [1420, 446], [1610, 456]], [[1530, 450], [1520, 250], [1560, 90], [1550, -5]], [[1500, 452], [1515, 640], [1500, 905]], [[1310, 300], [1520, 268]], [[1312, 610], [1512, 630]]],
    villages: [[1345, 286], [1348, 622], [1540, 700], [1560, 250]] },
  { hill: y => headland(y), rock: y => headland(y), near: true, roads: [[[1280, 450], [1420, 446], [1610, 456]], [[1392, 250], [1385, 450], [1395, 660]], [[1530, 450], [1520, 250], [1540, -5]], [[1500, 452], [1515, 640], [1500, 905]]], noCoastRoad: true,
    villages: [], harborTown: true },
  { hill: y => bump(y, 450, 52), rock: y => bump(y, 450, 60), near: true, roads: [[[1310, 455], [1420, 446], [1610, 456]], [[1530, 450], [1520, 250], [1560, 90], [1550, -5]], [[1500, 452], [1515, 640], [1500, 905]], [[1310, 230], [1520, 215]], [[1308, 690], [1512, 700]]],
    villages: [[1350, 215], [1348, 700], [1540, 760], [1560, 130], [1350, 90]] },
];
function shoreDistance() { // true distance to the waterline on a coarse grid, for coasts that turn sharply
  const S = 8, gw = W / S + 2, gh = Math.ceil(H / S) + 2, a = new Float32Array(gw * gh);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const x = i * S, y = j * S, sea = x < coastX(y); let m = 9e9;
    for (let k = -42; k <= 42; k++) { const q = coastX(y + k * 8), dx = sea ? Math.max(0, q - x) : Math.max(0, x - q), v = dx * dx + k * k * 64; if (v < m) m = v; }
    a[j * gw + i] = Math.sqrt(m);
  }
  return (x, y) => { const i = x / S | 0, j = y / S | 0, u = x / S - i, v = y / S - j, o = j * gw + i; return (a[o] * (1 - u) + a[o + 1] * u) * (1 - v) + (a[o + gw] * (1 - u) + a[o + gw + 1] * u) * v; };
}

function buildMap(level) {
  const SC = SCENERY[level], near = SC.near && shoreDistance();
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d"), im = g.createImageData(W, H), px = im.data;
  for (let y = 0; y < H; y++) {
    const cx = coastX(y), high = SC.hill(y), rocky = SC.rock(y);
    for (let x = 0; x < W; x++) {
      const flat = cx - x, d = near ? (flat > 0 ? 1 : -1) * Math.min(Math.abs(flat), near(x, y)) : flat, hill = near && level === 2 ? high * clamp(1.6 + flat / 150, 0, 1) : high, n = fbm(x / 60, y / 60, 4), f = hash(x, y) - 0.5; let col;
      if (d > 0) {
        const bars = 34 * Math.sin((d + 60 * n) / 26) * Math.exp(-d / 130); // sandbars under the shallows
        const rock = rocky * Math.exp(-d / 40);
        col = ramp(SEA, Math.max(0, d * (0.72 + 0.56 * n) + bars * 0.6));
        const swell = (noise((x + y * 0.5) / 7, (y - x * 0.35) / 22) - 0.5) * 9 + f * 5;
        col = [col[0] * (1 - rock * 0.4) + swell, col[1] * (1 - rock * 0.35) + swell, col[2] * (1 - rock * 0.35) + swell];
      } else {
        const i = -d, sand = 62 + 26 * n - 40 * hill;
        if (i < sand) {
          col = ramp([[0, 160, 146, 114], [12, 196, 178, 138], [30, 224, 207, 166], [90, 214, 196, 152]], i);
          if (hill > 0.45) col = [120 + 60 * n, 112 + 56 * n, 98 + 46 * n];
        } else if (i < sand + 20 + 14 * n || hill * 1.3 + n * 0.5 > 0.95) {
          const t = fbm(x / 9, y / 9, 3), l = (fbm((x - 2) / 26, (y - 2) / 26, 3) - fbm((x + 2) / 26, (y + 2) / 26, 3)) * 160; // lit from the north-west
          col = [48 + 46 * t - l, 74 + 50 * t - l, 44 + 30 * t - l];
        } else {
          const r = 0.21, u = x * Math.cos(r) + y * Math.sin(r), v = y * Math.cos(r) - x * Math.sin(r);
          const row = Math.floor(v / 34), off = hash(row, 5) * 60, cell = Math.floor((u + off) / 62), h = hash(cell, row + 90);
          const eu = ((u + off) % 62 + 62) % 62, ev = (v % 34 + 34) % 34, edge = eu < 2 || ev < 2;
          if (edge) col = [168, 158, 118];
          else if (h > 0.72 && y > 520) { const s = eu < 5 || ev < 5 ? -16 : 0; col = [70 + s + 16 * n, 112 + s + 16 * n, 112 + s + 14 * n]; } // fishponds
          else { const p = FIELDS[Math.floor(h * 6)], s = Math.sin(v * (h > 0.4 ? 1.4 : 0.9)) * 5 + (n - 0.5) * 26; col = [p[0] + s, p[1] + s, p[2] + s]; }
        }
        col = col.map(k => k + f * 12);
      }
      if (x > cx - 5) { // river
        const q = Math.abs(y - riverY(x)) - 15 - n * 6;
        if (q < 0) col = [92 + 14 * n, 136 + 14 * n, 126 + 14 * n]; else if (q < 6 && d < 0) col = [178, 166, 124];
      }
      const o = (y * W + x) * 4; px[o] = col[0]; px[o + 1] = col[1]; px[o + 2] = col[2]; px[o + 3] = 255;
    }
  }
  g.putImageData(im, 0, 0);

  // Roads, then the town around the supply depot
  const line = (pts, w, s) => { g.strokeStyle = s; g.lineWidth = w; g.lineJoin = g.lineCap = "round"; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke(); };
  const coastRoad = []; for (let y = 130; y <= H + 10; y += 12) if (!SC.noCoastRoad) coastRoad.push([shoreX(level === 2 && Math.abs(y - 450) < 110 ? 335 : y) + 122 + 6 * Math.sin(y / 40), y]);
  const roads = [coastRoad, ...SC.roads].filter(q => q.length);
  for (const r of roads) line(r, 8, "#6e6a58"); for (const r of roads) line(r, 5, "#b9b3a0");
  const roofs = ["#c9c4b8", "#a9553f", "#8f9ba0", "#dcd8cc", "#6f8f9a", "#b98263"];
  const house = (x, y, w, h, i) => { g.fillStyle = "rgba(20,24,20,.38)"; g.fillRect(x + 3, y + 3, w, h); g.fillStyle = roofs[i % 6]; g.fillRect(x, y, w, h); g.fillStyle = "rgba(255,255,255,.22)"; g.fillRect(x, y, w, 2); g.fillStyle = "rgba(0,0,0,.14)"; g.fillRect(x, y + h / 2, w, h / 2); };
  let i = 0;
  for (let y = 372; y < 540; y += 17) for (let x = 1412; x < 1590; x += 19) { const h = hash(x, y); if (Math.abs(y + 6 - 450) < 14 || Math.abs(x + 6 - 1512) < 13 || (Math.abs(x - 1494) < 34 && Math.abs(y - 452) < 34) || h < 0.2) continue; house(x + h * 4, y + h * 3, 9 + h * 7, 8 + h * 5, Math.floor(h * 97)); i++; }
  for (const [vx, vy] of SC.villages) for (let k = 0; k < 9; k++) house(vx + (k % 3) * 17, vy + 12 + Math.floor(k / 3) * 15, 9 + hash(k, vx) * 5, 9, k + vx);
  // Breakwaters, jetties and the harbor
  const mole = (p, w) => { line(p.map(([x, y]) => [x + 3, y + 4]), w + 2, "rgba(6,28,40,.35)"); line(p, w, "#77736a"); line(p, w * 0.55, "#aaa598"); };
  if (level === 0) { const e = shoreX(768); mole([[e + 4, 768], [e - 50, 760], [e - 78, 778]], 9); }
  for (const w of COAST.walls) mole(w, 17);
  if (SC.harborTown) {
    for (let y = 290; y < 620; y += 18) for (let x = 1345; x < 1400; x += 20) { const h = hash(x, y); if (Math.abs(x + 6 - 1388) < 14 || Math.abs(y + 6 - 450) < 14 || h < 0.18) continue; house(x + h * 4, y + h * 3, 10 + h * 6, 9 + h * 5, Math.floor(h * 97)); }
    const { x, y } = COAST.dock, q = coastX(y) + 40; // the quay, two piers, sheds and cranes
    g.fillStyle = "rgba(6,28,40,.35)"; g.fillRect(x + 4, y - 76, q - x, 160); g.fillStyle = "#8d8a7c"; g.fillRect(x, y - 80, q - x, 160); g.fillStyle = "#a5a192"; g.fillRect(x + 4, y - 76, q - x - 8, 152);
    for (const k of [-1, 1]) { g.fillStyle = "rgba(6,28,40,.3)"; g.fillRect(x - 56, y + k * 64 - 5, 60, 16); g.fillStyle = "#8d8a7c"; g.fillRect(x - 60, y + k * 64 - 8, 62, 16); house(x + 34, y + k * 50 - 14, 34, 26, 2); g.fillStyle = "#c98a2e"; g.fillRect(x + 3, y + k * 28 - 3, 26, 5); g.fillRect(x + 12, y + k * 28 - 9, 5, 17); }
  }
  // Depot
  g.fillStyle = "rgba(20,24,20,.35)"; g.fillRect(DEPOT.x - 21, 431, 50, 48); g.fillStyle = "#8d8a7c"; g.fillRect(DEPOT.x - 26, 426, 50, 48);
  for (let k = 0; k < 3; k++) house(DEPOT.x - 22 + k * 15, 430, 11, 16, 2);
  return c;
}

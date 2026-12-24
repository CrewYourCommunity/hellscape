{
const $ = id => document.getElementById(id), cv = $("map"), ctx = cv.getContext("2d"), TYPES = Object.keys(STATS.defenders);
const STILL = matchMedia("(prefers-reduced-motion: reduce)").matches;
const PRIORITY = { near: "Closest to shore", craft: "Landing craft", big: "Big ships" };
const PLURAL = { escort: ["escort warship", "escort warships"], sweeper: ["minesweeper", "minesweepers"], transport: ["landing ship", "landing ships"], craft: ["landing craft", "landing craft"], hover: ["hovercraft", "hovercraft"], heli: ["helicopter", "helicopters"] };
const FACES_SEA = ["missile", "rocket", "gun", "aa"], LAST = STATS.levels.length - 1; // these sprites are flipped to face left
const KEY = "heisong-save", CAMPAIGN = "heisong-campaign", saveKey = l => l ? `${KEY}-${l}` : KEY;
let game = new Game(Date.now() | 0), tool = null, selected = null, mouse = null, paused = false, speed = 1, waveSave = null;
let fx = [], wrecks = [], clock = 0, scale = 1, last = 0, msgTimer = 0, lastPanel = "", demo = null, cam = null, zoom = 1;
let terrain = null; const terrains = [];
function setGame(g) { game = g; useCoast(g.level); terrain = terrains[g.level] ??= buildMap(g.level); }
setGame(game);

/* ---- saving ---- */
const valid = d => !!d && (d.v === 1 || d.v === 2) && !!STATS.levels[d.level || 0]?.waves[d.wave] && d.units.every(u => STATS.defenders[u.type]);
function read(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }
function write(k, d) { try { d ? localStorage.setItem(k, JSON.stringify(d)) : localStorage.removeItem(k); } catch {} }
function saved(level) { const d = read(saveKey(level)); return valid(d) && (d.level || 0) === level ? d : null; } // one saved game per beach
function store(d) { waveSave = d; write(saveKey(game.level), d); }
// held[beach]: "normal" or "hard" once won. carry[beach]: bonus earned there for the next beach.
let campaign = { held: [], carry: [], hard: false, ...read(CAMPAIGN) };
const keepCampaign = () => write(CAMPAIGN, campaign);

/* ---- drawing ---- */
function fit() {
  const s = $("stage"), narrow = innerWidth <= 960;
  const w = narrow ? (demo ? s.clientWidth : Math.max(s.clientWidth, 540)) : Math.min(s.clientWidth, s.clientHeight * W / H);
  scale = w / W; cv.style.width = w + "px"; cv.style.height = w * H / W + "px";
  const r = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(w * r); cv.height = Math.round(w * r * H / W);
}
const fontPx = n => Math.max(n, 13 / scale) / zoom; // zoom is 1 outside the demo
function coastPath(off, y0 = -10, y1 = H + 10, f = shoreX) { ctx.beginPath(); for (let y = y0; y <= y1; y += 8) ctx.lineTo(f(y) - off, y); }
function label(t, x, y, size = 17, align = "center", fill = "#fff") {
  ctx.font = `600 ${fontPx(size)}px "Barlow Semi Condensed", "Arial Narrow", sans-serif`; ctx.textAlign = align; ctx.lineJoin = "round";
  ctx.strokeStyle = fill === "#fff" ? "rgba(10,40,54,.7)" : "rgba(255,255,255,.85)"; ctx.lineWidth = 4 / zoom; ctx.strokeText(t, x, y); ctx.fillStyle = fill; ctx.fillText(t, x, y);
}
function draw() {
  const r = cv.width / W; zoom = cam ? W / cam.w : 1;
  const vx = cam ? clamp(cam.x - cam.w / 2, 0, W - cam.w) : 0, vh = H / zoom, vy = cam ? clamp(cam.y - vh / 2, 0, H - vh) : 0;
  ctx.setTransform(r * zoom, 0, 0, r * zoom, -vx * r * zoom, -vy * r * zoom); ctx.drawImage(terrain, 0, 0);
  // surf rolling in
  for (let i = 0; i < 3; i++) { const p = ((STILL ? 0.3 : clock * 0.09) + i / 3) % 1; coastPath(52 * (1 - p) - 2, -10, H + 10, coastX); ctx.strokeStyle = `rgba(255,255,255,${0.65 * Math.sin(p * Math.PI)})`; ctx.lineWidth = 2 + 3 * p; ctx.setLineDash([60, 14, 110, 26]); ctx.lineDashOffset = i * 70; ctx.stroke(); }
  if (game.dock) { const k = game.dock; ctx.drawImage(terrain, k.x, k.y - 80, 70, 160, k.x, k.y - 80, 70, 160); } // no surf over the quay
  // zones
  const ok = tool && STATS.defenders[tool].zones;
  if (ok) for (const k in STATS.zones) { const z = STATS.zones[k]; if (ok.includes(k)) continue; ctx.beginPath(); for (let y = -10; y <= H + 10; y += 10) ctx.lineTo(k === "outer" ? -10 : zoneEdge(z.from, y), y); for (let y = H + 10; y >= -10; y -= 10) ctx.lineTo(zoneEdge(z.to, y), y); ctx.fillStyle = "rgba(16,34,42,.5)"; ctx.fill(); }
  ctx.setLineDash([12, 9]); ctx.lineDashOffset = 0; ctx.lineWidth = 2; ctx.strokeStyle = "rgba(255,255,255,.6)";
  for (const k of ["outer", "middle", "beach", "inland"]) { coastPath(0, -10, H + 10, y => zoneEdge(STATS.zones[k].to, y)); ctx.stroke(); }
  ctx.setLineDash([]);
  const ly = vy + vh - 22 / zoom; for (const [k, x] of [["outer", 230], ["middle", 650], ["shallows", 985], ["beach", 1190], ["inland", 1330], ["rear", 1480]]) {
    if (!cam && !game.level) { label(STATS.zones[k].name, x, ly); continue; }
    const z = STATS.zones[k], a = Math.max(vx, k === "outer" ? 0 : zoneEdge(z.from, ly)), b = Math.min(vx + W / zoom, zoneEdge(z.to, ly)); // keep names inside the zoomed view
    if ((b - a) * zoom * scale > 62) label(z.name, (a + b) / 2, ly);
  }
  if (game.phase === "prep") drawIntel();

  for (const w of wrecks) { ctx.save(); ctx.globalAlpha = clamp(w.life / 5, 0, 1) * 0.75; dot(ctx, w.x, w.y, STATS.attackers[w.kind].length * 0.45, "rgba(20,30,34,.35)"); ctx.translate(w.x, w.y); ctx.rotate(w.heading + 0.25); ctx.scale(0.95, 0.75); ctx.filter = "none"; SHIPS[w.kind](ctx, { cargo: 0 }); ctx.globalAlpha *= 0.55; box(ctx, -STATS.attackers[w.kind].length / 2, -9, STATS.attackers[w.kind].length, 18, "#1b2a30"); ctx.restore(); }
  for (const u of game.units) if (u.type === "mines") drawUnit(u);
  for (const f of game.foes) drawFoe(f);
  for (const u of game.units) if (u.type !== "mines") drawUnit(u);
  for (const c of game.crews) { ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.heading); if (offshore(c.x, c.y) > 0) { poly(ctx, [[-11, -4], [5, -4], [12, 0], [5, 4], [-11, 4]], "#fbf7ea", INK); } else { box(ctx, -9, -5, 13, 10, "#fbf7ea"); box(ctx, 5, -4, 6, 8, "#1c5a73"); ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.strokeRect(-9, -5, 20, 10); } box(ctx, -5, -1.2, 6, 2.4, "#a81e63"); box(ctx, -3.2, -3, 2.4, 6, "#a81e63"); ctx.restore(); }
  for (const p of game.shots) if (!(p.delay > 0)) drawShot(ctx, p);
  label("Supply depot", DEPOT.x, 420, 15);
  if (game.dock) label(game.dock.taken ? "Dock captured" : game.dock.count ? `Dock: ${game.dock.count} of ${game.L.captureAt} landings` : "Dock", game.dock.x + 26, game.dock.y - 88, 16, "center", game.dock.taken ? "#a81e63" : "#fff");
  drawFx();
  const u = game.unit(selected); if (u) ring(u.x, u.y, u.type, "#fff");
  if (tool && mouse) {
    const bad = game.placeProblem(tool, mouse.x, mouse.y); ring(mouse.x, mouse.y, tool, bad ? "#ff8d7a" : "#fff");
    ctx.save(); ctx.globalAlpha = bad ? 0.45 : 0.9; ctx.translate(mouse.x, mouse.y); size(tool); DEFS[tool](ctx, clock); ctx.restore();
    if (bad) label(bad, clamp(mouse.x, 170, W - 200), mouse.y - 48);
  }
  if (demo) drawDemo(vx, vy, vh);
  else if (paused && game.phase === "wave") label("Paused. You can still give orders.", 700, 60, 30);
}
// drawn larger than life so they read on a small map; trucks face the sea
function size(t) { const k = t === "mines" ? 1 : 1.4; ctx.scale(FACES_SEA.includes(t) ? -k : k, k); }
function ring(x, y, type, col) {
  const s = STATS.defenders[type]; ctx.beginPath(); ctx.arc(x, y, s.range, 0, 7); ctx.fillStyle = "rgba(255,255,255,.09)"; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.stroke();
  if (s.minRange) { ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.arc(x, y, s.minRange, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
}
function drawIntel() {
  for (const g of game.L.waves[game.wave].groups) {
    if (g.type !== "transport" && !STATS.attackers[g.type].lands) continue;
    const n = Math.min(g.count, 4);
    for (let i = 0; i < n; i++) {
      const y1 = g.lane[0] + (g.lane[1] - g.lane[0]) * (n > 1 ? i / (n - 1) : 0.5), y0 = 450 + (y1 - 450) * 1.15, a = STATS.attackers[g.type], x1 = shoreX(y1) + (a.air ? 120 : -60);
      ctx.strokeStyle = ctx.fillStyle = "rgba(255,196,224,.85)"; ctx.lineWidth = 3; ctx.setLineDash([16, 12]); ctx.beginPath(); for (let x = 20; x <= x1 - 14; x += 12) ctx.lineTo(x, routeY(x, 20, y0, x1, y1, a.air)); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - 20, y1 - 9); ctx.lineTo(x1 - 20, y1 + 9); ctx.fill();
    }
  }
}
function drawUnit(u) {
  const s = STATS.defenders[u.type];
  ctx.save(); ctx.translate(u.x, u.y);
  if (u.type === "mines") { ctx.beginPath(); ctx.arc(0, 0, s.range, 0, 7); ctx.strokeStyle = "rgba(255,255,255,.3)"; ctx.lineWidth = 1.5; ctx.setLineDash([4, 7]); ctx.stroke(); ctx.setLineDash([]); }
  if (u.deploy > 0) ctx.globalAlpha = 0.45;
  ctx.save(); size(u.type); DEFS[u.type](ctx, clock, u.ammo); ctx.restore(); ctx.globalAlpha = 1;
  if (u.deploy > 0) { ctx.beginPath(); ctx.arc(0, 0, 24, -1.57, -1.57 + 6.28 * (1 - u.deploy / u.deployTotal)); ctx.strokeStyle = "#fff"; ctx.lineWidth = 4; ctx.stroke(); }
  const w = 40, y = u.type === "mines" ? 32 : 24, gap = w / s.ammo; // one pip per round
  box(ctx, -w / 2 - 1.5, y - 1.5, w + 3, 7, "rgba(16,34,42,.75)");
  for (let i = 0; i < u.ammo; i++) box(ctx, -w / 2 + i * gap + 0.4, y, gap - 0.8, 4, u.ammo / s.ammo <= 0.3 ? "#ff9b5c" : "#fff");
  if (u.hp < s.health) { box(ctx, -w / 2 - 1.5, y + 6, w + 3, 5, "rgba(16,34,42,.75)"); box(ctx, -w / 2, y + 7, w * u.hp / s.health, 3, "#ff7d6b"); }
  ctx.restore();
  if (u.resupply) label("Resupply coming", u.x, u.y - 28, 13); else if (!u.ammo) label("Empty", u.x, u.y - 28, 15, "center", "#a81e63"); else if (u.hold) label("Holding fire", u.x, u.y - 28, 13);
}
function drawFoe(f) {
  const s = STATS.attackers[f.type], L = s.length;
  ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.heading);
  if (f.moving && !s.air) { const n = f.type === "craft" ? 1.6 : 0.9; ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = f.type === "craft" ? 2 : 3; ctx.beginPath(); ctx.moveTo(-L * (0.5 + n), -L * 0.32); ctx.quadraticCurveTo(-L * 0.4, -L * 0.14, L * 0.42, 0); ctx.quadraticCurveTo(-L * 0.4, L * 0.14, -L * (0.5 + n), L * 0.32); ctx.stroke(); }
  SHIPS[f.type](ctx, f);
  const hurt = 1 - f.hp / s.health;
  if (hurt > 0.35) for (let i = 0; i < 4; i++) { const p = ((STILL ? 0.4 : clock * 0.5) + i / 4) % 1; dot(ctx, -L * 0.1 - p * 26, -p * 12, 3 + p * 9, `rgba(40,42,42,${0.5 * hurt * (1 - p)})`); }
  ctx.restore();
  if (hurt > 0) { const w = Math.max(24, L * 0.6), y = f.y - (s.lands ? 18 : 24); box(ctx, f.x - w / 2 - 1, y - 1, w + 2, 5, "rgba(16,34,42,.75)"); box(ctx, f.x - w / 2, y, w * Math.max(0, 1 - hurt), 3, "#ff7d6b"); }
  if (f.type === "escort") for (let i = 0; i < f.interceptors; i++) dot(ctx, f.x - 21 + i * 7, f.y + 17, 2.4, "#ffd873");
  if (f.beached) { ctx.beginPath(); ctx.arc(f.x, f.y, 19, -1.57, -1.57 + 6.28 * f.beached / (s.unload || STATS.unloadTime)); ctx.strokeStyle = "#c23b2e"; ctx.lineWidth = 4; ctx.stroke(); }
}
function drawFx() {
  for (const e of fx) {
    const p = 1 - e.life / e.max, q = 1 - p;
    if (e.k === "boom") {
      if (e.water) { ctx.strokeStyle = `rgba(255,255,255,${q * 0.8})`; ctx.lineWidth = 3 * q + 0.5; ctx.beginPath(); ctx.arc(e.x, e.y, e.size * (0.4 + p * 1.3), 0, 7); ctx.stroke(); dot(ctx, e.x, e.y, e.size * 0.7 * q, `rgba(240,250,250,${q})`); }
      else { dot(ctx, e.x + p * 6, e.y - p * 9, e.size * (0.5 + p), `rgba(52,48,44,${q * 0.5})`); dot(ctx, e.x, e.y, e.size * (0.4 + p * 0.5) * q * 1.6, `rgba(255,150,50,${q})`); dot(ctx, e.x, e.y, e.size * 0.5 * q, `rgba(255,240,190,${q})`); }
    } else if (e.k === "line") { ctx.strokeStyle = e.col; ctx.globalAlpha = q; ctx.lineWidth = e.w; ctx.setLineDash(e.dash || []); ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.tx, e.ty); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
    else if (e.k === "text") { ctx.globalAlpha = Math.min(1, q * 2); label(e.t, e.x, e.y - 20 - p * 24, 19, "center", e.col); ctx.globalAlpha = 1; }
  }
}
const add = (k, max, o) => fx.push({ k, max, life: max, ...o });
function handleEvents() {
  for (const e of game.events.splice(0)) {
    if (e.type === "boom") add("boom", 0.7, e);
    else if (e.type === "sunk") { wrecks.push({ ...e, life: 14 }); add("boom", 1.1, { x: e.x, y: e.y, size: STATS.attackers[e.kind].length * 0.45 }); }
    else if (e.type === "gun") { add("line", 0.18, { ...e, col: "#ffe08a", w: e.big ? 2.6 : 1.4, dash: [14, 10] }); add("boom", 0.4, { x: e.tx, y: e.ty, size: e.big ? 9 : 4 }); }
    else if (e.type === "intercept") { add("line", 0.3, { ...e, col: "#ffd873", w: 2 }); if (e.hit) add("boom", 0.5, { x: e.tx, y: e.ty, size: 11 }); }
    else if (e.type === "ashore") { add("text", 2.2, { x: e.x, y: e.y, t: "Ashore", col: "#a81e63" }); say(`${e.kind === "transport" ? "Troops unloaded on the dock" : `A ${PLURAL[e.kind][0]} unloaded`}. ${game.ashore} of ${game.L.maxAshore} ashore.`); }
    else if (e.type === "dock") say("They have the dock. Landing ships will sail straight to it.");
    else if (e.type === "resupplied") add("text", 1.6, { x: e.x, y: e.y, t: "Resupplied", col: "#fff" });
    else if (e.type === "empty") say(`${e.name} is out of ammunition.`);
    else if (e.type === "lost") { add("boom", 1.2, { x: e.x, y: e.y, size: 30 }); say(`${e.name} destroyed.`); }
    else if (e.type === "repelled") say("The fleet is turning back.");
    else if (e.type === "prep") { store(game.save()); say(`Wave ${game.wave} held. New budget: ${game.waveBudget(game.wave)}.`); }
    else if (e.type === "end") { if (game.phase === "won") won(); const g = game; setTimeout(() => { if (game === g) endDialog(); }, 700); }
  }
  if (fx.length > 250) fx.splice(0, fx.length - 250);
}
function say(t) { if (demo) return; const m = $("msg"); m.textContent = t; m.classList.add("show"); clearTimeout(msgTimer); msgTimer = setTimeout(() => m.classList.remove("show"), 3200); }

/* ---- panels ---- */
$("shop").innerHTML = TYPES.map((t, i) => { const s = STATS.defenders[t]; return `<button id="buy-${t}" data-t="${t}" aria-pressed="false" title="Shortcut: ${i + 1}"><canvas width="100" height="100"></canvas><b>${s.name} <span class="lim"></span></b><span class="cost">${s.cost}</span><small>${s.blurb}</small></button>`; }).join("");
for (const b of $("shop").children) {
  const g = b.firstChild.getContext("2d"), t = b.dataset.t, sea = STATS.defenders[t].zones.includes("middle");
  g.fillStyle = sea ? "#2f8598" : "#dccb9c"; g.fillRect(0, 0, 100, 100); g.translate(50, 50); const k = t === "mines" ? 1.35 : 2; g.scale(sea || t === "fpv" ? k : -k, k); DEFS[t](g);
  b.onclick = () => pick(t);
}
function pick(t) { tool = tool === t ? null : t; selected = null; panels(); }
// Panels refresh many times a second. Write a label only when it changes: replacing it mid-press makes the browser drop the click
function put(id, t) { const e = $(id); if (e.textContent !== String(t)) e.textContent = t; }
function panels() {
  if (demo) { demoPanel(); return; }
  const p = game.phase, u = game.unit(selected); if (!u) selected = null;
  put("wave", `${game.wave + 1} of ${game.L.waves.length}`); put("budget", game.budget); put("ashore", `${game.ashore} of ${game.L.maxAshore}`); put("name", `Hold ${game.L.name}`);
  $("ashoreBox").classList.toggle("warn", game.ashore >= game.L.maxAshore * 0.6);
  $("demoBtn").disabled = p === "won" || p === "lost"; $("go").hidden = p !== "prep"; put("go", `Start wave ${game.wave + 1}`);
  $("pause").disabled = p !== "wave" && p !== "clearing"; put("pause", paused ? "Resume" : "Pause"); $("pause").classList.toggle("on", paused); put("speed", speed + "x speed");
  for (const t of TYPES) { const b = $("buy-" + t), s = STATS.defenders[t]; b.hidden = !game.L.defenders.includes(t); b.setAttribute("aria-pressed", tool === t);
    const max = game.limit(t), n = game.count(t), lim = max < Infinity ? `${n} of ${max}` : ""; if (b.querySelector(".lim").textContent !== lim) b.querySelector(".lim").textContent = lim;
    b.disabled = b.hidden || game.budget < s.cost || n >= max || p === "won" || p === "lost"; if (b.disabled && tool === t) { tool = null; b.setAttribute("aria-pressed", false); } }
  const need = game.units.filter(o => o.ammo < STATS.defenders[o.type].ammo && !o.resupply && o.deploy <= 0), cost = need.reduce((a, o) => a + game.resupplyCost(o), 0);
  $("allSupply").disabled = !need.length || (p !== "prep" && p !== "wave"); put("allSupply", need.length ? `Resupply all (${cost})` : "All ammunition full");
  // Rebuild these only when they change, so a click never lands on a replaced button
  const key = JSON.stringify([p, game.level, game.wave, u && [u.id, u.ammo, Math.ceil(u.hp), u.hold, u.priority, !!u.resupply, u.deploy > 0, game.budget >= game.resupplyCost(u), u.kills]]);
  if (key === lastPanel) return; lastPanel = key;
  const w = game.L.waves[game.wave], n = {}, on = {}; for (const g of w.groups) { n[g.type] = (n[g.type] || 0) + g.count; if (g.cargo) { const c = g.carries || "craft"; on[c] = (on[c] || 0) + g.count * g.cargo; } }
  const carried = Object.keys(on).map(c => `<b>${on[c]}</b> ${c === "craft" ? "craft" : PLURAL[c][1]}`).join(" and ");
  $("intel").firstChild.textContent = p === "prep" ? "Next wave" : "This wave"; $("note").textContent = w.note;
  $("fleet").innerHTML = Object.keys(n).filter(k => PLURAL[k]).map(k => `<li><b>${n[k]}</b> ${PLURAL[k][n[k] > 1 ? 1 : 0]}${k === "transport" ? ` carrying ${carried}` : ""}</li>`).join("");
  $("order").hidden = !u; if (!u) return;
  const s = STATS.defenders[u.type], c = game.resupplyCost(u), bar = (v, m) => `<span class="bar ${v / m <= 0.3 ? "low" : ""}"><i style="width:${100 * v / m}%"></i></span>`, focus = document.activeElement?.id;
  $("order").innerHTML = `<h2>${s.name}</h2><div class="bars"><span>Ammunition</span>${bar(u.ammo, s.ammo)}<span>${u.ammo} of ${s.ammo}</span>${u.type === "mines" ? "" : `<span>Health</span>${bar(u.hp, s.health)}<span>${Math.ceil(u.hp)} of ${s.health}</span>`}</div>
    <p>${u.deploy > 0 ? "Setting up." : `Sunk so far: ${u.kills}.`}</p><div class="acts">
    <button id="o-supply" title="Shortcut: R" ${!c || u.resupply || u.deploy > 0 || game.budget < c ? "disabled" : ""}>${u.resupply ? "On its way" : c ? `Resupply (${c})` : "Fully supplied"}</button>
    <button id="o-hold" title="Shortcut: H" class="${u.hold ? "on" : ""}">${u.hold ? "Open fire" : "Hold fire"}</button>
    ${u.type === "mines" ? "" : `<button id="o-prio" title="Shortcut: T">Target first: ${PRIORITY[u.priority].toLowerCase()}</button>`}
    <button id="o-out">Withdraw (+${game.refund(u)})</button></div>`;
  $("o-supply").onclick = supply; $("o-hold").onclick = () => { game.toggleHold(selected); panels(); }; if ($("o-prio")) $("o-prio").onclick = () => { game.cyclePriority(selected); panels(); };
  $("o-out").onclick = () => { game.withdraw(selected); selected = null; panels(); };
  if (focus && focus.startsWith("o-")) $(focus)?.focus();
}
function supply() { const u = game.unit(selected); if (u && !game.resupply(u.id) && game.budget < game.resupplyCost(u)) say("Not enough budget to resupply."); panels(); }

/* ---- orders ---- */
const spot = e => { const b = cv.getBoundingClientRect(); return { x: (e.clientX - b.left) / b.width * W, y: (e.clientY - b.top) / b.height * H }; };
cv.addEventListener("pointermove", e => { mouse = demo || e.pointerType === "touch" ? null : spot(e); });
cv.addEventListener("pointerleave", () => { mouse = null; });
cv.addEventListener("contextmenu", e => { e.preventDefault(); if (demo) return; tool = selected = null; panels(); });
cv.addEventListener("click", e => {
  if (demo) return;
  const m = spot(e);
  if (tool) { const bad = game.placeProblem(tool, m.x, m.y); if (bad) say(bad + "."); else { const u = game.place(tool, m.x, m.y); if (u.deploy > 0) say(`${STATS.defenders[tool].name} ready in ${Math.ceil(u.deploy)} seconds.`); } }
  else { let best = null, d = Math.max(34, 24 / scale); for (const u of game.units) { const q = Math.hypot(u.x - m.x, u.y - m.y); if (q < d) { d = q; best = u; } } selected = best?.id ?? null; }
  panels();
});
let startedAt = -1e9;
$("go").onclick = () => { if (!game.units.length) { say("Place at least one defense first."); return; } store(game.save()); tool = null; paused = false; startedAt = performance.now(); game.startWave(); say(`Wave ${game.wave + 1} is coming.`); panels(); };
$("pause").onclick = e => { if (e.detail && performance.now() - startedAt < 600) return; /* a second fast click on Start lands here */ paused = !paused; panels(); };
$("speed").onclick = () => { speed = speed % 3 + 1; panels(); };
$("allSupply").onclick = () => { // emptiest first, as far as the budget goes
  let miss = 0; for (const u of [...game.units].sort((a, b) => a.ammo / STATS.defenders[a.type].ammo - b.ammo / STATS.defenders[b.type].ammo)) if (game.resupplyCost(u) && !u.resupply && u.deploy <= 0 && !game.resupply(u.id)) miss++;
  if (miss) say(`Budget ran out: ${miss} not resupplied.`); panels();
};
document.addEventListener("click", e => { if (e.detail) e.target.closest("button")?.blur(); }); // keeps Space for pause after a mouse click
addEventListener("keydown", e => {
  if ($("dlg").open || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === " ") { if (document.activeElement?.tagName === "BUTTON") return; e.preventDefault(); if (!$("pause").disabled) $("pause").click(); }
  else if (k === "enter") { if (["BUTTON", "SELECT"].includes(document.activeElement?.tagName) || e.repeat || demo || $("go").hidden) return; e.preventDefault(); $("go").click(); }
  else if (k === "f") $("speed").click();
  else if (demo) { if (k === "escape") endDemo(); else if (e.target.tagName !== "SELECT" && k === "arrowright") demoNext(); else if (e.target.tagName !== "SELECT" && k === "arrowleft") demoGo(demo.i - 1); }
  else if (TYPES[k - 1]) { if (!$("buy-" + TYPES[k - 1]).disabled) pick(TYPES[k - 1]); }
  else if (k === "escape") { tool = selected = null; panels(); }
  else if (selected && k === "r") supply(); else if (selected && (k === "h" || k === "t")) { k === "h" ? game.toggleHold(selected) : game.cyclePriority(selected); panels(); }
});

/* ---- dialogs ---- */
function dialog(html, acts) {
  const d = $("dlg"); d.innerHTML = html + `<div class="acts">${acts.map((a, i) => `<button id="d-${i}" class="${i ? "" : "main"}">${a[0]}</button>`).join("")}</div>`;
  acts.forEach((a, i) => $("d-" + i).onclick = () => { d.close(); a[1](); }); if (!d.open) d.showModal();
}
$("dlg").addEventListener("cancel", e => e.preventDefault());
function begin(g) { setGame(g); fx = []; wrecks = []; tool = selected = null; paused = false; lastPanel = ""; panels(); }
function thumb(c, level) { // a small chart of a beach
  const g = c.getContext("2d"), k = c.width / W; useCoast(level); g.fillStyle = "#1d5c75"; g.fillRect(0, 0, c.width, c.height);
  for (const [off, col] of [[-290, "#3a8c9b"], [0, "#dccb9c"], [70, "#7d9150"]]) { g.fillStyle = col; g.beginPath(); g.moveTo(c.width, 0); for (let y = 0; y <= H; y += 10) g.lineTo((shoreX(y) + off) * k, y * k); g.lineTo(c.width, c.height); g.fill(); }
  g.strokeStyle = "#77736a"; g.lineWidth = 3; g.lineCap = "round"; for (const w of COAST.walls) { g.beginPath(); w.forEach(p => g.lineTo(p[0] * k, p[1] * k)); g.stroke(); }
  useCoast(game.level);
}
const picture = (kind, foe) => `<canvas class="pic" data-${foe ? "foe" : "def"}="${kind}" width="140" height="100"></canvas>`;
function paint(root) { // fills in every picture() under root
  for (const c of root.querySelectorAll("canvas.pic")) {
    const { foe, def } = c.dataset, g = c.getContext("2d"), land = def && !STATS.defenders[def].zones.includes("middle"), k = foe ? Math.min(3, 120 / STATS.attackers[foe].length) : def === "mines" ? 1.35 : 2;
    g.fillStyle = land ? "#dccb9c" : "#2f8598"; g.fillRect(0, 0, 140, 100); g.translate(70, 50); g.scale(FACES_SEA.includes(def) ? -k : k, k); (foe ? SHIPS[foe] : DEFS[def])(g, foe ? { cargo: 5 } : 0);
  }
}
const bonusFor = l => l && campaign.held[l - 1] ? campaign.carry[l - 1] || 0 : 0;
function newBeach(level) { begin(new Game(Date.now() | 0, level, campaign.hard, bonusFor(level))); store(null); briefing(); }
function briefing() {
  const L = game.L, f = STATS.attackers[L.newFoe], d = STATS.defenders[L.newDef], watch = ["Watch the demo", () => startDemo(game.level, briefing)];
  dialog(`<p class="kicker">Beach ${game.level + 1} of ${LAST + 1}${game.hard ? ", Hard" : ""}</p><h2>${L.name}</h2><p>${L.brief}</p>
    ${f ? `<div class="new">${picture(L.newFoe, 1)}<p><b>New enemy: ${f.name.toLowerCase()}.</b> ${f.air ? "It flies over mines and rockets, and lands troops behind the beach." : "It is fast and glides over minefields without setting them off."}</p>${picture(L.newDef)}<p><b>New defense: ${d.name.toLowerCase()}.</b> ${d.blurb}</p></div>` : ""}
    ${L.captureAt ? `<p><b>Guard the dock.</b> If ${L.captureAt} landings happen beside it in one wave, landing ships can unload straight onto it.</p>` : ""}
    <p>${L.waves.length} waves. ${L.maxAshore} landings lose the beach.${L.limits ? " Each defense has a limit here, so you need a mix." : ""}</p>
    ${game.bonus ? `<p><b>+${game.bonus} budget</b> for the defenses that survived ${STATS.levels[game.level - 1].name}.</p>` : ""}`, [["Take command", () => {}], watch]);
  paint($("dlg"));
}
function intro() { // the campaign screen
  const busy = game.units.length && game.phase !== "won" && game.phase !== "lost";
  dialog(`<h2>Taiwan, 2028</h2><p>The elections are over and an invasion fleet has left China. No one is coming to help. Hold three beaches, one after another.</p>
    <fieldset class="beats"><legend>Difficulty for new games</legend><button data-hard="" aria-pressed="${!campaign.hard}">Normal</button><button data-hard="1" aria-pressed="${campaign.hard}">Hard: smaller budgets</button></fieldset>
    <ol class="beaches">${STATS.levels.map((L, i) => { const s = saved(i), h = campaign.held[i]; return `<li><canvas width="256" height="144"></canvas><div><h3>${i + 1}. ${L.name}</h3><p>${L.about} ${L.waves.length} waves.${h ? ` <b>Held${h === "hard" ? " on Hard" : ""}.</b>` : ""}</p></div>
      <div class="acts">${s ? `<button class="main" data-load="${i}">Continue wave ${s.wave + 1}${s.hard ? " (Hard)" : ""}</button><button data-new="${i}">Start over</button>` : `<button class="${i === next() ? "main" : ""}" data-new="${i}">Play</button>`}</div></li>`; }).join("")}</ol>`,
    [[busy ? "Back to the game" : "Watch the demo", busy ? () => {} : () => startDemo()], ...(busy ? [["Watch the demo", () => startDemo()]] : [])]);
  $("d-0").classList.remove("main"); $("dlg").insertAdjacentHTML("beforeend", "<small>These beaches and every number in the game are invented.</small>");
  $("dlg").querySelectorAll(".beaches canvas").forEach(thumb);
  for (const b of $("dlg").querySelectorAll("[data-hard]")) b.onclick = () => { campaign.hard = !!b.dataset.hard; keepCampaign(); intro(); $("dlg").querySelector(`[data-hard="${b.dataset.hard}"]`).focus(); };
  for (const b of $("dlg").querySelectorAll("[data-new]")) b.onclick = () => { $("dlg").close(); newBeach(+b.dataset.new); };
  for (const b of $("dlg").querySelectorAll("[data-load]")) b.onclick = () => { const s = saved(+b.dataset.load); $("dlg").close(); begin(Game.load(s)); waveSave = s; if (game.moved) say("Rockets and missiles now go further inland. Yours were refunded, so place them again."); };
}
const next = () => { const i = STATS.levels.findIndex((L, k) => !campaign.held[k]); return i < 0 ? 0 : i; };
function won() {
  const l = game.level; campaign.held[l] = game.hard || campaign.held[l] === "hard" ? "hard" : "normal"; campaign.carry[l] = game.carryOver(); keepCampaign(); store(null);
}
function endDialog() {
  const k = game.kills, l = game.level, L = game.L, list = Object.keys(PLURAL).filter(t => k[t]).map(t => `${k[t]} ${PLURAL[t][k[t] > 1 ? 1 : 0]}`), sunk = `Destroyed: ${list.length > 1 ? list.slice(0, -1).join(", ") + " and " + list[list.length - 1] : list[0] || "nothing"}. Budget spent: ${game.spent}.`;
  if (game.phase === "won") {
    const n = STATS.levels[l + 1], all = !n && STATS.levels.every((_, i) => campaign.held[i]), held = `${game.ashore ? `${game.ashore} landings got through. Your limit was ${L.maxAshore}.` : "Not one landing got through."}`;
    dialog(`<h2>${all ? "The island held" : `${L.name} held`}</h2><p>${all ? "That was the last of the fleet. " : ""}${held}</p><p>${sunk}</p>${n ? `<p>${game.units.length} of your defenses survived. They add <b>+${game.carryOver()} budget</b> at ${n.name}.</p>` : !all || campaign.held.includes("hard") ? "" : "<p>Next challenge: the same beaches on Hard.</p>"}`,
      n ? [[`Go to ${n.name}`, () => { campaign.hard = game.hard; keepCampaign(); newBeach(l + 1); }], ["All beaches", intro]] : [["All beaches", intro]]);
  } else dialog(`<h2>${L.name} is lost</h2><p>${game.ashore} landings got through by wave ${game.wave + 1}, enough to hold the ground.</p><p>${sunk}</p>`, [...(waveSave ? [[`Retry wave ${waveSave.wave + 1}`, () => begin(Game.load(waveSave))]] : []), ["Start this beach over", () => newBeach(l)], ["All beaches", intro]]);
}

/* ---- demo ---- the fights are in demo.js; this plays them */
const SEEN = "heisong-demo", sceneOf = () => demo.list[demo.i], beatOf = () => sceneOf().beats[demo.b];
const seen = () => { try { return localStorage.getItem(SEEN) === "1"; } catch { return false; } };
function startDemo(level = 0, after = null) { // after: what to do when it ends
  if (demo) return;
  const list = DEMO.scenes.filter(s => (s.level || 0) === level);
  $("jump").innerHTML = list.map((s, i) => `<option value="${i}">${i + 1} of ${list.length}: ${s.title}</option>`).join("");
  demo = { i: 0, b: 0, list, after, keep: { game, fx, wrecks, speed, fresh: !game.units.length && game.phase === "prep" } };
  tool = selected = mouse = null; speed = 1; document.body.classList.add("demo");
  $("lesson").hidden = $("cap").hidden = false; for (const id of ["go", "demoBtn", "menu", "intel", "order", "shopBox", "allSupply"]) $(id).hidden = true;
  $("skip").hidden = false; $("wave").textContent = "Demo"; $("budget").textContent = "None"; $("pause").disabled = false;
  fit(); $("stage").scrollLeft = 0; demoGo(0);
}
function endDemo() {
  const k = { ...demo.keep, after: demo.after }; demo = cam = null; zoom = 1; tool = null; try { localStorage.setItem(SEEN, "1"); } catch {}
  setGame(k.game); fx = k.fx; wrecks = k.wrecks; speed = k.speed; paused = game.phase === "wave" || game.phase === "clearing"; lastPanel = "";
  document.body.classList.remove("demo"); $("msg").classList.remove("show");
  $("lesson").hidden = $("cap").hidden = $("skip").hidden = true; for (const id of ["demoBtn", "menu", "intel", "shopBox", "allSupply"]) $(id).hidden = false;
  fit(); $("stage").scrollLeft = 9999; scrollTo(0, 0); panels(); if (k.after) k.after(); else if (k.fresh) intro();
}
function demoGo(i) { if (i < 0) return; if (i >= demo.list.length) { endDemo(); return; } demo.i = i; demoBeat(0); buildLesson(); $("lessonBody").scrollTop = 0; scrollTo(0, 0); }
const demoNext = () => demoGo(demo.i + 1);
function demoBeat(b) {
  demo.b = b; const beat = beatOf(), s = DEMO.stage(beat, sceneOf().level);
  setGame(s.g); fx = []; wrecks = []; tool = null; paused = false; Object.assign(demo, { t: 0, left: 0, cast: s.cast, acts: [...(beat.acts || [])] });
  cam = { x: beat.view[0], y: beat.view[1], w: beat.view[2] }; $("msg").classList.remove("show"); demoPanel();
}
function stepDemo(dt) { // fixed steps, so each fight plays out the same every time
  const beat = beatOf(); demo.left += dt * (beat.rate || 1);
  while (demo.left >= 1 / 60) {
    demo.left -= 1 / 60; demo.t += 1 / 60;
    while (demo.acts.length && demo.acts[0][0] <= demo.t) demo.acts.shift()[1](game, demo.cast, { tool: t => { tool = t; } });
    game.step(1 / 60);
    if (demo.t >= beat.len) { demoBeat((demo.b + 1) % sceneOf().beats.length); return; }
  }
}
function drawDemo(vx, vy, vh) {
  const s = sceneOf(), c = demo.cast, me = c.me;
  if (me && s.def && me.hp > 0 && s.def !== "mines") ring(me.x, me.y, me.type, "#fff");
  if (me && s.signs && me.hp > 0 && STATS.defenders[me.type]) ring(me.x, me.y, me.type, "#fff");
  if (me && s.foe && me.hp > 0 && !me.gone) { const a = STATS.attackers[s.foe]; for (const [q, col] of [[a.range, "#ff8d7a"], [a.interceptRange, "#ffd873"], [a.sweepRange, "#ffd873"]]) if (q) { ctx.beginPath(); ctx.arc(me.x, me.y, q, 0, 7); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke(); } }
  for (const [a, b, who, text, ax, ay, lx, ly] of beatOf().tags || []) {
    if (demo.t < a || demo.t > b) continue;
    const o = typeof who === "string" ? c[who] : who(game); if (!o || o.hp <= 0 || o.gone) continue;
    ctx.font = `600 ${fontPx(20)}px "Barlow Semi Condensed", "Arial Narrow", sans-serif`;
    const w = ctx.measureText(text).width + 16 / zoom / scale, h = fontPx(20) * 1.5, x = clamp(o.x + lx, vx + w / 2 + 4, vx + cam.w - w / 2 - 4), y = clamp(o.y + ly, vy + h, vy + vh - h * 2);
    ctx.strokeStyle = "#fbf7ea"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(o.x + ax, o.y + ay); ctx.stroke(); dot(ctx, o.x + ax, o.y + ay, 2.5, "#fbf7ea");
    box(ctx, x - w / 2, y - h / 2, w, h, "#fbf7ea"); ctx.fillStyle = "#17303a"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(text, x, y); ctx.textBaseline = "alphabetic";
  }
}
// The key: each sign drawn the way it looks on the map
const SIGNS = [
  ["White ticks: shots left", g => { for (let i = 0; i < 6; i++) box(g, 7 + i * 6, 14, 5, 6, "#fff"); }],
  ["Orange ticks: nearly out", g => { for (let i = 0; i < 2; i++) box(g, 7 + i * 6, 14, 5, 6, "#ff9b5c"); }],
  ["Red bar: health left, shown once damaged", g => { box(g, 6, 13, 38, 8, "#17303a"); box(g, 7, 14, 22, 6, "#ff7d6b"); }],
  ["White circle: how far it can shoot. A dashed inner circle is too close to hit", g => { g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath(); g.arc(25, 17, 13, 0, 7); g.stroke(); g.setLineDash([3, 3]); g.beginPath(); g.arc(25, 17, 5, 0, 7); g.stroke(); }],
  ["Faint dashed circle: edge of a minefield", g => { g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = 1.5; g.setLineDash([4, 5]); g.beginPath(); g.arc(25, 17, 13, 0, 7); g.stroke(); }],
  ["White ring filling: still setting up", g => { g.strokeStyle = "#fff"; g.lineWidth = 4; g.beginPath(); g.arc(25, 17, 11, -1.57, 2.4); g.stroke(); }],
  ["Yellow dots: a warship’s interceptors", g => { for (let i = 0; i < 5; i++) dot(g, 9 + i * 8, 17, 2.8, "#ffd873"); }],
  ["Red marks on deck: landing craft aboard", g => { box(g, 5, 10, 40, 14, "#87938f"); for (let i = 0; i < 5; i++) box(g, 9 + i * 7, 17, 5, 4, "#c23b2e"); }],
  ["Red ring filling: a craft is unloading", g => { g.strokeStyle = "#c23b2e"; g.lineWidth = 4; g.beginPath(); g.arc(25, 17, 11, -1.57, 2.4); g.stroke(); }],
  ["Pink arrows: where the next wave is heading", g => { g.strokeStyle = g.fillStyle = "rgb(255,196,224)"; g.lineWidth = 3; g.setLineDash([8, 5]); g.beginPath(); g.moveTo(3, 17); g.lineTo(32, 17); g.stroke(); poly(g, [[46, 17], [34, 11], [34, 23]], "rgb(255,196,224)"); }],
];
function facts(s) {
  const d = STATS.defenders[s.def], a = STATS.attackers[s.foe];
  if (d) return [["Cost", d.cost], ["Range", d.range], ["Shots", d.ammo], ["Damage", d.salvo > 1 ? `${d.salvo} × ${d.damage}` : d.damage], ["Reload", d.reload + " s"], ["Health", s.def === "mines" ? "Can’t be shot" : d.health]];
  return [["Health", a.health], ["Speed", a.speed], ["Gun range", a.range || "No gun"], ...(a.interceptors ? [["Interceptors", a.interceptors]] : []), ...(a.sweepRange ? [["Clears mines within", a.sweepRange]] : [])];
}
function buildLesson() {
  const s = sceneOf(), n = demo.list.length, list = a => `<ul>${a.map(t => `<li>${t}</li>`).join("")}</ul>`, pic = s.def || s.foe;
  $("jump").value = demo.i;
  $("lessonBody").innerHTML = `<div class="who">${pic ? picture(pic, s.foe) : ""}<div><p>${s.side}</p><h2>${s.title}</h2></div></div>
    ${s.beats.length > 1 ? `<div class="beats">${s.beats.map((b, i) => `<button data-b="${i}">${b.name}</button>`).join("")}</div>` : ""}
    ${s.text ? `<p>${s.text}</p>` : ""}
    ${pic ? `<dl class="facts">${facts(s).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>` : ""}
    ${s.good ? `<h3>Pros</h3>${list(s.good)}<h3>Cons</h3>${list(s.bad)}` : ""}
    ${s.signs ? `<div class="signs">${SIGNS.map(([t]) => `<canvas width="100" height="68"></canvas><span>${t}</span>`).join("")}</div>` : ""}
    ${s.tip ? `<p class="tip">${s.tip}</p>` : ""}`;
  paint($("lessonBody"));
  if (s.signs) $("lessonBody").querySelectorAll(".signs canvas").forEach((c, i) => { const g = c.getContext("2d"); g.scale(2, 2); g.fillStyle = "#2f7286"; g.fillRect(0, 0, 50, 34); SIGNS[i][1](g); });
  for (const b of $("lessonBody").querySelectorAll("[data-b]")) b.onclick = () => demoBeat(+b.dataset.b);
  $("back").disabled = !demo.i; $("next").textContent = demo.i === n - 1 ? (demo.after ? "Done" : "Play the game") : "Next"; demoPanel();
}
function demoPanel() {
  put("ashore", `${game.ashore} of ${game.L.maxAshore}`); put("name", `Hold ${game.L.name}`); $("ashoreBox").classList.remove("warn");
  put("pause", paused ? "Resume" : "Pause"); $("pause").classList.toggle("on", paused); put("speed", speed + "x speed");
  let line = ""; for (const [t, text] of beatOf().say) if (demo.t >= t) line = text;
  if ($("cap").textContent !== line) $("cap").textContent = line;
  for (const b of $("lessonBody").querySelectorAll("[data-b]")) b.setAttribute("aria-pressed", +b.dataset.b === demo.b);
}
$("jump").onchange = e => demoGo(+e.target.value);
$("back").onclick = () => demoGo(demo.i - 1); $("next").onclick = demoNext; $("skip").onclick = endDemo; $("demoBtn").onclick = () => startDemo(); $("menu").onclick = () => { if (game.phase === "prep" && game.units.length) store(game.save()); intro(); };

/* ---- loop ---- */
let tick = 0;
function frame(t) {
  const dt = Math.min(0.1, (t - last) / 1000 || 0); last = t;
  const running = !paused && !$("dlg").open, sim = running ? dt * speed : 0;
  if (running && demo) stepDemo(dt * speed);
  else if (running && (game.phase === "wave" || game.phase === "clearing")) { let left = sim; while (left > 0) { const s = Math.min(1 / 60, left); game.step(s); left -= s; } }
  if (!paused) clock += dt;
  const age = demo ? sim * (beatOf().rate || 1) : sim; for (const e of fx) e.life -= age; fx = fx.filter(e => e.life > 0); for (const w of wrecks) w.life -= age; wrecks = wrecks.filter(w => w.life > 0);
  handleEvents(); draw(); if (++tick % 6 === 0) panels();
  requestAnimationFrame(frame);
}
new ResizeObserver(fit).observe($("stage")); addEventListener("resize", fit); fit(); $("stage").scrollLeft = 9999; panels(); if (seen()) intro(); else startDemo(); // on a phone, start at the beach end of the map
const hot = window.claude?.hot;
hot?.snapshot?.(() => { const g = demo ? demo.keep.game : game; return { save: g.phase === "prep" ? g.save() : waveSave }; });
hot?.ready?.(d => { if (valid(d?.save)) { write(saveKey(d.save.level || 0), d.save); if (!demo) intro(); } });
requestAnimationFrame(frame);
}

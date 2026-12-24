/* Game rules only: no drawing, no page access. The page calls the order methods and step(). */
const W = 1600, H = 900;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const bump = (y, c, w) => Math.exp(-(((y - c) / w) ** 2));
const smooth = (a, b, p) => { p = clamp(p, 0, 1); return a + (b - a) * p * p * (3 - 2 * p); };

/* The three coasts, in the same order as STATS.levels. The sea is always on the left.
   shore: x of the waterline at each y. lanes: the stretches of coast ships may head for.
   gate: a gap every ship must pass through. walls: breakwaters, as lists of points. */
const headland = y => 1 / (1 + Math.exp((y - 178) / 13)) + 1 / (1 + Math.exp((735 - y) / 13));
const COASTS = [
  { shore: y => 1195 + 26 * Math.sin(y / 150 + 0.6) + 8 * Math.sin(y / 53 + 2) + 3 * Math.sin(y / 17) - 150 * bump(y, 30, 95) - 55 * bump(y, 885, 45),
    mouth: y => 70 * bump(y, 806, 24), river: x => 806 - 34 * Math.sin((x - 1230) / 95) - (x - 1230) * 0.12,
    depot: { x: 1500, y: 452 }, lanes: [[200, 700]], walls: [] },
  { shore: y => 1285 + 9 * Math.sin(y / 60 + 1) + 4 * Math.sin(y / 21) - (350 + 14 * Math.sin(y / 19)) * headland(y) - 26 * bump(y, 450, 60),
    depot: { x: 1500, y: 452 }, lanes: [[265, 640]], gate: { x: 905, y0: 392, y1: 520 },
    walls: [[[950, 178], [915, 250], [905, 352]], [[950, 735], [915, 662], [905, 560]]], dock: { x: 1236, y: 450 } },
  { shore: y => 1185 + 18 * Math.sin(y / 125 + 1) + 7 * Math.sin(y / 47) + 3 * Math.sin(y / 17) - 165 * bump(y, 450, 40),
    depot: { x: 1510, y: 452 }, lanes: [[100, 365], [535, 800]], walls: [] },
];
let COAST = COASTS[0], DEPOT = COAST.depot;
function useCoast(level) { COAST = COASTS[level]; DEPOT = COAST.depot; }

const shoreX = y => COAST.shore(y);       // the coast, ignoring any river mouth
const coastX = y => COAST.shore(y) + (COAST.mouth ? COAST.mouth(y) : 0);
const riverY = x => COAST.river ? COAST.river(x) : -999;
const inRiver = (x, y) => !!COAST.river && (x > coastX(y) - 5 && Math.abs(y - riverY(x)) < 20 || (x > shoreX(y) && x < coastX(y)));
const offshore = (x, y) => coastX(y) - x;
function onWall(x, y) {
  return COAST.walls.some(w => w.some((b, i) => { if (!i) return false; const a = w[i - 1], dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) < 24; }));
}
function toLane(y, near = y) { // the closest legal heading, on the same stretch of beach as near
  const gap = l => Math.max(l[0] - near, near - l[1], 0), l = COAST.lanes.reduce((a, b) => gap(b) < gap(a) ? b : a);
  return clamp(y, l[0], l[1]);
}
function routeY(x, x0, y0, xEnd, ly, air) { // a ship's y at x on its way from x0,y0 to the beach at ly
  const g = COAST.gate;
  if (!g || air || x0 >= g.x) return smooth(y0, ly, (x - x0) / (xEnd - x0));
  const l = COAST.lanes[0], gy = g.y0 + (g.y1 - g.y0) * (ly - l[0]) / (l[1] - l[0]);
  return x < g.x ? smooth(y0, gy, (x - x0) / (g.x - x0)) : smooth(gy, ly, (x - g.x) / (xEnd - g.x));
}
const landingX = (type, y) => coastX(y) + (STATS.attackers[type].landAt || 0);
const flying = f => !!STATS.attackers[f.type].air && !f.beached;
// Which defenses can hurt which attackers
const canHit = (type, f) => STATS.defenders[type].airOnly ? !!STATS.attackers[f.type].air
  : !flying(f) && !(type === "mines" && (f.type === "sweeper" || STATS.attackers[f.type].hover || STATS.attackers[f.type].air));

// x of a zone edge at y. Inland edges keep their distance from water in every direction, so a cape or headland doesn't count as inland.
const edges = new Map();
function zoneEdge(off, y) {
  if (off >= 0) return shoreX(y) - off;
  const r = -off, k = COASTS.indexOf(COAST) + "/" + off + "/" + (y = Math.round(y)); let x = edges.get(k);
  if (x === undefined) { x = -Infinity; for (let d = -r; d <= r; d += 5) x = Math.max(x, shoreX(y + d) + Math.sqrt(r * r - d * d)); edges.set(k, x); }
  return x;
}
function zoneAt(x, y) {
  for (const k in STATS.zones) { const z = STATS.zones[k]; if (x >= zoneEdge(z.from, y) && x < zoneEdge(z.to, y)) return k; }
  return null;
}

class Game {
  constructor(seed = 1, level = 0, hard = false, bonus = 0) {
    useCoast(level); this.level = level; this.hard = hard; this.bonus = bonus;
    this.seed = seed; this.wave = 0; this.budget = this.money(this.L.startBudget) + this.waveBudget(0) + bonus;
    this.dock = COAST.dock ? { ...COAST.dock, count: 0, taken: false } : null;
    this.ashore = 0; this.phase = "prep"; this.time = 0; this.nextId = 1;
    this.units = []; this.foes = []; this.shots = []; this.queue = []; this.crews = []; this.spawns = [];
    this.events = []; this.kills = {}; this.spent = 0;
  }
  get L() { return STATS.levels[this.level]; }
  money(n) { return Math.round(n * (this.hard ? STATS.hardBudget : STATS.normalBudget) / 10) * 10; }
  waveBudget(i) { return this.money(this.L.waves[i].budget); }
  carryOver() { return Math.min(STATS.carryMax, Math.round(this.units.reduce((a, u) => a + STATS.defenders[u.type].cost * STATS.carryShare, 0) / 10) * 10); }
  rand() { // small seeded generator, so a game can be replayed
    let t = (this.seed = (this.seed + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  emit(type, data = {}) { if (this.events.length < 400) this.events.push({ type, ...data }); }
  unit(id) { return this.units.find(u => u.id === id); }

  limit(type) { return this.L.limits?.[type] ?? STATS.defenders[type].limit ?? Infinity; }
  count(type) { return this.units.filter(u => u.type === type).length; }

  /* ---- orders ---- */
  placeProblem(type, x, y) {
    const s = STATS.defenders[type], z = zoneAt(x, y);
    if (this.phase === "won" || this.phase === "lost") return "The battle is over";
    if (y < 25 || y > H - 25 || x < 30 || x > W - 25 || !z) return "Off the map";
    if (!s.zones.includes(z)) return s.name + ": " + s.zones.map(k => STATS.zones[k].name.toLowerCase()).join(" or ") + " only";
    if (!this.L.defenders.includes(type)) return s.name + " not available here";
    if (onWall(x, y)) return "Can't set up on the breakwater";
    if (inRiver(x, y)) return "Can't set up in the river";
    if (this.units.some(u => Math.hypot(u.x - x, u.y - y) < 38)) return "Too close to another defense";
    if (this.count(type) >= this.limit(type)) return s.name + " limit reached (" + this.limit(type) + ")";
    if (this.budget < s.cost) return "Not enough budget";
    return null;
  }
  place(type, x, y) {
    if (this.placeProblem(type, x, y)) return null;
    const s = STATS.defenders[type];
    this.budget -= s.cost; this.spent += s.cost;
    const wait = this.phase === "wave" ? STATS.deployTime + Math.hypot(x - DEPOT.x, y - DEPOT.y) / STATS.crewSpeed : 0;
    const u = { id: this.nextId++, type, x, y, hp: s.health, ammo: s.ammo, cd: 0, deploy: wait, deployTotal: wait,
      hold: false, priority: s.priority, resupply: null, boughtWave: this.phase === "prep" ? this.wave : -1, kills: 0, aim: Math.PI };
    this.units.push(u); this.emit("place", { x, y });
    return u;
  }
  resupplyCost(u) { return (STATS.defenders[u.type].ammo - u.ammo) * STATS.defenders[u.type].roundCost; }
  resupply(id) {
    const u = this.unit(id); if (!u || u.resupply || u.deploy > 0 || (this.phase !== "prep" && this.phase !== "wave")) return false;
    const rounds = STATS.defenders[u.type].ammo - u.ammo, cost = this.resupplyCost(u);
    if (!rounds || cost > this.budget) return false;
    this.budget -= cost; this.spent += cost;
    if (this.phase === "prep") { u.ammo += rounds; this.emit("resupplied", { x: u.x, y: u.y }); return true; }
    u.resupply = { rounds, cost }; this.queue.push(u.id);
    return true;
  }
  toggleHold(id) { const u = this.unit(id); if (u) u.hold = !u.hold; }
  cyclePriority(id) { const u = this.unit(id), o = ["near", "craft", "big"]; if (u) u.priority = o[(o.indexOf(u.priority) + 1) % 3]; }
  refund(u) { // full price if bought this turn, otherwise a share scaled by condition
    const s = STATS.defenders[u.type];
    return this.phase === "prep" && u.boughtWave === this.wave ? s.cost
      : Math.round(s.cost * STATS.withdrawRefund * (u.hp / s.health) * (0.4 + 0.6 * u.ammo / s.ammo));
  }
  withdraw(id) {
    const u = this.unit(id); if (!u) return;
    this.budget += this.refund(u); this.cancelRun(u); this.units = this.units.filter(o => o !== u);
  }
  cancelRun(u) {
    if (!u.resupply) return;
    this.budget += u.resupply.cost; u.resupply = null;
    this.queue = this.queue.filter(i => i !== u.id);
    for (const c of this.crews) if (c.unit === u.id && c.leg === "out") { c.leg = "back"; c.unit = 0; }
  }
  startWave() {
    if (this.phase !== "prep") return;
    this.phase = "wave"; this.time = 0; this.spawns = [];
    for (const g of this.L.waves[this.wave].groups) for (let i = 0; i < g.count; i++) {
      const f = g.count > 1 ? i / (g.count - 1) : 0.5;
      this.spawns.push({ type: g.type, at: g.at + i * g.gap, cargo: g.cargo || 0, carries: g.carries,
        ly: g.lane[0] + (g.lane[1] - g.lane[0]) * f + (this.rand() - 0.5) * 24 });
    }
    this.emit("wave");
  }

  /* ---- simulation ---- */
  addFoe(type, x, y, ly, cargo = 0, carries = "craft", near = ly) {
    const s = STATS.attackers[type];
    ly = toLane(ly, near);
    this.foes.push({ id: this.nextId++, type, x, y, x0: x, y0: y, ly, xEnd: landingX(type, ly), hp: s.health, cargo, carries, berth: null, cd: 1, launch: 1,
      sweep: 1, pd: 0, interceptors: s.interceptors || 0, pending: 0, heading: 0, beached: 0, phaseY: this.rand() * 6.28, slowed: false, moving: true });
  }
  step(dt) {
    if (this.phase !== "wave" && this.phase !== "clearing") return;
    this.time += dt;
    while (this.spawns.some(s => s.at <= this.time)) {
      const i = this.spawns.findIndex(s => s.at <= this.time), s = this.spawns.splice(i, 1)[0];
      this.addFoe(s.type, -50, clamp(450 + (s.ly - 450) * 1.15, 60, 840), s.ly, s.cargo, s.carries);
    }
    for (const f of [...this.foes]) this.moveFoe(f, dt);
    for (const u of this.units) this.runUnit(u, dt);
    this.moveShots(dt);
    this.runCrews(dt);
    this.foes = this.foes.filter(f => !f.gone && f.hp > 0);
    this.units = this.units.filter(u => { if (u.hp > 0) return true; u.resupply = null; this.queue = this.queue.filter(i => i !== u.id);
      this.emit("lost", { x: u.x, y: u.y, name: STATS.defenders[u.type].name }); return false; });
    if (this.phase === "wave" && this.ashore >= this.L.maxAshore) { this.phase = "lost"; this.emit("end"); return; }
    if (this.phase === "wave" && !this.spawns.length && !this.foes.some(f => STATS.attackers[f.type].lands || f.cargo > 0)) {
      this.phase = "clearing"; this.clear = 4; this.emit("repelled");
    }
    if (this.phase === "clearing" && (this.clear -= dt) <= 0) this.endWave();
  }
  endWave() {
    this.foes = []; this.shots = [];
    for (const u of this.units) {
      const s = STATS.defenders[u.type];
      if (u.resupply) { u.ammo = Math.min(s.ammo, u.ammo + u.resupply.rounds); u.resupply = null; }
      u.deploy = 0; u.cd = 0; u.hp = Math.min(s.health, u.hp + s.health * STATS.repairBetweenWaves);
    }
    this.queue = []; this.crews = [];
    if (this.dock) { this.dock.count = 0; this.dock.taken = false; } // your troops retake it between waves
    if (this.wave === this.L.waves.length - 1) { this.phase = "won"; this.emit("end"); return; }
    this.wave++; this.budget += this.waveBudget(this.wave); this.phase = "prep"; this.emit("prep");
  }
  moveFoe(f, dt) {
    const s = STATS.attackers[f.type];
    if (this.phase === "clearing") { f.x -= s.speed * 1.5 * dt; f.heading = Math.PI; f.moving = true; return; }
    const d = offshore(f.x, f.y);
    f.slowed = f.type !== "sweeper" && !s.hover && !s.air && this.units.some(u => u.type === "mines" && u.ammo > 0 && u.deploy <= 0 && Math.hypot(u.x - f.x, u.y - f.y) < STATS.defenders.mines.range);
    if (this.dock?.taken && f.type === "transport" && f.cargo > 0 && f.berth == null) { // a free berth: go straight to the dock
      const b = [-1, 1].find(k => !this.foes.some(o => o.berth === k && o.cargo > 0 && o.hp > 0));
      if (b) Object.assign(f, { berth: b, x0: f.x, y0: f.y, ly: this.dock.y + b * 30, xEnd: this.dock.x - 62, launch: this.L.dockUnload });
    }
    f.moving = f.berth != null ? f.x < f.xEnd : !(s.holdAt && d <= s.holdAt) && !f.beached;
    if (f.moving) {
      const v = s.speed * (f.slowed ? STATS.defenders.mines.slow : 1) * dt;
      const p = clamp((f.x - f.x0) / (f.xEnd - f.x0), 0, 1);
      const ny = routeY(f.x, f.x0, f.y0, f.xEnd, f.ly, s.air) + Math.sin(f.x / 85 + f.phaseY) * 10 * Math.sin(p * Math.PI);
      const dy = clamp(ny - f.y, -v, v);
      f.heading += (Math.atan2(dy, v) - f.heading) * Math.min(1, dt * 3);
      f.x += v; f.y += dy;
    }
    if (s.lands && offshore(f.x, f.y) <= -(s.landAt || 0)) {
      if (!f.beached) this.emit("beached", { x: f.x, y: f.y });
      f.beached += dt;
      if (f.beached >= (s.unload || STATS.unloadTime)) { this.land(f); f.gone = true; return; }
    }
    if (f.berth != null) { if (!f.moving && f.cargo > 0 && (f.launch -= dt) <= 0) { f.launch = this.L.dockUnload; f.cargo--; this.land(f); } }
    else if (f.type === "transport" && !f.moving && f.cargo > 0 && (f.launch -= dt) <= 0) {
      f.launch = s.launchEvery; f.cargo--;
      this.addFoe(f.carries, f.x + s.length * 0.5, f.y, f.ly + (this.rand() - 0.5) * 170, 0, "craft", f.ly);
    }
    if (f.type === "sweeper" && (f.sweep -= dt) <= 0) {
      const m = this.units.find(u => u.type === "mines" && u.ammo > 0 && u.deploy <= 0 && Math.hypot(u.x - f.x, u.y - f.y) < s.sweepRange);
      if (m) { m.ammo--; f.sweep = s.sweepReload; this.emit("boom", { x: m.x + (this.rand() - 0.5) * 60, y: m.y + (this.rand() - 0.5) * 60, size: 12, water: true }); }
    }
    if (s.interceptors && f.interceptors > 0 && (f.pd -= dt) <= 0) {
      const t = this.shots.find(p => p.air && !p.dead && Math.hypot(p.x - f.x, p.y - f.y) < s.interceptRange);
      if (t) {
        f.interceptors--; f.pd = s.interceptReload;
        const hit = this.rand() < s.interceptChance;
        if (hit) this.killShot(t);
        this.emit("intercept", { x: f.x, y: f.y, tx: t.x, ty: t.y, hit });
      }
    }
    if (s.range && (f.cd -= dt) <= 0) {
      let best = null, bd = s.range;
      for (const u of this.units) { if (u.type === "mines" || u.deploy > 0) continue; const q = Math.hypot(u.x - f.x, u.y - f.y); if (q < bd) { bd = q; best = u; } }
      if (best) {
        f.cd = s.reload * (0.85 + this.rand() * 0.3); best.hp -= s.damage;
        this.emit("gun", { x: f.x, y: f.y, tx: best.x + (this.rand() - 0.5) * 18, ty: best.y + (this.rand() - 0.5) * 18, big: f.type === "escort" });
      }
    }
  }
  land(f) {
    this.ashore++; this.emit("ashore", { x: f.x, y: f.y, kind: f.type });
    const k = this.dock; if (!k || k.taken || STATS.attackers[f.type].air || Math.abs(f.y - k.y) > 75) return;
    if (++k.count >= this.L.captureAt) { k.taken = true; this.emit("dock", { x: k.x, y: k.y }); }
  }
  pickTarget(u, s) {
    let best = null, score = -Infinity;
    for (const f of this.foes) {
      if (f.hp <= 0 || f.gone) continue;
      const q = Math.hypot(f.x - u.x, f.y - u.y);
      if (q > s.range || q < (s.minRange || 0) || (u.type !== "mines" && f.pending >= f.hp)) continue;
      if (!canHit(u.type, f)) continue;
      let v = -offshore(f.x, f.y);
      if (u.priority === "craft" && STATS.attackers[f.type].lands) v += 3000;
      if (u.priority === "big" && !STATS.attackers[f.type].lands) v += 3000 + (f.type === "transport" && f.cargo > 0 ? 500 : 0);
      if (v > score) { score = v; best = f; }
    }
    return best;
  }
  runUnit(u, dt) {
    if (u.deploy > 0) { u.deploy -= dt; return; }
    const s = STATS.defenders[u.type];
    u.cd -= dt;
    if (u.cd > 0 || u.ammo <= 0 || u.hold || this.phase !== "wave") return;
    const t = this.pickTarget(u, s); if (!t) return;
    u.ammo--; u.cd = s.reload; u.aim = Math.atan2(t.y - u.y, t.x - u.x);
    if (!u.ammo) this.emit("empty", { x: u.x, y: u.y, name: s.name });
    if (u.type === "mines") { this.blast(t.x, t.y, s.damage, s.splash, u, t, "mines"); this.emit("boom", { x: t.x, y: t.y, size: 22, water: true }); return; }
    for (let i = 0; i < s.salvo; i++) {
      const p = { type: u.type, x: u.x, y: u.y, from: u.id, target: t.id, damage: s.damage, splash: s.splash, speed: s.speed, air: s.interceptable, delay: i * 0.12, heading: u.aim, sx: u.x, sy: u.y };
      if (s.scatter) { // unguided: aim where the target will be
        const v = t.moving ? STATS.attackers[t.type].speed * (t.slowed ? STATS.defenders.mines.slow : 1) : 0;
        const lead = Math.hypot(t.x - u.x, t.y - u.y) / s.speed;
        p.tx = t.x + Math.cos(t.heading) * v * lead + (this.rand() - 0.5) * 2 * s.scatter;
        p.ty = t.y + Math.sin(t.heading) * v * lead + (this.rand() - 0.5) * 2 * s.scatter;
        p.target = 0; p.lead = t.id;
      }
      t.pending += s.damage; this.shots.push(p);
    }
    this.emit("fire", { x: u.x, y: u.y, kind: u.type });
  }
  killShot(p) { p.dead = true; const t = this.foes.find(f => f.id === (p.target || p.lead)); if (t) t.pending = Math.max(0, t.pending - p.damage); }
  moveShots(dt) {
    for (const p of this.shots) {
      if (p.dead) continue;
      if (p.delay > 0) { p.delay -= dt; continue; }
      let tx = p.tx, ty = p.ty, t = null;
      if (p.target) {
        t = this.foes.find(f => f.id === p.target && f.hp > 0 && !f.gone);
        if (!t) { // target lost: take the closest ship nearby, or give up
          t = this.foes.filter(f => f.hp > 0 && !f.gone && canHit(p.type, f) && Math.hypot(f.x - p.x, f.y - p.y) < 90)[0];
          if (!t) { p.dead = true; continue; }
          p.target = t.id; t.pending += p.damage;
        }
        tx = t.x; ty = t.y;
      }
      const q = Math.hypot(tx - p.x, ty - p.y), v = p.speed * dt;
      p.heading = Math.atan2(ty - p.y, tx - p.x);
      if (q <= v + 4) {
        const owner = this.unit(p.from); this.killShot(p);
        if (p.splash) this.blast(tx, ty, p.damage, p.splash, owner, null, p.type); else this.hurt(t, p.damage, owner);
        this.emit("boom", { x: tx, y: ty, size: p.type === "fpv" || p.type === "gun" ? 9 : p.type === "aa" ? 15 : p.type === "rocket" ? 13 : 24, water: p.type === "rocket" && offshore(tx, ty) > 0 });
      } else { p.x += Math.cos(p.heading) * v; p.y += Math.sin(p.heading) * v; }
    }
    this.shots = this.shots.filter(p => !p.dead);
  }
  blast(x, y, dmg, r, owner, direct, type) {
    for (const f of this.foes) if (f.hp > 0 && !f.gone && canHit(type, f)) {
      const q = f === direct ? 0 : Math.max(0, Math.hypot(f.x - x, f.y - y) - STATS.attackers[f.type].length * 0.25);
      if (q < r) this.hurt(f, dmg * (1 - 0.5 * q / r), owner);
    }
  }
  hurt(f, dmg, owner) {
    if (f.hp <= 0) return;
    f.hp -= dmg;
    if (f.hp <= 0) { this.kills[f.type] = (this.kills[f.type] || 0) + 1; if (owner) owner.kills++; this.emit("sunk", { x: f.x, y: f.y, kind: f.type, heading: f.heading }); }
  }
  runCrews(dt) {
    while (this.crews.length < STATS.supplyCrews && this.queue.length) this.crews.push({ x: DEPOT.x, y: DEPOT.y, leg: "out", unit: this.queue.shift(), heading: Math.PI });
    for (const c of this.crews) {
      const u = c.leg === "out" ? this.unit(c.unit) : DEPOT, v = STATS.crewSpeed * dt;
      if (!u) { c.leg = "back"; continue; }
      const q = Math.hypot(u.x - c.x, u.y - c.y);
      c.heading = Math.atan2(u.y - c.y, u.x - c.x);
      if (q <= v + 6) {
        if (c.leg === "back") { c.done = true; continue; }
        if (u.resupply) { u.ammo = Math.min(STATS.defenders[u.type].ammo, u.ammo + u.resupply.rounds); u.resupply = null; this.emit("resupplied", { x: u.x, y: u.y }); }
        c.leg = "back";
      } else { c.x += Math.cos(c.heading) * v; c.y += Math.sin(c.heading) * v; }
    }
    this.crews = this.crews.filter(c => !c.done);
  }

  /* ---- saving, between waves only ---- */
  save() { return JSON.parse(JSON.stringify({ v: 2, level: this.level, hard: this.hard, bonus: this.bonus, seed: this.seed, wave: this.wave, budget: this.budget, ashore: this.ashore, nextId: this.nextId, kills: this.kills, spent: this.spent, units: this.units })); }
  static load(d) { const g = new Game(1, d.level || 0, !!d.hard, d.bonus || 0); for (const k of ["seed", "wave", "budget", "ashore", "nextId", "kills", "spent", "units"]) g[k] = d[k];
    // saved before the zones changed: hand back full price for anything standing where it no longer may
    g.units = g.units.filter(u => { const s = STATS.defenders[u.type]; if (s.zones.includes(zoneAt(u.x, u.y))) return true; g.budget += s.cost; g.moved = (g.moved || 0) + 1; return false; });
    return g; }
}

/* The opening demo. Data only: each beat is a small staged fight run by the real rules in engine.js.
   demo-check.js (in the folder above) tests that every fight still ends the way its caption says. */
const DEMO = (() => {
  const D = STATS.defenders, A = STATS.attackers;
  const crafted = n => Array.from({ length: n }, (_, i) => i);
  const beached = g => g.foes.find(f => f.beached);
  // Used by the stagings: u places a defense, f puts a ship at sea. d is the distance out from the waterline.
  // Each beat: name (tab), view [centre x, centre y, width], len seconds, set() returns the cast, say = timed captions,
  // tags = [from, to, who, text, anchor dx, anchor dy, label dx, label dy], acts = timed orders, rate = play speed
  const scenes = [
    { side: "How it works", title: "The goal",
      text: `The fleet comes from the left. Its landing craft run for your beach. If ${STATS.levels[0].maxAshore} of them unload over the whole game, you lose. Hold through all ${STATS.levels[0].waves.length} waves and you win.`,
      beats: [
        { name: "A landing", view: [1110, 450, 620], len: 17,
          set: (g, u, f) => ({ a: f("craft", 150, 400), b: f("craft", 175, 450), c: f("craft", 160, 505) }),
          say: [[0, "Three landing craft reach an undefended beach."], [5, `A red ring fills while a craft unloads. That takes ${STATS.unloadTime} seconds.`], [10.5, "Ring full: the craft counts as ashore. Watch the “Ashore” number at the top."]],
          tags: [[5, 10, beached, "Unloading", 0, -19, 60, -60]] },
        { name: "Stopping one", view: [1110, 450, 620], len: 15,
          set: (g, u, f) => ({ me: u("fpv", -45, 450), a: f("craft", 60, 440) }),
          say: [[0, "A craft sunk while it is still unloading does not count."], [9.5, "Sunk in time. Nothing got ashore."]],
          tags: [[2.2, 6, beached, "Still stoppable", 0, -19, -70, -60]] },
        { name: "Planning", view: [800, 450, 1600], len: 20, prep: 2,
          set: () => ({}), acts: [[7, (g, c, ui) => ui.tool("mines")], [13, (g, c, ui) => ui.tool("rocket")]],
          say: [[0, "Before each wave, dashed pink arrows show where the landing craft are heading. Put defenses near them."], [7, "Pick a defense and the places it can’t go turn dark. Minefields go in the middle sea or shallows."], [13, "Rocket batteries go inland, behind the beach. Missile trucks go further back still."]] },
      ] },

    { side: "How it works", title: "What the signs mean", signs: true,
      beats: [
        { name: "On your side", view: [1190, 450, 560], len: 27,
          set: (g, u, f) => { const me = u("fpv", -40, 430), b = u("rocket", -125, 540); me.ammo = 5; crafted(5).forEach(i => f("craft", 190 + i * 55, 400 + i * 14)); return { me, b }; },
          acts: [[14, (g, c) => g.resupply(c.me.id)]],
          say: [[0, "The big circle is how far this defense can shoot. White ticks are shots left."], [6, "Ticks turn orange when shots run low. A red bar under them is damage taken."], [14, "Resupply ordered: a crew drives out from the depot with fresh shots."]],
          tags: [[0.5, 6, "me", "Shots left", 0, 27, 75, 60], [6, 13, "me", "Running low", 0, 27, 75, 60], [14.2, 19, g => g.crews[0], "Supply crew", 0, -6, 0, -45]] },
        { name: "On their side", view: [900, 450, 700], len: 22,
          set: (g, u, f) => { const me = f("escort", 420, 430), t = f("transport", 500, 560, 5); u("missile", -230, 450); return { me, t }; },
          say: [[0, "Yellow dots under a warship are its interceptors. Each one can stop a missile or drone."], [8, "Red marks on a landing ship’s deck are the craft still aboard."], [15, "A red bar above a ship is the health it has left. Badly hit ships smoke."]],
          tags: [[1, 8, "me", "Interceptors left", 0, 20, 90, 55], [8, 15, "t", "Craft aboard", -34, 8, -60, 60]] },
      ] },

    { side: "Their side", title: A.transport.name, foe: "transport",
      good: [`Carries five or six landing craft and launches one every ${A.transport.launchEvery} seconds.`, "Stops in the middle sea, out of reach of FPV drones and coastal guns."],
      bad: ["Unarmed and slow.", "Sink it early and every craft still aboard goes down with it."],
      tip: "Beat it with drone boats or missile trucks, before it stops to launch.",
      beats: [
        { name: "Strength", view: [930, 450, 800], len: 24,
          set: (g, u, f) => ({ me: f("transport", 500, 450, 5) }),
          say: [[0, "Left alone, it stops well offshore and starts launching."], [7, "One ship has become a wave of landing craft."]],
          tags: [[1, 6, "me", "Craft aboard", -34, 8, -50, 60]] },
        { name: "Weakness", view: [450, 450, 800], len: 29,
          set: (g, u, f) => ({ me: f("transport", 990, 440, 5), b: u("boat", 760, 450) }),
          say: [[0, "The same ship, met further out by one drone boat team."], [23, "Sunk with every landing craft still aboard."]] },
      ] },

    { side: "Their side", title: A.craft.name, foe: "craft",
      good: ["Fast, and they come in groups.", "The only ships that can make you lose.", "A light gun wears down anything near the waterline."],
      bad: ["Fragile: one mine or a few drones sink it.", `Must sit on the beach for ${STATS.unloadTime} seconds before it counts.`],
      tip: "Beat them with minefields, rockets and FPV drones close to shore.",
      beats: [
        { name: "Strength", view: [1080, 450, 700], len: 19,
          set: (g, u, f) => { const me = u("fpv", -40, 450); crafted(8).forEach(i => f("craft", 170 + (i % 4) * 26, 330 + i * 34)); return { u: me, me: g.foes[0] }; },
          say: [[0, "Eight craft rush one drone team."], [7, "They shoot up the team as they land, and most get ashore."]] },
        { name: "Weakness", view: [1080, 450, 700], len: 24,
          set: (g, u, f) => { u("mines", 130, 400); u("mines", 130, 500); u("rocket", -125, 450); crafted(8).forEach(i => f("craft", 330 + (i % 4) * 26, 330 + i * 34)); return { me: g.foes[0] }; },
          say: [[0, "The same eight craft against two minefields with a rocket battery behind."], [8, "Mines slow and sink them while rockets land on the group."]] },
      ] },

    { side: "Their side", title: A.escort.name, foe: "escort",
      good: [`Guns reach ${A.escort.range}, further than most of your defenses.`, `${A.escort.interceptors} interceptors can shoot down missiles and FPV drones near it.`],
      bad: ["Interceptors run out and are never replaced.", "They can’t stop drone boats, rockets or mines."],
      tip: "Empty its interceptors with several missile trucks at once, or send drone boats from two teams.",
      beats: [
        { name: "Strength", view: [980, 450, 900], len: 25,
          set: (g, u, f) => ({ me: f("escort", 330, 450), a: u("fpv", -30, 400), b: u("fpv", -30, 500) }),
          say: [[0, "The red circle is its gun range. The yellow circle is where it can shoot down missiles and drones."], [9, "It parks offshore and shells the drone teams, which can’t reach it."]],
          tags: [[1, 9, "me", "Interceptors left", 0, 20, 90, 60]] },
        { name: "Weakness", view: [610, 450, 900], len: 28,
          set: (g, u, f) => ({ me: f("escort", 830, 450), a: u("boat", 520, 390), b: u("boat", 520, 510) }),
          say: [[0, "Two drone boat teams attack together. Interceptors don’t work on boats."], [16.7, "Its guns can only hit one team at a time. It costs you a team, but the warship goes down."]] },
      ] },

    { side: "Their side", title: A.sweeper.name, foe: "sweeper",
      good: [`Clears a mine every ${A.sweeper.sweepReload} seconds, from outside the minefield.`, "Mines don’t go off against it."],
      bad: ["Unarmed and lightly built.", "Does nothing against your other defenses."],
      tip: "Sink it first and your minefields survive for the landing craft behind it.",
      beats: [
        { name: "Strength", view: [1010, 450, 700], len: 20,
          set: (g, u, f) => ({ me: f("sweeper", 330, 440), m: u("mines", 130, 450) }),
          say: [[0, "A minesweeper goes in ahead of the landing."], [5, "Mines vanish one by one. The ticks count down."], [15, "The field is empty until you resupply it."]],
          tags: [[1, 13, "m", "Mines left", 0, 36, 70, 60]] },
        { name: "Weakness", view: [1080, 450, 860], len: 15,
          set: (g, u, f) => ({ me: f("sweeper", 330, 440), m: u("mines", 130, 450), t: Object.assign(u("missile", -230, 450), { cd: 3 }) }),
          say: [[0, "The same sweeper with a missile truck watching."], [5.5, "One missile sinks it and most of the minefield is still there."]] },
      ] },

    { side: "Your side", title: D.boat.name, def: "boat",
      good: ["Hit hard, far from shore.", "Can’t be intercepted.", "Sink landing ships before they launch."],
      bad: ["Warship guns outrange them.", "Wasted on small craft.", "Far from the depot, so mid-wave resupply is slow."],
      tip: "Place them well out to sea, where the landing ships pass before they stop. Use two teams if an escort is coming.",
      beats: [
        { name: "Strength", view: [450, 450, 800], len: 29,
          set: (g, u, f) => ({ me: u("boat", 760, 450), a: f("transport", 990, 440, 5) }),
          say: [[0, "One team waits far out, where landing ships are still on the move."], [23, "Sunk before it could launch a single craft."]],
          tags: [[1, 8, "me", "Shots left", 0, 27, 60, 60]] },
        { name: "Weakness", view: [610, 450, 800], len: 24,
          set: (g, u, f) => ({ me: u("boat", 560, 450), a: f("escort", 880, 440) }),
          say: [[0, "One team alone against an escort warship."], [10, "The warship starts shooting first and wins the duel."]],
          tags: [[3, 14, "me", "Damage", 0, 33, 60, 60]] },
      ] },

    { side: "Your side", title: D.mines.name, def: "mines",
      good: ["Cheap.", `Slows every ship inside it except minesweepers to ${Math.round(D.mines.slow * 100)}% speed.`, "Ships can’t shoot it."],
      bad: ["Minesweepers clear it safely.", `Only ${D.mines.ammo} mines per field, and at most ${D.mines.limit} fields.`],
      tip: "Lay fields across the pink arrows, within range of your rockets. Mines alone won’t hold.",
      beats: [
        { name: "Strength", view: [1010, 450, 700], len: 20,
          set: (g, u, f) => { const me = u("mines", 170, 450); crafted(4).forEach(i => f("craft", 310 + i * 40, 435 + (i % 2) * 30)); return { me }; },
          say: [[0, "Four landing craft run straight through a minefield."], [6, "They slow down inside the circle and mines go off next to them."], [14, "None of them reach the beach."]] },
        { name: "Weakness", view: [1010, 450, 700], len: 31,
          set: (g, u, f) => { const me = u("mines", 130, 450); f("sweeper", 330, 440); crafted(3).forEach(i => f("craft", 640 + i * 35, 435 + (i % 2) * 30)); return { me }; },
          say: [[0, "This time a minesweeper goes first."], [14, "With the mines gone, the landing craft behind it sail straight through."]] },
      ] },

    { side: "Your side", title: D.missile.name, def: "missile",
      good: [`Longest reach: ${D.missile.range}, from far inland.`, "Biggest single hit.", "Goes for big ships first."],
      bad: ["Escorts can shoot its missiles down.", `Only ${D.missile.ammo} missiles, and the most expensive defense.`, `Can’t hit anything closer than ${D.missile.minRange}.`],
      tip: "Use two or more together, so escorts run out of interceptors.",
      beats: [
        { name: "Strength", view: [1010, 450, 1100], len: 27,
          set: (g, u, f) => ({ me: u("missile", -230, 450), a: f("transport", 660, 450, 5) }),
          say: [[0, "One truck, parked inland, against a landing ship in the middle sea."], [17, "Three hits sink it before it can launch most of its craft."]] },
        { name: "Weakness", view: [1010, 450, 1100], len: 32,
          set: (g, u, f) => ({ me: u("missile", -230, 450), e: f("escort", 600, 450) }),
          say: [[0, "The same truck against an escort warship."], [6, "Interceptors knock missiles down before they land. Watch the yellow dots go."], [25, "All missiles spent and the warship is still fighting."]],
          tags: [[3, 14, "e", "Interceptors left", 0, 20, 80, 80]] },
      ] },

    { side: "Your side", title: D.rocket.name, def: "rocket",
      good: [`Fires ${D.rocket.salvo} rockets at once over an area.`, "Can’t be intercepted.", "One salvo can hurt a whole group."],
      bad: ["Inaccurate: many rockets miss a lone craft.", `Slow: ${D.rocket.reload} seconds between salvos.`, "Must set up inland, behind the beach."],
      tip: "Put it behind a minefield. Slowed, bunched craft are its best target.",
      beats: [
        { name: "Strength", view: [1090, 450, 800], len: 24,
          set: (g, u, f) => { const me = u("rocket", -125, 450); u("mines", 150, 450); crafted(6).forEach(i => f("craft", 320 + (i % 3) * 24, 425 + Math.floor(i / 3) * 40)); return { me }; },
          say: [[0, "Six craft bunch up in a minefield in front of the battery."], [6, "Each salvo lands on several craft at once."]] },
        { name: "Weakness", view: [1090, 450, 800], len: 24,
          set: (g, u, f) => { const me = u("rocket", -125, 450); [250, 350, 450, 550, 650].forEach((y, i) => f("craft", 320 + (i % 2) * 40, y)); return { me }; },
          say: [[0, "No mines, and the craft are spread out."], [9, "It can only cover one or two at a time. The rest get through during the reload."]] },
      ] },

    { side: "Your side", title: D.fpv.name, def: "fpv",
      good: [`Fires every ${D.fpv.reload} seconds.`, "Accurate against landing craft, even while they unload.", "Cheap."],
      bad: [`Short range: ${D.fpv.range}.`, `Runs out quickly: ${D.fpv.ammo} drones sink about three craft.`, "Escorts can shell the team and shoot its drones down."],
      tip: "Use teams as the last line. Set them a little inland, where landing craft can’t shoot back, and resupply them often.",
      beats: [
        { name: "Strength", view: [1130, 450, 700], len: 22, rate: 1.5,
          set: (g, u, f) => { const me = u("fpv", -140, 450); [0, 1, 2].forEach(i => f("craft", 170 + i * 185, 430 + i * 20)); return { me }; },
          say: [[0, "Three craft arrive one after another."], [8, "Drones pick them off one at a time. Inland like this, the team is out of reach of their guns."]] },
        { name: "Weakness", view: [1130, 450, 700], len: 37, rate: 1.5,
          set: (g, u, f) => { const me = u("fpv", -140, 450); crafted(5).forEach(i => f("craft", 170 + i * 185, 430 + (i % 3) * 20)); return { me }; },
          say: [[0, "Five craft arrive the same way."], [23, "Out of drones. The last craft land freely."]],
          tags: [[1, 23, "me", "Drones left", 0, 27, 70, 60]] },
      ] },

    { side: "How it works", title: "Ammunition and resupply",
      text: `Every shot is used up. Between waves, resupply is instant. During a wave a crew has to travel from the depot, and only ${STATS.supplyCrews} crews can be out at once.`,
      tip: "Order resupply before a defense is empty, and earlier for anything far offshore. Pausing gives you time to do it.",
      beats: [
        { name: "Resupplied", view: [1240, 450, 700], len: 36, rate: 1.5,
          set: (g, u, f) => { const me = u("fpv", -140, 450); crafted(5).forEach(i => f("craft", 170 + i * 185, 430 + (i % 3) * 20)); return { me }; },
          acts: [[15, (g, c) => g.resupply(c.me.id)]],
          say: [[0, "The same five craft as in the FPV demo."], [15, "This time resupply is ordered before the team runs dry."], [20, "Fresh drones are in, and the team keeps shooting."]],
          tags: [[15.2, 20, g => g.crews[0], "Supply crew", 0, -6, 0, -50]] },
        { name: "Far offshore", view: [1010, 450, 1150], len: 23,
          set: (g, u) => { const a = u("fpv", -40, 350), b = u("boat", 560, 450); a.ammo = 2; b.ammo = 1; return { a, b }; },
          acts: [[2, (g, c) => { g.resupply(c.a.id); g.resupply(c.b.id); }]],
          say: [[0, "Two defenses are nearly empty: one on the beach, one at sea."], [2, "Both crews leave together."], [7, "The beach team is ready again. The drone boats wait much longer."]],
          tags: [[3, 6, "a", "Close to depot", 0, -20, -90, -70], [3, 12, "b", "Far from depot", 0, -20, 30, -90]] },
      ] },

    { side: "How it works", title: "All together",
      text: "No single defense covers every threat. Boats and missiles sink ships far out, mines slow what gets through, and rockets and drones finish it near the beach.",
      tip: "Your turn. You can pause at any time and still give every order.",
      beats: [
        { name: "A full wave", view: [800, 450, 1600], len: 96, rate: 3, wave: 1,
          set: (g, u) => { u("boat", 560, 430); u("boat", 560, 590); u("missile", -230, 470); u("mines", 170, 440); u("mines", 170, 560); u("rocket", -125, 500); u("fpv", -40, 400); u("fpv", -40, 610); return {}; },
          say: [[0, "Wave 2 of the real game, shown at 3x speed: a minesweeper, an escort and three landing ships."], [18, "Drone boats and missiles meet the big ships far out."], [56, "Whatever gets launched runs into mines, then rockets and drones."], [89, "Beaten, with nothing ashore. It cost one drone boat team."]] },
      ] },

    // Beach 2, shown from its briefing
    { level: 1, side: "Their side", title: A.hover.name, foe: "hover",
      good: [`Fast: speed ${A.hover.speed}, against ${A.craft.speed} for landing craft.`, "Minefields don’t slow it or go off under it.", `Unloads in ${A.hover.unload} seconds.`],
      bad: ["Only a little tougher than a landing craft.", "Has to come within reach of your beach guns."],
      tip: "Don’t count on mines. Keep coastal guns or FPV drones near every pink arrow.",
      beats: [
        { name: "Strength", view: [1010, 450, 700], len: 17,
          set: (g, u, f) => { const m = u("mines", 150, 450); return { m, me: f("hover", 420, 420), b: f("hover", 470, 450), c: f("hover", 520, 480) }; },
          say: [[0, "Three hovercraft head straight for a minefield."], [6, "Not one mine goes off."], [12, "All of them unload."]], tags: [[2, 8, "m", "Still full", 0, 36, 70, 60]] },
        { name: "Weakness", view: [1080, 450, 700], len: 15,
          set: (g, u, f) => { u("gun", -55, 400); u("gun", -55, 500); return { me: f("hover", 420, 420), b: f("hover", 470, 450), c: f("hover", 520, 480) }; },
          say: [[0, "The same three against two coastal guns."], [10.6, "Stopped before any of them could unload."]] },
      ] },
    { level: 1, side: "Your side", title: D.gun.name, def: "gun",
      good: [`Fires every ${D.gun.reload} seconds and rarely misses.`, "The toughest defense you have.", "Can’t be intercepted."],
      bad: [`Only ${D.gun.ammo} shots, so it needs regular resupply.`, "Warship guns still outrange it.", "Can’t hit helicopters in the air."],
      tip: "Put guns on the beach where hovercraft are heading, and order resupply early.",
      beats: [
        { name: "Strength", view: [1080, 450, 700], len: 20,
          set: (g, u, f) => { const me = u("gun", -55, 450); f("hover", 380, 430); f("craft", 420, 470); return { me }; },
          say: [[0, "One gun faces a hovercraft and a landing craft."], [9.8, "Both sunk by a single gun."]] },
        { name: "Weakness", view: [980, 450, 900], len: 32, rate: 1.5,
          set: (g, u, f) => ({ me: u("gun", -55, 450), a: f("escort", 330, 450) }),
          say: [[0, "An escort warship parks just out of the gun’s reach."], [22, "The gun is destroyed without hitting back. Leave warships to boats and missiles."]] },
      ] },
    { level: 1, side: "How it works", title: "The dock",
      text: `If ${STATS.levels[1].captureAt} landings happen beside the dock in one wave, the fleet captures it. Landing ships then sail straight in and put troops ashore every ${STATS.levels[1].dockUnload} seconds. You get the dock back when the wave ends.`,
      tip: "Always keep something covering the middle of the harbor.",
      beats: [
        { name: "Captured", view: [1000, 450, 900], len: 53, rate: 2,
          set: (g, u, f) => { f("craft", 170, 430); f("craft", 190, 450); f("craft", 210, 470); return { me: f("transport", 710, 450, 5) }; },
          say: [[0, "Three landing craft land beside an undefended dock."], [12, "The dock is captured. The landing ship behind them doesn’t stop to launch."], [36, "It ties up and unloads everything straight onto the dock."]] },
        { name: "Still in reach", view: [1000, 450, 900], len: 53, rate: 2,
          set: (g, u, f) => { f("craft", 170, 430); f("craft", 190, 450); f("craft", 210, 470); const t = f("transport", 710, 450, 5), a = [u("rocket", -125, 330), u("rocket", -125, 570), u("gun", -75, 380), u("gun", -75, 520)]; a.forEach(o => { o.deploy = o.deployTotal = 17; }); return { me: t }; },
          say: [[0, "The dock is lost again, but this time new defenses are being set up."], [17, "A docked ship is a big, still target, well inside their range."], [36, "Sunk before it could finish unloading."]] },
      ] },

    // Beach 3
    { level: 2, side: "Their side", title: A.heli.name, foe: "heli",
      good: ["Flies over mines, rockets and guns.", "Lands troops behind the beach.", "The fastest attacker."],
      bad: ["Anti-air teams bring it down in two hits.", `Sits still for ${A.heli.unload} seconds while it unloads. Then anything in range can hit it.`],
      tip: "Watch for pink arrows that end inland. Put anti-air near them.",
      beats: [
        { name: "Strength", view: [1130, 230, 760], len: 17,
          set: (g, u, f) => { u("mines", 150, 230); u("rocket", -125, 230); return { me: f("heli", 420, 200), b: f("heli", 480, 260) }; },
          say: [[0, "Two helicopters cross a minefield and a rocket battery."], [7, "Nothing here can touch them in the air."], [12, "They land behind the beach and unload."]] },
        { name: "Weakness", view: [1130, 230, 760], len: 14,
          set: (g, u, f) => { u("aa", -100, 230); return { me: f("heli", 420, 200), b: f("heli", 520, 260) }; },
          say: [[0, "The same two against one anti-air team."], [10.7, "Both shot down before landing."]] },
      ] },
    { level: 2, side: "Your side", title: D.aa.name, def: "aa",
      good: [`Long reach: ${D.aa.range}.`, "Two hits bring down a helicopter.", "Cheap."],
      bad: ["Can’t hit ships, landing craft or hovercraft.", "Easily destroyed if craft reach it."],
      tip: "One or two teams behind each beach is enough. Spend the rest on ships.",
      beats: [
        { name: "Strength", view: [1130, 230, 760], len: 20,
          set: (g, u, f) => { const me = u("aa", -100, 230); [0, 1, 2].forEach(i => f("heli", 420 + i * 170, 190 + i * 40)); return { me }; },
          say: [[0, "Three helicopters, one after another."], [15.6, "All three down, with shots to spare."]] },
        { name: "Weakness", view: [1130, 230, 760], len: 16,
          set: (g, u, f) => { const me = u("aa", -100, 230); f("craft", 190, 200); f("craft", 220, 250); return { me }; },
          say: [[0, "Two landing craft, and only an anti-air team to meet them."], [6, "It never fires a shot, and both craft unload."]] },
      ] },
  ];

  // Builds a beat's staged fight. Used by the page and by the check.
  function stage(beat, level = 0) {
    const g = new Game(7, level);
    g.budget = 1e6; g.wave = beat.prep ?? beat.wave ?? 0;
    const u = (type, d, y) => { const x = shoreX(y) - d, bad = g.placeProblem(type, x, y); if (bad) throw new Error(`${beat.name}: ${bad}`); return g.place(type, x, y); };
    const f = (type, d, y, cargo) => { g.addFoe(type, coastX(y) - d, y, y, cargo); return g.foes[g.foes.length - 1]; };
    const cast = beat.set(g, u, f); g.events = [];
    if (beat.prep == null) { if (beat.wave != null) g.startWave(); g.phase = "wave"; g.spawns.push({ type: "craft", at: 1e9 }); } // the far-off spawn keeps the wave from ending
    return { g, cast };
  }
  return { scenes, stage };
})();

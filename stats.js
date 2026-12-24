/* ALL TUNING LIVES HERE. Every number is invented for play, not taken from real equipment.
   Distances are map units (the map is 1600 x 900). Times are seconds at 1x speed. */
const STATS = {
  normalBudget: 0.93,     // each difficulty multiplies every budget by its share
  hardBudget: 0.82,
  carryShare: 0.12,       // each defense still standing when a beach is won adds this share of its cost to the next beach
  carryMax: 600,
  unloadTime: 5,          // a beached craft can still be hit for this long before it counts
  supplyCrews: 2,         // resupply runs that can be out at once during a wave
  crewSpeed: 85,          // so far-offshore defenses wait longest
  deployTime: 6,          // setting up mid-wave takes this long, plus travel
  withdrawRefund: 0.5,
  repairBetweenWaves: 0.4,

  // Zone edges, measured seaward from the waterline (negative = inland, as true distance from the nearest water)
  zones: {
    outer:    { name: "Outer sea",   from: 1100, to: 700 },
    middle:   { name: "Middle sea",  from: 700,  to: 290 },
    shallows: { name: "Shallows",    from: 290,  to: 0 },
    beach:    { name: "Beach",       from: 0,    to: -110 },
    inland:   { name: "Inland",      from: -110, to: -210 },
    rear:     { name: "Far inland",  from: -210, to: -900 },
  },

  // limit: the most you can have at once. Leave it out for no limit.
  // priority: "big" ships first, "craft" landing craft first, "near" closest to shore
  defenders: {
    boat:    { name: "Drone boats", cost: 135, zones: ["outer", "middle"], range: 240, damage: 100, reload: 5.5,
               health: 120, ammo: 5, roundCost: 14, speed: 95, splash: 0, salvo: 1, interceptable: false, priority: "big",
               blurb: "Ram big ships far from shore. Escort guns can reach them." },
    mines:   { name: "Minefield", cost: 80, limit: 4, zones: ["middle", "shallows"], range: 62, damage: 65, reload: 1.6,
               health: 1, ammo: 6, roundCost: 8, splash: 34, salvo: 1, slow: 0.55, priority: "near",
               blurb: "Slows and hits anything crossing it. Minesweepers clear it." },
    missile: { name: "Missile truck", cost: 260, zones: ["rear"], range: 1150, minRange: 250, damage: 190, reload: 7,
               health: 110, ammo: 4, roundCost: 22, speed: 230, splash: 0, salvo: 1, interceptable: true, priority: "big",
               blurb: "Parks far inland and reaches the outer sea. Escorts can shoot its missiles down." },
    rocket:  { name: "Rocket battery", cost: 190, zones: ["inland", "rear"], range: 480, minRange: 60, damage: 27, reload: 9,
               health: 120, ammo: 5, roundCost: 13, speed: 260, splash: 40, salvo: 6, scatter: 26, interceptable: false, priority: "near",
               blurb: "Fires from inland, six rockets over an area. Best against bunched craft." },
    fpv:     { name: "FPV drone team", cost: 95, zones: ["beach", "inland", "rear"], range: 205, damage: 23, reload: 1.8,
               health: 75, ammo: 11, roundCost: 4, speed: 170, splash: 0, salvo: 1, interceptable: true, priority: "craft",
               blurb: "Quick and cheap at close range. Burns through ammunition." },
    gun:     { name: "Coastal gun", cost: 160, zones: ["beach", "inland", "rear"], range: 270, damage: 34, reload: 1.5,
               health: 170, ammo: 12, roundCost: 6, speed: 520, splash: 0, salvo: 1, interceptable: false, priority: "craft",
               blurb: "Tough and accurate. The best answer to hovercraft." },
    aa:      { name: "Anti-air team", cost: 120, zones: ["beach", "inland", "rear"], range: 330, damage: 60, reload: 2.4,
               health: 80, ammo: 8, roundCost: 8, speed: 380, splash: 0, salvo: 1, interceptable: false, priority: "craft", airOnly: true,
               blurb: "Shoots down helicopters. Can’t hit ships." },
  },

  // lands: it puts troops ashore and counts toward losing. landAt: how far past the waterline it goes to unload.
  // holdAt: stops this far from the waterline. Leave it out to run all the way in.
  attackers: {
    escort:    { name: "Escort warship", health: 480, speed: 18, holdAt: 255, length: 84,
                 range: 350, damage: 15, reload: 1.8,
                 interceptors: 7, interceptRange: 130, interceptReload: 1.3, interceptChance: 0.55 },
    sweeper:   { name: "Minesweeper", health: 170, speed: 24, holdAt: 60, length: 50,
                 range: 0, damage: 0, reload: 1, sweepRange: 90, sweepReload: 1.7 },
    transport: { name: "Landing ship", health: 420, speed: 17, holdAt: 480, length: 96,
                 range: 0, damage: 0, reload: 1, launchEvery: 3.5 },
    craft:     { name: "Landing craft", health: 62, speed: 31, length: 28, lands: true,
                 range: 130, damage: 5, reload: 1.6 },
    hover:     { name: "Hovercraft", health: 100, speed: 48, length: 36, lands: true, landAt: 45, unload: 4, hover: true,
                 range: 140, damage: 6, reload: 1.5 },
    heli:      { name: "Helicopter", health: 110, speed: 58, length: 38, lands: true, landAt: 175, unload: 4, air: true,
                 range: 150, damage: 6, reload: 1.4 },
  },

  // A beach is lost when maxAshore landings have happened on it. captureAt: this many landings beside the dock take it.
  // budget: paid before the wave. at: seconds after the wave starts. gap: seconds between ships.
  // lane: where along the coast (map y, north 200 to south 700) the group is heading. cargo: craft per landing ship.
  // carries: what a landing ship launches, landing craft unless it says otherwise.
  levels: [
    { name: "Heisong Beach", startBudget: 1200, maxAshore: 12, defenders: ["boat", "mines", "missile", "rocket", "fpv"],
      about: "One open beach.",
      brief: "An invasion fleet has left China and no one is coming to help. This is the first beach it will try.",
    waves: [
        { budget: 0, note: "A probing force, bunched together against the north end.", groups: [
          { type: "transport", count: 2, at: 0, gap: 6, lane: [270, 400], cargo: 6 } ] },
        { budget: 730, note: "The first escort. A minesweeper goes ahead of the landing ships.", groups: [
          { type: "sweeper", count: 1, at: 0, gap: 0, lane: [530, 530] },
          { type: "escort", count: 1, at: 2, gap: 0, lane: [480, 480] },
          { type: "transport", count: 3, at: 7, gap: 5, lane: [420, 650], cargo: 5 } ] },
        { budget: 870, note: "Two axes at once, north and south.", groups: [
          { type: "sweeper", count: 2, at: 0, gap: 3, lane: [260, 640] },
          { type: "escort", count: 2, at: 2, gap: 3, lane: [290, 610] },
          { type: "transport", count: 4, at: 9, gap: 4, lane: [240, 660], cargo: 5 } ] },
        { budget: 1000, note: "Fast craft run in alone first, to draw your fire.", groups: [
          { type: "craft", count: 10, at: 0, gap: 1.2, lane: [250, 650] },
          { type: "sweeper", count: 2, at: 6, gap: 3, lane: [350, 550] },
          { type: "escort", count: 2, at: 8, gap: 3, lane: [280, 620] },
          { type: "transport", count: 5, at: 16, gap: 4, lane: [300, 600], cargo: 5 } ] },
        { budget: 1300, note: "Everything they have left, along the whole beach.", groups: [
          { type: "sweeper", count: 3, at: 0, gap: 2, lane: [240, 660] },
          { type: "escort", count: 3, at: 3, gap: 3, lane: [250, 650] },
          { type: "transport", count: 5, at: 12, gap: 4, lane: [240, 660], cargo: 5 },
          { type: "craft", count: 10, at: 40, gap: 1, lane: [300, 600] },
          { type: "transport", count: 3, at: 45, gap: 4, lane: [340, 560], cargo: 5 } ] },
      ],
    },
    { name: "Anping Cove", startBudget: 1200, maxAshore: 14, defenders: ["boat", "mines", "missile", "rocket", "fpv", "gun"],
      limits: { boat: 5, mines: 2, missile: 4, rocket: 5, fpv: 6, gun: 5 }, // the most of each at once here, so one weapon can’t do everything
      about: "A harbor town behind two breakwaters.",
      brief: "The fleet wants a working harbor. Every ship has to come through the gap between the breakwaters.",
      captureAt: 3, dockUnload: 2.6, newFoe: "hover", newDef: "gun",
      waves: [
        { budget: 0, note: "Landing ships again, squeezed through the harbor mouth.", groups: [
          { type: "sweeper", count: 1, at: 0, gap: 0, lane: [450, 450] },
          { type: "transport", count: 3, at: 4, gap: 5, lane: [350, 550], cargo: 5 } ] },
        { budget: 560, note: "The first hovercraft. Mines won’t stop them.", groups: [
          { type: "hover", count: 8, at: 0, gap: 1.8, lane: [300, 600] },
          { type: "transport", count: 3, at: 8, gap: 5, lane: [380, 520], cargo: 5 } ] },
        { budget: 640, note: "Warships lead the way in.", groups: [
          { type: "sweeper", count: 2, at: 0, gap: 3, lane: [380, 520] },
          { type: "escort", count: 2, at: 2, gap: 4, lane: [360, 540] },
          { type: "transport", count: 4, at: 10, gap: 4, lane: [320, 580], cargo: 5 } ] },
        { budget: 720, note: "Hovercraft on both sides of the harbor.", groups: [
          { type: "hover", count: 6, at: 0, gap: 1.6, lane: [270, 340] },
          { type: "hover", count: 6, at: 6, gap: 1.6, lane: [560, 630] },
          { type: "escort", count: 1, at: 5, gap: 0, lane: [450, 450] },
          { type: "transport", count: 3, at: 14, gap: 5, lane: [360, 540], cargo: 5 } ] },
        { budget: 850, note: "They want the dock. Everything is aimed at the middle.", groups: [
          { type: "sweeper", count: 2, at: 0, gap: 3, lane: [420, 480] },
          { type: "escort", count: 2, at: 2, gap: 3, lane: [380, 520] },
          { type: "transport", count: 3, at: 10, gap: 4, lane: [410, 490], cargo: 5 },
          { type: "hover", count: 5, at: 22, gap: 1.5, lane: [410, 490] },
          { type: "transport", count: 2, at: 34, gap: 4, lane: [430, 470], cargo: 5 } ] },
        { budget: 950, note: "The whole harbor force at once.", groups: [
          { type: "sweeper", count: 3, at: 0, gap: 2, lane: [340, 560] },
          { type: "escort", count: 3, at: 3, gap: 3, lane: [340, 560] },
          { type: "hover", count: 6, at: 8, gap: 1.6, lane: [270, 630] },
          { type: "transport", count: 5, at: 14, gap: 4, lane: [310, 590], cargo: 5 },
          { type: "transport", count: 2, at: 46, gap: 5, lane: [400, 500], cargo: 4, carries: "hover" } ] },
      ],
    },
    { name: "Long Sands", startBudget: 1450, maxAshore: 16, defenders: ["boat", "mines", "missile", "rocket", "fpv", "gun", "aa"],
      limits: { boat: 5, missile: 4, rocket: 5, fpv: 7, gun: 6, aa: 6 },
      about: "Two landing areas split by a rocky cape.",
      brief: "This is the last beach, and everything left in the fleet is coming. There are two landing areas and one budget.",
      newFoe: "heli", newDef: "aa",
      waves: [
        { budget: 0, note: "The north beach first, with a few helicopters behind.", groups: [
          { type: "transport", count: 3, at: 0, gap: 5, lane: [140, 320], cargo: 5 },
          { type: "heli", count: 2, at: 24, gap: 3, lane: [180, 300] } ] },
        { budget: 850, note: "Now the south beach.", groups: [
          { type: "sweeper", count: 1, at: 0, gap: 0, lane: [660, 660] },
          { type: "escort", count: 1, at: 2, gap: 0, lane: [650, 650] },
          { type: "transport", count: 3, at: 8, gap: 5, lane: [580, 760], cargo: 5 },
          { type: "heli", count: 3, at: 26, gap: 3, lane: [560, 760] } ] },
        { budget: 950, note: "Both beaches at the same time.", groups: [
          { type: "sweeper", count: 2, at: 0, gap: 2, lane: [240, 660] },
          { type: "transport", count: 2, at: 6, gap: 4, lane: [160, 320], cargo: 5 },
          { type: "transport", count: 2, at: 8, gap: 4, lane: [580, 740], cargo: 5 },
          { type: "hover", count: 4, at: 20, gap: 2, lane: [150, 330] } ] },
        { budget: 1000, note: "A helicopter assault. Look inland.", groups: [
          { type: "heli", count: 6, at: 0, gap: 2, lane: [130, 330] },
          { type: "heli", count: 6, at: 12, gap: 2, lane: [570, 770] },
          { type: "escort", count: 2, at: 3, gap: 3, lane: [240, 660] },
          { type: "transport", count: 3, at: 12, gap: 5, lane: [200, 700], cargo: 5 } ] },
        { budget: 1100, note: "A feint in the south, then the real push in the north.", groups: [
          { type: "craft", count: 8, at: 0, gap: 1.2, lane: [560, 780] },
          { type: "escort", count: 2, at: 4, gap: 3, lane: [180, 320] },
          { type: "sweeper", count: 2, at: 2, gap: 3, lane: [160, 320] },
          { type: "transport", count: 4, at: 12, gap: 4, lane: [120, 350], cargo: 5 },
          { type: "hover", count: 5, at: 30, gap: 1.6, lane: [140, 340] } ] },
        { budget: 1200, note: "Landing ships full of hovercraft, with helicopters above.", groups: [
          { type: "sweeper", count: 2, at: 0, gap: 3, lane: [240, 660] },
          { type: "escort", count: 3, at: 2, gap: 3, lane: [200, 700] },
          { type: "transport", count: 4, at: 10, gap: 4, lane: [160, 740], cargo: 4, carries: "hover" },
          { type: "heli", count: 6, at: 30, gap: 2, lane: [160, 740] } ] },
        { budget: 1500, note: "Everything they have left, on both beaches.", groups: [
          { type: "sweeper", count: 3, at: 0, gap: 2, lane: [160, 740] },
          { type: "escort", count: 4, at: 3, gap: 3, lane: [150, 750] },
          { type: "transport", count: 6, at: 12, gap: 3.5, lane: [130, 770], cargo: 5 },
          { type: "heli", count: 9, at: 32, gap: 1.5, lane: [140, 760] },
          { type: "transport", count: 2, at: 48, gap: 4, lane: [240, 660], cargo: 4, carries: "hover" },
          { type: "craft", count: 8, at: 50, gap: 1.2, lane: [560, 780] } ] },
      ],
    },
  ],
};

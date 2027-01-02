// As Advertised: everything there is to find in it. Only words and numbers here; fight.js and run.js make them do
// something. In a `kit`, plain numbers are where somebody starts. In `up`, '*1.4' multiplies and '+2' adds.

// ---- The crowd's guns: the same one for everybody. A new one after every boss. `bosses` and `hordes` are for the card, out
// ---- of ten: how much of it a boss feels, and how well it keeps the others away. A test fires them all to see if that's true.
// ---- `with` is the perk that suits it best, `no` are the ones it gets nothing out of.

/** From when on the second edition counts, on the roads that everybody gets: see asOf in rules.js. A Monday, like every week. */
export const SECOND = '2027-01-04';

export const GUNS = {
  pistol: { name: 'Pistols', tier: 0, says: 'Better than nothing. One bullet, one zombie.', bosses: 1, hordes: 1, dmg: 10, rate: 2.2, range: 23 },
  smg: { name: 'Submachine guns', tier: 1, says: 'More than twice as many bullets. Not all of them are careful.', bosses: 4, hordes: 4, dmg: 15, rate: 5, range: 20, wild: 0.06 },
  rifle: { name: 'Hunting rifles', tier: 1, says: 'Slow and far. Every bullet goes through one zombie and into the next.', bosses: 4, hordes: 6, dmg: 28, rate: 1.55, range: 32, pierce: 1 },
  sawnoff: { name: 'Sawn-offs', tier: 1, says: 'Three pellets a shot, and each of them pushes somebody back. Up close only.', bosses: 5, hordes: 5, dmg: 18, rate: 1.5, range: 17, n: 3, wild: 0.13, push: 0.6 },
  nailgun: { name: 'Nail guns', tier: 1, says: 'Every nail slows them down. Ten, and they freeze. The frozen ones break when you walk into them.', bosses: 3, hordes: 4, dmg: 12.8, rate: 4, range: 19, wild: 0.03, chill: 0.1 },
  assault: { name: 'Assault rifles', tier: 2, says: 'Fast, far and straight. Every bullet goes through one zombie and into the next.', bosses: 10, hordes: 8, dmg: 28, rate: 4.4, range: 26, wild: 0.03, pierce: 1 },
  crossbow: { name: 'Crossbows', tier: 2, says: 'One bolt, up to five zombies. The last one is hit as hard as the first.', no: ['pierce', 'bounce'], bosses: 9, hordes: 10, dmg: 66, rate: 1.1, range: 33, pierce: 4 },
  flare: { name: 'Flare guns', tier: 2, says: 'Sets fire to whoever it hits, and whoever is standing next to them. The bigger your crowd, the hotter.', with: 'fire', bosses: 8, hordes: 8, dmg: 52, rate: 1.5, range: 24, burn: 0.32, lick: 1.3 },
  potato: { name: 'Potato cannons', tier: 2, says: 'Every potato explodes. Nobody knows why. Helmets, buckets and shields don\u2019t help.', with: 'blast', bosses: 5, hordes: 10, dmg: 31.5, rate: 1.05, range: 23, blast: 1.05 },
};

// ---- Parts: what elites and bosses leave lying around, for the crowd's guns. They go along to every gun after this one.
// ---- `gun` changes its numbers, `s` is like a souvenir's, and `no` are the guns that get nothing out of it. Whatever adds a
// ---- bullet says in `total` what all of them together are worth, next to what it was.

export const PARTS = {
  drainpipe: { since: SECOND, name: 'Drainpipe', says: 'Shoots 20% further, and hits 8% harder.', gun: { range: '*1.2', dmg: '*1.08' } },
  belt: { since: SECOND, name: 'Conveyor Belt', says: 'Shoots 15% faster. It\u2019s from the third checkout on the left.', gun: { rate: '*1.15' } },
  weights: { since: SECOND, name: 'Fishing Weights', says: 'Hits a third harder, but shoots 13% slower.', gun: { dmg: '*1.33', rate: '*.87' } },
  second: { since: SECOND, name: 'Second Barrel', says: 'One more bullet with every shot. They\u2019re all a little lighter.', gun: { n: '+1' }, total: 1.14, no: ['flare'] },
  needles: { since: SECOND, name: 'Knitting Needles', says: 'One bullet in four goes through one more zombie.', s: { pierce: 0.25 }, no: ['crossbow'] },
  rubber: { since: SECOND, name: 'Rubber Bands', says: 'One bullet in four bounces on to somebody else.', s: { bounce: 0.25 }, no: ['crossbow'] },
  icepack: { since: SECOND, name: 'Ice Pack', says: 'One bullet in three is ice cold. That makes them slow, and in the end it freezes them.', s: { cold: 0.33, coldX: 0.1 } },
  matches: { since: SECOND, name: 'Box of Matches', says: 'Now and then a bullet starts a fire. The bigger your crowd, the hotter.', s: { fire: 0.07, fireX: 0.1 }, no: ['flare'] },
  glove: { since: SECOND, name: 'Boxing Glove', says: 'Hits 6% harder, and whoever gets hit takes a step back.', gun: { push: '+.35', dmg: '*1.06' } },
  poppers: { since: SECOND, name: 'Party Poppers', says: 'One bullet in ten explodes.', gun: { pop: 0.1 }, no: ['potato'] },
  grater: { since: SECOND, name: 'Cheese Grater', says: 'A bullet that finishes somebody off flies on in four pieces, each twice as sharp.', gun: { bits: 4 } },
  satnav: { since: SECOND, name: 'Satnav', says: 'Bullets turn off towards whoever is nearest, and hit 6% harder. You still have to drive.', gun: { home: 3, dmg: '*1.06' } },
  opera: { since: SECOND, name: 'Opera Glasses', says: '7% more critical hits, and the big ones take 10% more damage.', s: { crit: 0.07, giant: 0.1 } },
  bell: { since: SECOND, name: 'Bicycle Bell', says: 'Gates go up 35% faster when you shoot at them.', s: { talk: 0.35 } },
};

// ---- Specialists: ordinary people who are very good at one thing. Five levels, and one last step (evo) for whoever
// ---- is at level five while the crew also knows the perk in `with`.

/** A name in the middle of a sentence. */
export const mid = (name) => name.replace(/^The /, 'the ');
/** Two of them, or more. */
export const both = (names) => names.map((n, i) => (i ? mid(n) : n)).join(', ').replace(/, ([^,]*)$/, ' and $1');

export const SPECIALISTS = {
  bouncer: {
    name: 'The Bouncer', gun: 'Minigun', with: 'rate', kit: { dmg: 32, rate: 10, on: 2.4, off: 1.2, range: 25 },
    up: [{ dmg: '*1.35' }, { on: '+1.2' }, { dmg: '*1.5' }, { rate: '*1.4' }],
    says: ['Long bursts, straight down the road.', '35% more damage.', 'Bursts last half as long again.', '50% more damage.', 'Fires 40% faster.'],
    evo: { name: 'The Guest List', says: 'Never stops firing. Nobody gets in.', up: { off: '*0', rate: '*1.4', dmg: '*1.7' } },
  },
  farmer: {
    name: 'The Farmer', gun: 'Shotgun', with: 'push', kit: { dmg: 58, n: 6, cd: 1, range: 13, fan: 0.3, push: 2.4, pierce: 0 },
    up: [{ n: '+2' }, { dmg: '*1.4' }, { cd: '*.8' }, { n: '+3', push: '*1.4' }],
    says: ['Blasts whatever comes close, and pushes it back.', 'Two more pellets.', '40% more damage.', 'Reloads 20% faster.', 'Three more pellets and a harder push.'],
    evo: { name: 'Both Barrels', says: 'More pellets, much wider, and they go through.', up: { n: '*1.4', fan: '*1.8', pierce: '+2', range: '*1.25' } },
  },
  birdwatcher: {
    name: 'The Birdwatcher', gun: 'Long rifle', with: 'crit', kit: { dmg: 90, cd: 1.6, n: 1, crit: 0.1, critX: 0 },
    up: [{ dmg: '*1.5' }, { crit: '+.2' }, { cd: '*.75' }, { dmg: '*1.6' }],
    says: ['Picks the toughest one. The shot goes through everything on the way.', '50% more damage.', '20% more critical hits.', 'Reloads 25% faster.', '60% more damage.'],
    evo: { name: 'The Rare Bird', says: 'Three shots at once, and critical hits that count.', up: { n: '+2', critX: '+1', dmg: '*.7' } },
  },
  pitcher: {
    name: 'The Pitcher', gun: 'Grenades', with: 'blast', kit: { dmg: 62, r: 1.6, cd: 1.7, n: 1, bits: 0 },
    up: [{ r: '*1.25' }, { n: '+1' }, { dmg: '*1.5' }, { n: '+1' }],
    says: ['Throws grenades where it is busiest.', 'Bigger explosions.', 'Two at a time.', '50% more damage.', 'Three at a time.'],
    evo: { name: 'The Grand Slam', says: 'Every grenade breaks up into four more.', up: { bits: '+4', dmg: '*1.4' } },
  },
  chef: {
    name: 'The Chef', gun: 'Flamethrower', with: 'fire', kit: { dmg: 6, len: 8.5, fan: 0.26, burn: 12.5, on: 2.4, off: 1, trail: 0 },
    up: [{ len: '*1.25' }, { burn: '*1.6' }, { fan: '*1.4', dmg: '*1.25' }, { off: '*0', dmg: '*1.2' }],
    says: ['A short, hot flame. They keep burning afterwards.', 'Reaches 25% further.', 'Burns 60% hotter.', 'A wider flame that does more damage.', 'Never turns the gas off.'],
    evo: { name: 'Flambé', says: 'Reaches 70% further, and sets fire to the road.', up: { len: '*1.7', dmg: '*1.6', burn: '*1.5', trail: '+1' } },
  },
  nurse: {
    name: 'The Nurse', gun: 'Darts', with: 'armour', kit: { every: 3.3, n: 1, dmg: 66, cd: 0.8, cure: 0 },
    up: [{ every: '*.8' }, { dmg: '*2' }, { every: '*.8' }, { n: '+1' }],
    says: ['Gets somebody who was bitten back on their feet every three seconds.', '20% quicker.', 'Her darts do twice the damage.', '20% quicker.', 'Two people at a time.'],
    evo: { name: 'The Miracle Cure', says: 'Every twentieth zombie turns out to be curable, and joins you.', up: { cure: '+20', dmg: '*1.5', every: '*.8' } },
  },
  electrician: {
    name: 'The Electrician', gun: 'Live wires', with: 'shock', kit: { dmg: 60, jumps: 4, cd: 1.15, reach: 3.4, strike: 0 },
    up: [{ jumps: '+2' }, { dmg: '*1.4' }, { cd: '*.8' }, { jumps: '+3', dmg: '*1.35' }],
    says: ['Lightning that jumps from one zombie to the next.', 'Two more jumps.', '40% more damage.', 'Strikes 20% more often.', 'Three more jumps, and it hits harder.'],
    evo: { name: 'The Power Cut', says: 'Whatever it hits three times gets a bolt from above.', up: { strike: '+3', dmg: '*1.25', jumps: '+3' } },
  },
  gamer: {
    name: 'The Gamer', gun: 'Drones', with: 'skill', kit: { n: 2, dmg: 36, rate: 3.2, bombs: 0 },
    up: [{ n: '+1' }, { dmg: '*1.4' }, { n: '+1' }, { n: '+1', rate: '*1.2' }],
    says: ['Two drones that fly ahead and do their own aiming.', 'Another drone.', '40% more damage.', 'Another drone.', 'Another drone, and they all fire faster.'],
    evo: { name: 'The Raid', says: 'Eight drones, and they have bombs now.', up: { n: '+3', bombs: '+1', dmg: '*1.15' } },
  },
  dogwalker: {
    name: 'The Dog Walker', gun: 'Good dogs', with: 'ult', kit: { n: 2, dmg: 38, rate: 2.6, v: 12, big: 0, frenzy: 0 },
    up: [{ n: '+1' }, { dmg: '*1.4' }, { n: '+1' }, { big: '+.6', v: '*1.25' }],
    says: ['Two dogs that run ahead and hold on.', 'Another dog.', 'They bite 40% harder.', 'Another dog.', 'Faster, and not afraid of the big ones.'],
    evo: { name: 'The Whole Pack', says: 'Seven dogs, and every catch makes them faster.', up: { n: '+3', frenzy: '+1', dmg: '*.85' } },
  },
  icecream: {
    name: 'The Ice Cream Man', gun: 'Soft serve', with: 'cold', kit: { dmg: 4, len: 9.5, fan: 0.32, chill: 0.05, brittle: 0, wave: 0 },
    up: [{ len: '*1.2' }, { chill: '*1.5' }, { dmg: '*2' }, { brittle: '+.5' }],
    says: ['Slows them down, then freezes them solid.', 'Reaches 20% further.', 'Freezes 50% faster.', 'Twice the damage.', 'Frozen zombies take half as much damage again.'],
    evo: { name: 'The Ice Age', says: 'Every five seconds, everything on the road freezes.', up: { wave: '+5', dmg: '*1.6', len: '*1.2' } },
  },
  carpenter: {
    name: 'The Carpenter', gun: 'Saw blades', with: 'bounce', kit: { dmg: 31, r: 0.55, cd: 1.9, n: 1, back: 0 },
    up: [{ n: '+1' }, { dmg: '*1.4' }, { r: '*1.4' }, { n: '+1' }],
    says: ['Blades that bounce off the kerb and never get stuck.', 'Two at a time.', '40% more damage.', 'Bigger blades.', 'Three at a time.'],
    evo: { name: 'The Sawmill', says: 'Huge blades, and they come back.', up: { r: '*1.6', dmg: '*1.5', back: '+1' } },
  },
  coach: {
    name: 'The PE Teacher', gun: 'Dodgeballs', with: 'pierce', kit: { dmg: 64, hops: 4, cd: 1.5, n: 1, grow: 0, split: 0 },
    up: [{ hops: '+2' }, { dmg: '*1.4' }, { n: '+1' }, { hops: '+2' }],
    says: ['A ball that bounces from head to head.', 'Two more heads.', '40% more damage.', 'Two balls.', 'Two more heads.'],
    evo: { name: 'Dodge This', says: 'Splits in two on the first head, and hits harder with every bounce.', up: { grow: '+.04', split: '+1' } },
  },
  dj: {
    name: 'The DJ', gun: 'Sound system', with: 'recruit', kit: { dmg: 86, r: 9.5, cd: 2.4, push: 2.6, echo: 0, drop: 0 },
    up: [{ r: '*1.2' }, { dmg: '*1.25' }, { cd: '*.85' }, { echo: '+1' }],
    says: ['A beat that hits everything nearby and pushes it back.', 'Louder: reaches 20% further.', '25% more damage.', 'A faster beat.', 'Every beat has an echo.'],
    evo: { name: 'Drop the Bass', says: 'Every fourth beat hits the whole road and stuns it.', up: { drop: '+4', dmg: '*1.1' } },
  },
  fireworks: {
    name: 'The Fireworks Man', gun: 'Rockets', with: 'range', kit: { dmg: 50, r: 1.4, cd: 2.1, n: 2, stars: 0 },
    up: [{ n: '+1' }, { dmg: '*1.4' }, { n: '+1' }, { r: '*1.3', n: '+1' }],
    says: ['Two rockets that find somebody by themselves.', 'Another rocket.', '40% more damage.', 'Another rocket.', 'Another rocket, and bigger bangs.'],
    evo: { name: 'The Grand Finale', says: 'Eight rockets that burst into stars.', up: { n: '+3', stars: '+1' } },
  },
  plumber: {
    name: 'The Plumber', gun: 'Pipe bombs', with: 'cash', kit: { dmg: 62, r: 1.7, cd: 1.4, n: 1, geyser: 0 },
    up: [{ n: '+1' }, { dmg: '*1.4' }, { r: '*1.15' }, { n: '+1' }],
    says: ['Leaves pipe bombs in their way.', 'Two at a time.', '40% more damage.', 'Bigger explosions.', 'Three at a time.'],
    evo: { name: 'The Burst Main', says: 'Every bomb hits the water main, and the jet throws them back.', up: { geyser: '+1', dmg: '*1.6' } },
  },
  beekeeper: {
    name: 'The Beekeeper', gun: 'Bees', with: 'dmg', kit: { n: 6, dmg: 18, rate: 1.7, hatch: 0 },
    up: [{ n: '+3' }, { dmg: '*1.5' }, { n: '+4' }, { rate: '*1.4' }],
    says: ['Six bees with nothing to lose.', 'Three more bees.', 'They sting 50% harder.', 'Four more bees.', 'They sting 40% faster.'],
    evo: { name: 'The Queen', says: 'Whatever the bees kill turns into more bees.', up: { hatch: '+1', n: '+4', dmg: '*2' } },
  },
  lecturer: {
    name: 'The Lecturer', gun: 'Laser pointer', with: 'xp', kit: { dmg: 92, ramp: 0.6, top: 4, n: 1, range: 31, through: 0 },
    up: [{ dmg: '*1.4' }, { ramp: '*1.6' }, { through: '+1' }, { top: '+2.5' }],
    says: ['Points at the toughest one, and it gets hotter the longer that takes.', '40% more damage.', 'Heats up faster.', 'Also burns whoever stands in between.', 'Gets much hotter in the end.'],
    evo: { name: 'The Last Slide', says: 'Four lasers at once. Any questions?', up: { n: '+3', dmg: '*.5' } },
  },
  roadworker: {
    name: 'The Road Worker', gun: 'Tar', with: 'hivis', kit: { dmg: 34, r: 2.1, slow: 0.45, life: 5, cd: 2.6, n: 1, roller: 0 },
    up: [{ r: '*1.2' }, { slow: '+.15' }, { dmg: '*1.6' }, { n: '+1' }],
    says: ['Tar on the road: slow, sticky and hot.', 'Bigger puddles.', 'Stickier.', '60% more damage.', 'Two puddles at a time.'],
    evo: { name: 'The Steamroller', says: 'Every six seconds, a steamroller goes up the road.', up: { roller: '+6', dmg: '*1.2' } },
  },
  cannonball: {
    since: SECOND, name: 'The Human Cannonball', gun: 'Cannon', with: 'range', kit: { dmg: 150, r: 2, cd: 1.5, low: 0, hops: 0 },
    up: [{ r: '*1.2' }, { dmg: '*1.4' }, { cd: '*.5' }, { low: '+1' }],
    says: ['Gets fired to where it is busiest, lands on it, and runs back.', 'Bigger landings.', '40% more damage.', 'Back in the cannon twice as fast.', 'Flies lower: everybody on the way gets hit as well.'],
    evo: { name: 'The Encore', says: 'Bounces on twice, each time to where it is busiest by then.', up: { hops: '+2', dmg: '*1.2' } },
  },
  fortune: {
    since: SECOND, name: 'The Fortune Teller', gun: 'Tarot cards', with: 'hivis', kit: { dmg: 120, cd: 1.5, n: 2, wait: 1.6, r: 0, pass: 0 },
    up: [{ n: '+1' }, { dmg: '*1.4' }, { r: '+1.3' }, { n: '+2' }],
    says: ['Tells two of them how it ends. A moment later, it does.', 'Three at a time.', '40% more damage.', 'It happens to whoever stands next to them as well.', 'Five at a time.'],
    evo: { name: 'I Saw That Coming', says: 'Whoever it is the end of passes it on to two others.', up: { pass: '+3', dmg: '*1.3' } },
  },
  magician: {
    since: SECOND, name: 'The Magician', gun: 'Playing cards', with: 'ult', kit: { dmg: 58, cd: 0.7, n: 1, every: 3.2, more: 0 },
    up: [{ every: '*.75' }, { n: '+1' }, { dmg: '*1.5' }, { every: '*.7' }],
    says: ['Throws sharp cards, and turns somebody into a rabbit every three seconds. Rabbits don\u2019t bite.', 'A rabbit 25% sooner.', 'Two cards at a time.', 'The cards do 50% more damage.', 'A rabbit 30% sooner.'],
    evo: { name: 'The Disappearing Act', says: 'Whoever stands next to the rabbit is gone, too. The cards do 50% more damage.', up: { more: '+1', dmg: '*1.5' } },
  },
};

// ---- What two specialists of level three or more can learn from each other.

export const DUOS = {
  honey: { of: ['chef', 'beekeeper'], name: 'Smoked Honey', says: 'Whoever burns to death lets out a bee, and every sting sets somebody else on fire.' },
  hottar: { of: ['chef', 'roadworker'], name: 'Hot Tar', says: 'Tar sets fire to whoever walks in it, three times as hot as the chef does.' },
  alaska: { of: ['chef', 'icecream'], name: 'Baked Alaska', says: 'Frozen zombies that catch fire explode.' },
  cuts: { of: ['icecream', 'carpenter'], name: 'Cold Cuts', says: 'Saws chill whoever they hit, and cut twice as deep into anything chilled.' },
  overclock: { of: ['electrician', 'gamer'], name: 'Overclocked', says: 'Every fourth drone shot is lightning.' },
  wetfloor: { of: ['electrician', 'plumber'], name: 'Wet Floor', says: 'Pipe bombs also give everybody nearby a shock, and stop them for a second.' },
  lan: { of: ['gamer', 'dj'], name: 'LAN Party', says: 'On every beat, all the drones fire a volley.' },
  beagles: { of: ['dogwalker', 'beekeeper'], name: 'Beagles', says: 'Two bees for every dog, and all of them hit 25% harder.' },
  fetch: { of: ['dogwalker', 'coach'], name: 'Fetch', says: 'The dogs bring the ball back: it is thrown 40% more often.' },
  innings: { of: ['pitcher', 'coach'], name: 'Extra Innings', says: 'Both of them throw two at a time.' },
  control: { of: ['farmer', 'bouncer'], name: 'Crowd Control', says: 'Zombies close by take 25% more damage from everybody.' },
  point: { of: ['birdwatcher', 'lecturer'], name: 'Point It Out', says: 'Whatever the laser is on takes 40% more damage from everybody.' },
  safety: { of: ['pitcher', 'fireworks'], name: 'Health and Safety', says: 'Every one of their explosions is followed by a smaller one.' },
  firstaid: { of: ['nurse', 'dj'], name: 'First Aid Tent', says: 'Every beat gets somebody back on their feet.' },
  roadworks: { of: ['plumber', 'roadworker'], name: 'Roadworks', says: 'Pipe bombs hit twice as hard in the tar, and leave a puddle of it behind.' },
  clubnight: { of: ['bouncer', 'dj'], name: 'Club Night', says: 'After every beat, the whole crowd shoots 50% faster for a second.' },
  vet: { of: ['nurse', 'dogwalker'], name: 'The Vet', says: 'Every fifteenth zombie the dogs catch turns out to be fine, and joins you.' },
  silver: { of: ['farmer', 'birdwatcher'], name: 'Countryside Code', says: 'Critical hits push them back and count half as much again.' },
  opening: { since: SECOND, of: ['cannonball', 'fireworks'], name: 'Grand Opening', says: 'Every landing sets off three rockets.' },
  net: { since: SECOND, of: ['cannonball', 'nurse'], name: 'Safety Net', says: 'Every landing gets two people back on their feet.' },
  omen: { since: SECOND, of: ['fortune', 'birdwatcher'], name: 'Bad Omen', says: 'Whoever the long rifle goes through is told how it ends, too.' },
  cat: { since: SECOND, of: ['fortune', 'magician'], name: 'Black Cat', says: 'It is the end of whoever stood next to the rabbit, too.' },
  vanishing: { since: SECOND, of: ['magician', 'icecream'], name: 'Vanishing Cream', says: 'With every rabbit, two of the frozen ones are gone as well.' },
  half: { since: SECOND, of: ['magician', 'carpenter'], name: 'Sawn in Half', says: 'Saws go three times as deep into the big ones.' },
};

// ---- Perks: everybody gets better at something. Five ranks. `per` is what one rank adds. The numbers on a card come from
// GAINS in rules.js, so the words don't need any.

export const PERKS = {
  rate: { name: 'Trigger Finger', says: 'Everybody shoots faster.', per: { rate: 0.08 } },
  dmg: { name: 'Sugar Rush', says: 'Everybody does more damage.', per: { dmg: 0.09 } },
  crit: { name: 'Keen Eye', says: 'More critical hits, and they hurt more.', per: { crit: 0.05, critX: 0.12 } },
  pierce: { name: 'Follow-Through', says: 'The crowd\u2019s bullets go through and hit the next one, too.', per: { pierce: 0.25 } },
  bounce: { name: 'Ricochet', says: 'The crowd\u2019s bullets bounce to somebody else.', per: { bounce: 0.15 } },
  blast: { name: 'Extra Powder', says: 'All explosions are bigger and stronger.', per: { area: 0.08, blast: 0.12 } },
  fire: { name: 'Hot Sauce', says: 'Bullets set some of them on fire, and every fire burns hotter. The bigger your crowd, the hotter.', per: { fire: 0.05, fireX: 0.14 } },
  cold: { name: 'Brain Freeze', says: 'Some bullets chill. That makes them slow, and in the end it freezes them.', per: { cold: 0.06, coldX: 0.12 } },
  shock: { name: 'Loose Wiring', says: 'Some bullets spark over to whoever is near.', per: { shock: 0.04, shockX: 0.14 } },
  push: { name: 'Steel Toes', says: 'Bullets push harder, and hurt more up close.', per: { push: 0.12, near: 0.16 } },
  armour: { name: 'Thick Coats', says: 'Not every bite gets through.', per: { armour: 0.07 } },
  range: { name: 'Long Barrels', says: 'Everybody shoots further, and a little harder.', per: { range: 0.09, dmg: 0.03 } },
  skill: { name: 'Overtime', says: 'Specialists do more damage.', per: { skill: 0.1 } },
  recruit: { name: 'Word of Mouth', says: 'The more zombies you kill, the more people turn up.', per: { recruit: 1 } },
  xp: { name: 'Quick Learners', says: 'More experience, which means more cards.', per: { xp: 0.09 } },
  cash: { name: 'Deep Pockets', says: 'More cash, and a little more damage.', per: { cash: 0.2, dmg: 0.02 } },
  ult: { name: 'Loud Whistle', says: 'Your leader\u2019s trick charges faster.', per: { ult: 0.35 } },
  hivis: { name: 'High Visibility', says: 'Attacks give more warning, and take fewer people.', per: { hazard: -0.12, warn: 0.1, speed: 0.05 } },
};
export const TOP = 5; // levels a specialist has, and ranks a perk has

// ---- Leaders. `plus` replaces the passive from rank five, and rank seven does the same for the trick.

export const LEADERS = {
  sarge: {
    name: 'Sarge', line: 'Retired twice. Didn\u2019t enjoy it.', start: 'bouncer', s: { crowd: 0.15 }, says: 'The crowd does 15% more damage.', plus: { s: { crowd: 0.3 }, says: 'The crowd does 30% more damage.' },
    ult: { name: 'Air Support', says: 'Bombs, all the way up the road.', more: 'Twice as many bombs.' },
  },
  nana: {
    name: 'Nana', line: 'Eighty-one, and not finished.', start: 'pitcher', s: { after: 4 }, says: 'Four people join after every road.', plus: { s: { after: 8 }, says: 'Eight people join after every road.' },
    ult: { name: 'Tea Time', says: 'Nobody can be bitten for five seconds, and five people join.', more: 'Eight seconds, and ten people.' },
  },
  kiki: {
    name: 'Kiki', line: 'Two million followers. Some of them real.', start: 'dj', s: { gate: 0.4 }, says: 'Blue gates give 40% more people.', plus: { s: { gate: 0.7 }, says: 'Blue gates give 70% more people.' },
    ult: { name: 'Going Live', says: 'Twelve followers turn up.', more: 'Twenty followers, and they shoot faster for a while.' },
  },
  tim: {
    name: 'Tim the Intern', line: 'Unpaid. Learns fast.', start: 'gamer', s: { xp: 0.25, start: -4 }, says: '25% more experience, but four people fewer to start with.', plus: { s: { xp: 0.4, start: 0 }, says: '40% more experience.' },
    ult: { name: 'Coffee Run', says: 'Everybody shoots twice as fast for six seconds.', more: 'Nine seconds.' },
  },
  lolly: {
    name: 'The Lollipop Lady', line: 'Traffic has always stopped for her.', start: 'icecream', s: { slow: 0.1 }, says: 'Zombies are 10% slower.', plus: { s: { slow: 0.2 }, says: 'Zombies are 20% slower.' },
    ult: { name: 'STOP', says: 'Everything on the road stands still for four seconds.', more: 'Six seconds, and they take half as much damage again.' },
  },
  rocco: {
    name: 'Rocco', line: 'Does his own stunts. Other people\u2019s too.', start: 'fireworks', s: { speed: 0.25, giant: 0.2 }, says: 'Moves faster, and big zombies and bosses take 20% more damage.', plus: { s: { speed: 0.35, giant: 0.4 }, says: 'Moves much faster, and big ones take 40% more damage.' },
    ult: { name: 'Motorbike', says: 'Rides up the road and back, through everything.', more: 'Leaves a trail of fire.' },
  },
  baron: {
    name: 'The Landlord', line: 'Technically, this is his road.', start: 'plumber', s: { rent: 0.08, cash: 0.2 }, says: '20% more cash, 8% interest after every road, and 1% more damage for every $15 you hold, up to 30%.', plus: { s: { rent: 0.12, cash: 0.4 }, says: '40% more cash, 12% interest after every road, and 1% more damage for every $15 you hold, up to 60%.' },
    ult: { name: 'Eviction', says: 'Hits everything on the road, and whoever it kills pays.', more: 'Hits twice as hard.' },
  },
  crook: {
    name: 'Level 1 Crook', line: 'You have seen him in the ad.', start: null, s: { dmg: -0.15, grow: 0.06 }, says: 'You choose who starts with him. 15% weaker at first, but every elite and boss makes him 6% better.', plus: { s: { dmg: -0.05, grow: 0.09 }, says: 'You choose who starts with him. 5% weaker at first, but every elite and boss makes him 9% better.' },
    ult: { name: 'Do You Know Who I Am?', says: 'Ten zombies change sides.', more: 'Twenty zombies change sides.' },
  },
  oops: {
    name: 'Doctor Oops', line: 'Her licence was a printout.', start: '?', s: { luck: 0.15, ult: 0.4 }, says: 'Starts with somebody at random. Better cards, and her trick charges 40% faster.', plus: { s: { luck: 0.3, ult: 0.7 }, says: 'Starts with somebody at random. Much better cards, and her trick charges 70% faster.' },
    ult: { name: 'Side Effects', says: 'Somebody else\u2019s trick, at random.', more: 'Always the stronger version.' },
  },
  keith: {
    name: 'Keith', line: 'Got bitten. Still comes to work.', start: 'nurse', s: { turn: 0.1 }, says: 'One zombie in ten gets up again on your side.', plus: { s: { turn: 0.18 }, says: 'One zombie in six gets up again on your side.' },
    ult: { name: 'Rise and Shine', says: 'Twelve zombies get up on your side.', more: 'Twenty-four zombies.' },
  },
};
export const RANKS = [0, 300, 800, 1600, 2800, 4400, 6500, 9200, 12500, 17000]; // points for ranks one to ten
export const RANK_SAYS = ['', '', '2% more damage for every rank.', 'Starts with a level two specialist.', '2% more damage for every rank.', 'A stronger talent.', 'Starts with six more people.', 'A stronger trick.', 'Starts with $60.', 'Starts with a level three specialist.', 'A golden outfit, and the trick is ready when a road starts.'];

// ---- Souvenirs: things from the side of the road. `s` changes numbers, everything else is looked up by name in the
// ---- fight. tier 0 is common, 1 is rare, and 2 only comes from bosses and has a catch.

export const RELICS = {
  socks: { name: 'Lucky Socks', tier: 0, says: 'Better cards.', s: { luck: 0.18 } },
  thermos: { name: 'Thermos', tier: 0, says: 'Camps bring in eight more people.', s: { camp: 8 } },
  tape: { name: 'Duct Tape', tier: 0, says: 'Crates and cages break 25% sooner.', s: { crate: -0.25 } },
  hailer: { name: 'Megaphone', tier: 0, says: 'Start every road with the trick half charged.', s: { ready: 0.5 } },
  boots: { name: 'Good Boots', tier: 0, says: 'The crew moves 25% faster.', s: { speed: 0.25 } },
  sandwich: { name: 'Suspicious Sandwich', tier: 0, says: 'Twelve people join right now, and there is room for eight more.', s: { cap: 8 }, now: { crew: 12 } },
  magnet: { name: 'Fridge Magnet', tier: 0, says: '15% more experience.', s: { xp: 0.15 } },
  piggy: { name: 'Piggy Bank', tier: 0, says: '30% more cash.', s: { cash: 0.3 } },
  cone: { name: 'Traffic Cone', tier: 0, says: 'The first six bites on every road do nothing.', s: { free: 6 } },
  umbrella: { name: 'Umbrella', tier: 0, says: 'Attacks from above take 40% fewer people.', s: { hazard: -0.4 } },
  lighter: { name: 'Lighter', tier: 0, says: 'Bullets start more fires, and every fire burns 10% hotter.', s: { fire: 0.08, fireX: 0.1 } },
  coolbox: { name: 'Cool Box', tier: 0, says: 'Bullets chill 10% more often.', s: { cold: 0.1, coldX: 0.1 } },
  battery: { name: 'Car Battery', tier: 0, says: 'Bullets spark 7% more often.', s: { shock: 0.07, shockX: 0.1 } },
  spring: { name: 'Mattress Spring', tier: 0, says: '20% more bullets bounce.', s: { bounce: 0.2 } },
  dumbbell: { name: 'Dumbbells', tier: 0, says: 'The crowd does 16% more damage.', s: { crowd: 0.16 } },
  trophy: { name: 'Somebody\u2019s Trophy', tier: 0, says: 'Specialists do 16% more damage.', s: { skill: 0.16 } },
  glasses: { name: 'Reading Glasses', tier: 0, says: '9% more critical hits.', s: { crit: 0.09 } },
  doorbell: { name: 'Doorbell', tier: 0, says: 'Blue gates start four higher.', s: { door: 4 } },
  coupons: { name: 'Coupon Book', tier: 0, says: 'Shops are 30% cheaper.', s: { shop: -0.3 } },
  flour: { name: 'Bag of Flour', tier: 0, says: 'Explosions are 18% bigger and 10% stronger.', s: { area: 0.18, blast: 0.1 } },
  jar: { name: 'Swear Jar', tier: 0, says: '$2 every time somebody is lost.', s: { swear: 2 } },
  banana: { name: 'Banana Skins', tier: 0, says: 'One zombie in eight slips on the way.', s: { slip: 0.125 } },
  tin: { name: 'Tin Opener', tier: 0, says: '25% more tins at the end of the run.', s: { tins: 0.25 } },
  photo: { name: 'Group Photo', tier: 2, says: '1% more damage for every three people in the crew.', s: { photo: 1 } },
  walkman: { name: 'Walkman', tier: 1, says: 'With fewer than 20 people, everybody does 60% more damage.', s: { lonely: 0.6 } },
  mirror: { name: 'Wing Mirror', tier: 1, says: 'One shot in five is fired twice.', s: { twice: 0.2 } },
  candle: { name: 'Birthday Candle', tier: 1, says: 'One more card at every level.', s: { cards: 1 } },
  gnome: { name: 'Garden Gnome', tier: 1, says: 'Every twentieth zombie you kill explodes.', s: { gnome: 20 } },
  knife: { name: 'Bread Knife', tier: 1, says: 'Critical hits do triple damage instead of double.', s: { critX: 1 } },
  kennel: { name: 'Bag of Treats', tier: 1, says: 'Dogs, bees and drones do 40% more damage.', s: { pets: 0.4 } },
  siren: { name: 'Ice Cream Van Chime', tier: 1, says: 'Anything chilled or burning takes 20% more damage.', s: { sick: 0.2 } },
  remote: { name: 'Universal Remote', tier: 1, says: 'The trick keeps a third of its charge.', s: { keep: 0.34 } },
  plaster: { name: 'Box of Plasters', tier: 1, says: 'One bite in eight doesn\u2019t get through.', s: { armour: 0.125 } },
  goldwatch: { name: 'Gold Watch', tier: 1, says: 'The longer the road, the faster everybody shoots: up to 30%.', s: { watch: 0.3 } },
  scratch: { name: 'Scratch Card', tier: 1, says: 'Cards are rare or better one time in three.', s: { luck: 0.5 } },
  heart: { name: 'Spare Key', tier: 1, says: 'When your leader falls, they get up again. Once.', s: {}, now: { lives: 1 } },
  contract: { name: 'The Small Print', tier: 2, says: '45% more damage. Camps no longer bring in people.', s: { dmg: 0.45, nocamp: 1 } },
  crown: { name: 'Paper Crown', tier: 2, says: 'Room for one more specialist. Blue gates give 25% less.', s: { slots: 1, gate: -0.25 } },
  bell: { name: 'Lead Coats', tier: 2, says: 'One bite in three doesn\u2019t get through. The crew moves 25% slower.', s: { armour: 0.33, speed: -0.25 } },
  vip: { name: 'VIP Pass', tier: 2, says: 'Room for 30 more people, and blue gates give 30% more. Everything in shops costs half as much again.', s: { cap: 30, gate: 0.3, shop: 0.5 } },
  copier: { name: 'Photocopier', tier: 2, says: 'Every third level counts twice. Zombies have 10% more health.', s: { copy: 3, foe: 0.1 } },
  hourglass: { name: 'Egg Timer', tier: 2, says: 'Zombies are 18% slower. Your leader\u2019s trick charges 40% slower.', s: { slow: 0.18, ult: -0.4 } },
  jackpot: { name: 'Fruit Machine', tier: 2, says: 'Every card is rare or better. One fewer to choose from.', s: { luck: 3, cards: -1 } },
  engine: { name: 'Loud Engine', tier: 2, says: 'Everybody shoots 35% faster. There are 15% more zombies.', s: { rate: 0.35, more: 0.15 } },
};

// ---- Zombies. hp is in pistol damage: 10 is one shot. v: how much faster than the road they come. cost: how much of
// ---- a road's budget one takes up, and what it is worth.

export const ZOMBIES = {
  shambler: { name: 'Shambler', says: 'Slow, but there are always more.', hp: 38, v: 1.3, r: 0.42, cost: 1 },
  runner: { name: 'Jogger', says: 'Never missed a morning. Three times as fast as the rest.', hp: 26, v: 4.4, r: 0.38, cost: 1.1 },
  bucket: { name: 'Buckethead', says: 'Small shots hardly hurt him. Hit hard.', hp: 48, v: 1.2, r: 0.43, cost: 2, armour: 6 },
  big: { name: 'Big Dave', says: 'Takes a lot, and takes three people with every bite.', hp: 330, v: 0.9, r: 0.85, cost: 8, heavy: 1, bite: 3 },
  spitter: { name: 'Spitter', says: 'Keeps his distance. Get out of the circle.', hp: 64, v: 1.6, r: 0.45, cost: 3 },
  dog: { name: 'Bad Dog', says: 'Fast, and never in a straight line.', hp: 24, v: 5.4, r: 0.4, cost: 1.3 },
  crawler: { name: 'Crawler', says: 'Half the zombie, twice the hurry.', hp: 11, v: 3.4, r: 0.32, cost: 0.5 },
  bloater: { name: 'Bloater', says: 'Bursts. Make sure it happens over there.', hp: 120, v: 1.5, r: 0.68, cost: 3 },
  riot: { name: 'Riot Cop', says: 'The shield has to go first. Explosions don\u2019t care.', hp: 80, v: 1.1, r: 0.5, cost: 4, shield: 210 },
  screamer: { name: 'Screamer', says: 'Everybody near her runs. Shoot her first.', hp: 100, v: 1.1, r: 0.45, cost: 4 },
  leaper: { name: 'Leaper', says: 'Lands where you were standing.', hp: 46, v: 2.4, r: 0.42, cost: 2.4 },
  doll: { name: 'Nesting Doll', says: 'There is a smaller one inside. And another.', hp: 110, v: 1.3, r: 0.7, cost: 4 },
  soldier: { name: 'Soldier', says: 'Remembers how to shoot. Slowly. Step out of the line.', hp: 130, v: 1.3, r: 0.48, cost: 4, armour: 4 },
  charger: { name: 'Prop Forward', says: 'Looks at you, then runs, and doesn\u2019t stop. Step aside.', hp: 380, v: 0.9, r: 0.85, cost: 9, heavy: 1, bite: 4 },
  doctor: { name: 'Night Doctor', says: 'Gets the others back up. Deal with him first.', hp: 170, v: 1.2, r: 0.46, cost: 6 },
  phantom: { name: 'Phantom', says: 'Half the time, there is nobody there to hit.', hp: 74, v: 2, r: 0.42, cost: 3 },
  nest: { name: 'The Nest', says: 'Doesn\u2019t move. A Crawler comes out every second until it\u2019s gone.', hp: 620, v: 0, r: 1.15, cost: 10, heavy: 1, bite: 4 },
  clown: { since: SECOND, name: 'Clown', says: 'Hit him, and he\u2019s somewhere else.', hp: 42, v: 1.6, r: 0.42, cost: 1.4 },
  mime: { since: SECOND, name: 'Mime', says: 'There is a wall in front of him. You can\u2019t see it, but your bullets can.', hp: 90, v: 1.3, r: 0.43, cost: 3.5 },
  dodgem: { since: SECOND, name: 'Dodgem', says: 'Bumps into you, backs off, and does it again. From kerb to kerb.', hp: 125, v: 2.6, r: 0.66, cost: 3.5 },
  mascot: { since: SECOND, name: 'Mascot', says: 'Whoever is close to him only feels half of it. Get him first.', hp: 200, v: 1.1, r: 0.6, cost: 6 },
  stilts: { since: SECOND, name: 'Stilt Walker', says: 'Steps over fire and tar. If he falls close by, he falls on you.', hp: 88, v: 2, r: 0.45, cost: 2.6 },
};
/** What can come out of the ground in each world, with how often. */
export const FAUNA = [
  { shambler: 10, runner: 4, bucket: 2.5, big: 0.9, spitter: 1.2, dog: 1.6 },
  { shambler: 8, runner: 3, bucket: 2, big: 1, spitter: 1, dog: 1, crawler: 3, bloater: 1.6, riot: 1.3, screamer: 0.7, leaper: 2, doll: 1 },
  { shambler: 7, runner: 3, bucket: 2, big: 1, spitter: 0.8, crawler: 2, bloater: 1.2, riot: 1.2, screamer: 0.7, leaper: 1.5, doll: 0.8, soldier: 1.8, charger: 0.8, doctor: 0.6, phantom: 2, nest: 0.45 },
  { shambler: 6, runner: 2.5, bucket: 1.6, big: 0.9, spitter: 0.6, dog: 0.8, crawler: 1.6, bloater: 0.8, leaper: 0.8, doll: 1, clown: 5, mime: 2.4, dodgem: 2, mascot: 1.6, stilts: 2.2 },
];
/** What makes an elite one. */
export const TRAITS = {
  swift: { name: 'Swift', says: 'twice as fast' },
  tough: { name: 'Armoured', says: 'small shots hardly hurt' },
  healing: { name: 'Healing', says: 'keeps getting better' },
  splitting: { name: 'Splitting', says: 'falls apart into four' },
  blazing: { name: 'Blazing', says: 'sets fire to the road' },
  popular: { name: 'Popular', says: 'brings friends' },
  shielded: { name: 'Shielded', says: 'has a shield that comes back' },
};
export const ELITES = ['Barry from Accounts', 'The Neighbour', 'Uncle Graham', 'The Traffic Warden', 'Coach Pete', 'The Estate Agent', 'Lord Mayor', 'The Night Manager', 'Aunt Hilda', 'The Lifeguard', 'Mister Whiskers', 'The Head Waiter'];

export const BOSSES = {
  bus: { name: 'The School Bus', line: 'No stops.', world: 0, hp: 1, says: 'Picks the lane you\u2019re in and drives down it. When it turns red, change lanes.' },
  butcher: { name: 'The Butcher', line: 'Fresh today.', world: 0, hp: 0.95, says: 'Throws things at where you stand, then jumps there himself. Get right out of the big circle.' },
  harbour: { name: 'The Harbour Master', line: 'You can\u2019t park there.', world: 1, hp: 1, says: 'Swings an anchor across the whole road, but for one gap. Stand in the gap.' },
  commuter: { name: 'The Commuters', line: 'All change, please.', world: 1, hp: 1, says: 'Carriages first. Until they\u2019re gone, the engine hardly feels a thing.' },
  tank: { name: 'The Tank', line: 'Somebody left the keys in.', world: 2, hp: 1, says: 'Thick all round, until the hatch opens to reload. That\u2019s when to give it everything.' },
  zero: { name: 'Patient Zero', line: 'He only had a cough.', world: 2, hp: 0.8, says: 'When there are beams, stand in the two dark lanes. When he has to cough, give him everything.' },
  hand: { name: 'The Hand', line: 'Can you do better than this?', world: 2, hp: 1.1, says: 'Taps where you stand, swipes with one gap, pinches from the sides. An ad goes away if you shoot the \u2715.' },
  ringmaster: { since: SECOND, name: 'The Ringmaster', line: 'Ladies and gentlemen.', world: 3, hp: 0.95, says: 'The hoop moves. Stay under it until it comes down. And when he takes a bow, give him everything.' },
  bigwheel: { since: SECOND, name: 'The Big Wheel', line: 'It came off.', world: 3, hp: 1, says: 'Rolls down one lane and back up another. When the lights flash, hop from side to side. When it gets stuck, give it everything.' },
};

export const WORLDS = [
  { name: 'Sunny Acres', line: 'A lovely place to raise a family.', bosses: ['bus', 'butcher'] },
  { name: 'The Docks', line: 'Everything comes in through here.', bosses: ['harbour', 'commuter'] },
  { name: 'Mount Misery', line: 'It started up here.', bosses: ['tank', 'zero'] },
  // You only get here if you turn off after the first one: see ahead in run.js.
  { since: SECOND, name: 'The Funfair', line: 'You must be this tall to leave.', bosses: ['ringmaster', 'bigwheel'] },
];
export const ROWS = 7; // stops in a world, the boss included

// ---- Roads. What makes one different from the next. gates, crates, foes: more or less than usual. only: who leads the
// ---- waves there, and rest: who walks behind them. in: the one world that has them.

export const SCENES = {
  plain: { name: 'Open road', says: 'Nothing special. Zombies.', from: 0, odds: 5 },
  rush: { name: 'Rush hour', says: 'Mostly joggers and dogs, and they are all late.', from: 0, odds: 2, only: { runner: 6, dog: 3, shambler: 2, leaper: 2 }, foes: 1.1 },
  toll: { name: 'Toll road', says: 'Twice as many gates.', from: 0, odds: 2, gates: 1.9, foes: 1.05 },
  delivery: { name: 'Delivery day', says: 'Crates all over the road.', from: 0, odds: 2, crates: 2.2 },
  petrol: { name: 'Petrol spill', says: 'Red barrels everywhere. They go off.', from: 0, odds: 2, barrels: 7, foes: 1.15 },
  jam: { name: 'Traffic jam', says: 'Wrecks in the way. Go round, or shoot until they blow up.', from: 0, odds: 2, wrecks: 7 },
  mines: { name: 'Minefield', says: 'Watch where you walk.', from: 1, odds: 1.6, mines: 16 },
  gym: { name: 'Gym night', says: 'Fewer of them, but all of them big.', from: 1, odds: 1.6, only: { big: 5, charger: 2.5, doll: 1.5, bloater: 2 }, rest: { bloater: 3, doll: 1, bucket: 2 }, foes: 1.05 },
  fog: { name: 'Fog', says: 'You see them late.', from: 1, odds: 1.4, fog: 1, foes: 0.95 },
  nursery: { name: 'Nesting ground', says: 'Hundreds of small ones.', from: 1, odds: 1.5, only: { crawler: 12, doll: 1.5, shambler: 3 }, foes: 1.15 },
  ghosts: { name: 'Old cemetery', says: 'Now you see them.', from: 2, odds: 1.5, only: { phantom: 8, shambler: 2, doctor: 1 }, rest: { phantom: 3, shambler: 2, crawler: 1 } },
  barracks: { name: 'Barracks', says: 'They kept their helmets on.', from: 2, odds: 1.5, only: { soldier: 5, riot: 2.5, bucket: 3 }, rest: { bucket: 5, soldier: 1, riot: 0.5 } },
  stalls: { since: SECOND, in: 3, name: 'Prize every time', says: 'Crates wherever you look. They only want you to have a go.', from: 1, odds: 3.4, crates: 2.6, foes: 1.1 },
  dodgems: { since: SECOND, in: 3, name: 'The dodgems', says: 'Everybody is driving, and nobody is looking.', from: 1, odds: 3.4, only: { dodgem: 6, clown: 3, stilts: 1 }, rest: { clown: 2, shambler: 3, runner: 1 } },
  parade: { since: SECOND, in: 3, name: 'The parade', says: 'Clowns, stilts and somebody in a very large head.', from: 1, odds: 3.4, only: { clown: 5, stilts: 3, mascot: 1.6, mime: 1.5 }, rest: { clown: 4, shambler: 2 }, foes: 1.05 },
  ghosttrain: { since: SECOND, in: 3, name: 'Ghost train', says: 'You see them late, and then you don\u2019t.', from: 1, odds: 3, fog: 1, only: { phantom: 4, clown: 3, shambler: 2, mime: 1 }, rest: { phantom: 1, shambler: 3, crawler: 2 }, foes: 0.9 },
};

// ---- The hideout: what tins buy, for good. Costs go up by `more` with every level.

export const HIDEOUT = {
  bunks: { name: 'Bunk Beds', says: 'Two more people at the start.', top: 10, cost: 30, more: 1.34, s: { start: 2 } },
  range: { name: 'Shooting Range', says: 'The crowd does 5% more damage.', top: 10, cost: 30, more: 1.38, s: { crowdX: 0.05 } },
  workshop: { name: 'Workshop', says: 'Specialists do 5% more damage.', top: 10, cost: 35, more: 1.38, s: { skillX: 0.05 } },
  canteen: { name: 'Canteen', says: 'Room for six more people.', top: 10, cost: 40, more: 1.34, s: { cap: 6 } },
  track: { name: 'Running Track', says: 'Everybody shoots 2.5% faster.', top: 10, cost: 55, more: 1.38, s: { rateX: 0.025 } },
  sewing: { name: 'Sewing Room', says: '2% more bites don\u2019t get through.', top: 8, cost: 60, more: 1.42, s: { armour: 0.02 } },
  library: { name: 'Library', says: '4% more experience.', top: 8, cost: 50, more: 1.4, s: { xp: 0.04 } },
  kitchen: { name: 'Kitchen', says: 'Camps bring in three more people.', top: 6, cost: 45, more: 1.5, s: { camp: 3 } },
  office: { name: 'Recruiting Office', says: 'Blue gates give 6% more people.', top: 6, cost: 75, more: 1.5, s: { gate: 0.06 } },
  cashbox: { name: 'Cash Box', says: '$15 more at the start.', top: 6, cost: 40, more: 1.5, s: { money: 15 } },
  siren: { name: 'Siren', says: 'The leader\u2019s trick charges 5% faster.', top: 6, cost: 60, more: 1.5, s: { ult: 0.05 } },
  lookout: { name: 'Lookout', says: 'Slightly better cards.', top: 6, cost: 80, more: 1.55, s: { luck: 0.05 } },
  radio: { name: 'Radio Mast', says: 'One more chance to swap your cards in every run.', top: 4, cost: 110, more: 1.9, s: { rerolls: 1 } },
  list: { name: 'Do-Not-Call List', says: 'Strike one more card off for the rest of a run.', top: 3, cost: 140, more: 2, s: { bans: 1 } },
  cannery: { name: 'Cannery', says: '8% more tins from every run.', top: 8, cost: 90, more: 1.5, s: { tins: 0.08 } },
  spare: { name: 'Spare Room', says: 'Room for one more specialist in every run.', top: 1, cost: 1100, more: 1, s: { slots: 1 } },
  coffee: { name: 'Coffee Machine', says: 'One more card to choose from at every level.', top: 1, cost: 1800, more: 1, s: { cards: 1 } },
  flares: { name: 'Flare Gun', says: 'Once per run, your leader gets up again.', top: 2, cost: 800, more: 3.2, s: { lives: 1 } },
};

/** Harder and harder, one rule at a time. All the rules up to the level you play at count together, and every level makes zombies tougher too: see statsOf. */
export const THREATS = [
  { says: 'There are 8% more zombies.', s: { more: 0.08 } },
  { says: 'You start with four people fewer.', s: { start: -4 } },
  { says: 'Zombies are 6% faster.', s: { slow: -0.06 } },
  { says: 'Elites have two traits.', s: { traits: 1 } },
  { says: 'Something else is waiting at the end of the road.', s: { hand: 1 } },
  { says: 'Shops charge 25% more.', s: { shop: 0.25 } },
  { says: 'There are another 10% more zombies.', s: { more: 0.1 } },
  { says: 'Camps and blue gates bring in a third fewer people.', s: { campX: -0.34, gate: -0.34 } },
  { says: 'Red gates start lower, and are harder to win over.', s: { red: 0.5 } },
  { says: 'Bosses have 30% more health.', s: { bossX: 0.3 } },
  { says: 'Attacks give 15% less warning.', s: { warn: -0.15 } },
  { says: 'Attacks take 40% more people.', s: { hazard: 0.4 } },
  { says: 'Big zombies take one more person with every bite.', s: { bite: 1 } },
  { says: 'You need 12% more experience for every level.', s: { xp: -0.12 } },
  { says: 'The last boss doesn\u2019t come alone.', s: { duel: 1 } },
];

// ---- The road of the week: from Monday to Sunday the same one for everybody, with something about it that isn't right.
// ---- `s` is like a souvenir's, `most` is the most there can be of something, and `gun` the only one there is. `shape` is for
// ---- MODES in run.js, `odds` and `gifts` say what the map has more or less of, `all` is what every ordinary stop turns into,
// ---- `road` goes along to every fight, `no` is what nobody would get anything out of, and `not` who doesn't lead there.
// ---- Which one it is: see week.js.

export const RULES = {
  sawnoffs: { since: SECOND, name: 'Sawn-offs only', says: 'Everybody has a sawn-off, and nobody gets anything else. Instead of new guns, there are more parts for this one.', gun: 'sawnoff' },
  nobody: { since: SECOND, name: 'Nobody special', says: 'No specialists this week. Just a lot of ordinary people, who hit twice as hard for once, and room for ten perks.', s: { crowdX: 1 }, most: { slots: 0 }, perks: 4, gifts: { training: 0 }, no: ['skill', 'trophy', 'crown', 'kennel'], not: ['crook', 'oops'] },
  bosses: { since: SECOND, name: 'Boss after boss', says: 'One road, one camp, one boss. And then again.', shape: { rows: 3, step: 1.6, picks: 14 } },
  buckets: { since: SECOND, name: 'Buckets for everybody', says: 'Somebody has been handing them out. Small shots hardly hurt, so hit hard.', road: { only: { bucket: 1 }, rest: { bucket: 1 } } },
  tricks: { since: SECOND, name: 'Showing off', says: 'Your leader\u2019s trick charges four times as fast. Everybody else does a third less.', s: { ult: 3, crowdX: -0.34, skillX: -0.34 } },
  few: { since: SECOND, name: 'Travelling light', says: 'Room for twenty people, and that\u2019s it. They hit three times as hard, and one bite in three doesn\u2019t get through.', s: { crowdX: 2, armour: 0.34 }, most: { cap: 20 }, no: ['sandwich', 'vip', 'thermos', 'photo'], not: ['kiki'] },
  potatoes: { since: SECOND, name: 'Potatoes only', says: 'Potato cannons for everybody, from the first road on. They all explode, and nobody knows why.', gun: 'potato' },
  sale: { since: SECOND, name: 'Everything must go', says: 'Three times the cash, and a shop round nearly every corner. But people learn only half as fast.', s: { cash: 2, xp: -0.5 }, shape: { cash: 120 }, odds: { shop: 14 } },
  late: { since: SECOND, name: 'Late for work', says: 'They\u2019re a third faster than usual. Luckily, so are you.', s: { slow: -0.33, rateX: 0.33, speed: 0.33 } },
  elites: { since: SECOND, name: 'Difficult people', says: 'There\u2019s one on every single road. They do leave something behind every time.', all: 'elite' },
  double: { since: SECOND, name: 'Two for one', says: 'Twice as many zombies, and half as tough.', s: { foe: -0.5, xp: -0.4 }, road: { foes: 2 } },
  gates: { since: SECOND, name: 'Just like the ad', says: 'Three times as many gates, and more zombies to go with them.', s: { more: 0.35 }, road: { gates: 3.4 } },
};

// ---- Events. What the choices do is in run.js, by the same names. folk: somebody might want to come along. in: as above.

export const EVENTS = {
  pins: { name: 'Pull the pin', says: 'A man in a dressing gown is stuck behind two golden pins. Above one of them is a heap of coins. Above the other is a lot of lava. He won\u2019t say which.', choices: [['left', 'Pull the left one'], ['right', 'Pull the right one'], ['leave', 'Leave him to it']] },
  skip: { name: 'The tiny \u2715', folk: 1, says: 'There is a \u2715 in the sky, no bigger than a fingernail. If you could hit exactly that, you could skip whatever comes next.', choices: [['tap', 'Aim for the \u2715'], ['wait', 'Wait the full 30 seconds']] },
  busstop: { name: 'Bus stop', folk: 1, says: 'Ten people are waiting for a bus that isn\u2019t coming. They have been queueing properly this whole time.', choices: [['invite', 'Ask them along'], ['bags', 'Offer to look after their bags']] },
  merge: { name: 'Merge', says: 'A machine hums at the side of the road. The picture on it shows two people going in, and one coming out, slightly larger.', choices: [['merge', 'Put two specialists in'], ['walk', 'Absolutely not']] },
  vending: { name: 'Vending machine', says: 'It still works. It takes notes, and it doesn\u2019t give change.', choices: [['buy', 'Put $# in'], ['kick', 'Kick it'], ['walk', 'Walk on']] },
  reviews: { name: 'The comments', says: 'Somebody has nailed ten years of reviews to a barn door. They are all about you.', choices: [['read', 'Read every single one'], ['burn', 'Burn the barn']] },
  wheel: { name: 'Daily spin', says: 'A large wheel with eight prizes on it, all of them amazing. It seems to slow down in odd places.', choices: [['spin', 'Spin it'], ['walk', 'Come back tomorrow']] },
  pro: { name: 'Level 99 player', says: 'He has every hat. He\u2019ll train one of your people personally, for a fee: eight of the others have to go and watch his videos.', choices: [['train', 'Send eight people off'], ['walk', 'Mute him']] },
  gate: { name: 'A gate in a field', folk: 1, says: 'No road, no fence. Just a gate, with \u00d72 on it. Somebody has tried to paint over a line of small print.', choices: [['through', 'Walk through it'], ['around', 'Walk around it']] },
  gym: { name: 'The gym is open', folk: 1, says: 'Twenty-four hours, it says on the door, and they meant it. The rowing machines are still warm.', choices: [['train', 'Train a perk'], ['raid', 'Raid the vending corner']] },
  trial: { name: 'Free trial', says: 'A souvenir of your choice, no strings attached. The man with the clipboard keeps his thumb over one paragraph.', choices: [['sign', 'Sign'], ['read', 'Move his thumb']] },
  shelter: { name: 'The shelter', folk: 1, says: 'A concrete door, a light under it, and voices. They have tinned peaches and a lot of questions.', choices: [['stay', 'Stay for the night'], ['swap', 'Swap stories for supplies']] },
  dog: { name: 'A good dog', says: 'It has been following you since the last road. It has a tag that says \u201cBoss\u201d.', choices: [['keep', 'Keep it'], ['owner', 'Look for the owner']] },
  survey: { name: 'Two-minute survey', says: '\u201cHow likely are you to recommend this apocalypse to a friend?\u201d The box for comments is quite large.', choices: [['ten', 'Ten out of ten'], ['one', 'One out of ten']] },
  tower: { name: 'The tower', says: 'A tower with a number on every floor. The people inside only fight whoever has a smaller one.', choices: [['climb', 'Send your best up'], ['sell', 'Sell tickets']] },
  petrol: { name: 'Petrol station', says: 'The pumps are full, the shop is open, and nobody is smoking for once.', choices: [['fill', 'Fill every bottle you have'], ['shop', 'Look around the shop']] },
  actor: { name: 'The actor from the ad', folk: 1, says: '\u201cI don\u2019t really play it,\u201d he says. \u201cThey just told me to look surprised.\u201d He\u2019d like to come along and see what it\u2019s about.', choices: [['join', 'Let him join, with his crew'], ['sign', 'Ask for an autograph']] },
  storm: { name: 'Shortcut', folk: 1, says: 'The short way goes past the old hospital. The long way goes past a very nice view.', choices: [['short', 'The short way'], ['long', 'The long way']] },
  ducks: { since: SECOND, in: 3, name: 'Hook a duck', says: 'Plastic ducks go round and round in a paddling pool. Every one of them wins a prize, says the sign. The man with the hooks hasn\u2019t blinked since you got here.', choices: [['hook', 'Hook one'], ['tip', 'Tip the pool over']] },
  striker: { since: SECOND, in: 3, name: 'Test your strength', folk: 1, says: 'A hammer, a bell, and a board that goes from \u201cfeeble\u201d to \u201chero\u201d. Nobody has rung the bell since 1974.', choices: [['swing', 'Send your strongest'], ['lean', 'Lean on the hammer']] },
};

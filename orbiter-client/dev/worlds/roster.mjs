// The simulated pilots' names and roles (dev/worlds/README.md). Call signs read like a pilot's, with
// ".sim" after them: the contracts have no field for "simulated", so the name says it (and pilots.json in
// the world's folder lists them).

export const SIM_TAG = '.sim'

const CALLSIGNS = `Vesper Kestrel Rook Juno Mira Tamsin Okafor Sable Corvid Halcyon Nyx Brisk Talon Wren Orrin Kite Lark
Ash Pike Quill Marlow Fenn Ingrid Sol-9 Dace Ember Hollis Rhee Cobalt Vance Magpie Petra Osei Lune Harrow Briar Calder Zeph
Nadia Kepler Moss Teague Riven Selka Bram Ochre Tycho Ines Garnet Lowe Sparrow Idris Fable Anouk Drift Kael Vash Torvin
Yara Crane Hale Sorrel Pax Brannock Mako Ilse Rusk Delphi Cass Wick Orla Thane Jory Sunniva Ferro Laika Dov Pell Saga
Navarro Bex Quorra Hask Isolde Ravi Tuck Emeric Glint Varga Noor Stellan Haze Cato Rafe Ottoline Brine Kasimir Juniper Ludo
Ziva Arno Tilde Morrow Echo Rasmus Oona Gideon Faye Strand Koji Merit`.split(/\s+/)

const SHIPS = `Long Haul|Salt Line|Driftwood|Far Reach|Ironbark|Patience|Small Mercy|Second Wind|Tin Lantern|Good Fortune|Night Heron
|Slow Burn|Copper Kettle|Wayfarer|Old Faithful|Grey Goose|Last Light|Starling|Quiet Riot|Bright Wake|Lucky Seven|Half Measure
|Mule|Ballast|Red Ledger|Cold Comfort|Fair Winds|Black Pearl II|Halfpenny|Sundowner|Morning Star|Gilded Cage|Bramble|Sea Glass
|Long Odds|North Star|Rust Bucket|Iron Lung|Cinder|Bluebird|Carrion|Hard Bargain|Rolling Stone|Night Owl|Pilgrim|Dust Devil
|Paper Moon|Steady On|Nine Lives|Kingfisher|Vagabond|Merchant Prince|Heavy Heart|Windfall|Tallow|Sixpence|Copperhead|Lodestar
|Wildfire|Low Tide|Thistle|Brass Monkey|Shoestring|Glory Hound|Pale Horse|Undertow|Hearth|Saltcellar|Overdue|Sure Thing
|Forager|Mended Net|Wanderlust|Quickstep|Grindstone|Firefly|Tamarind|Atlas|Bootstrap|Second Chance|Gravedigger|Harvest Moon
|Oxcart|Long Shot|Stray Dog|Night Market|Hammerhead|Juniper|Whetstone|Odd Job|Silver Lining|Mooncalf|Tenacity|Wildcard|Spindrift
|Cartwheel|Hollow Point|Lantern Fish|Broken Compass|Fieldmouse|Sweet Talk|Big Sky|Daybreak|Coal Train|Hopscotch|Undaunted
|Meridian|Pocket Change|Rainmaker|Shepherd|Sandpiper|Ragged Edge|Contraband|Brightwater|Piecemeal|Muleskinner`
  .split('|')
  .map((s) => s.trim())

/**
 * Roles, by share of the crowd:
 * - explorer: pushes outward along its own bearing, discovering stars; claims and names some it finds.
 * - builder: settles a home star some way out and builds its planets up the line, shopping at Sol.
 * - miner: a builder of asteroids (platform, mine, mining drones, port, armory).
 * - trader: works ports for profit, mostly Sol's, some roaming to pilots' ports.
 * - raider: fits weapons, lays sieges on other pilots' planets, files claims, repairs at Earth.
 */
const SHARES = [
  ['explorer', 0.22],
  ['builder', 0.32],
  ['miner', 0.1],
  ['trader', 0.24],
  ['raider', 0.12]
]

/** A small seeded random, so a roster is the same every time it's made with the same seed. */
export function seeded(seed) {
  let s = seed >>> 0 || 1
  return () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return (s >>> 0) / 4294967296
  }
}

/** `count` pilots on accounts `first`.. (anvil's test accounts): call sign, ship, role, corporation, chattiness. */
export function makeRoster(count, first = 10, seed = 8) {
  if (count > CALLSIGNS.length) throw new Error(`At most ${CALLSIGNS.length} simulated pilots (one call sign each).`)
  const rand = seeded(seed)
  const shuffle = (list) => list.map((v) => [rand(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v)
  const callsigns = shuffle(CALLSIGNS)
  const ships = shuffle(SHIPS)
  const roles = []
  for (const [role, share] of SHARES) for (let i = 0; i < Math.round(share * count); i++) roles.push(role)
  while (roles.length < count) roles.push('trader')
  const mixed = shuffle(roles.slice(0, count))
  // a few talkers among the traders and builders
  let talkers = Math.max(2, Math.round(count / 20))
  return mixed.map((role, i) => {
    const talker = talkers > 0 && (role === 'trader' || role === 'builder') && rand() < 0.5 ? (talkers--, true) : false
    return {
      account: first + i,
      callsign: callsigns[i] + SIM_TAG,
      ship: ships[i % ships.length],
      role,
      corporation: 1 + Math.floor(rand() * 3),
      chat: talker ? 'talker' : 'quiet'
    }
  })
}

const STAR_NAMES = `Halden|Cinder|New Hope|Brightwell|Tamsin Rest|Okafor Reach|Greywater|Sable Point|Last Call|Lantern|Corvid Gate
|Kestrel Hollow|Miras Folly|Ashfall|Farhold|Wrens Nest|Quietude|Ironmarch|Haven|Saltmarsh|Emberline|Orrin Deep|Pikes Peak
|Tidewater|Hearthstone|Larkspur|Driftmoor|Calder Reach|Morrow|Juno Landing|Nyx Hollow|Harrow End|Lunes Light|Kite Rock|Fennmark`
  .split('|')
  .map((s) => s.trim())

export function starName(rand) {
  const base = STAR_NAMES[Math.floor(rand() * STAR_NAMES.length)]
  return rand() < 0.5 ? base : `${base} ${['II', 'III', 'IV', 'Prime', 'Minor'][Math.floor(rand() * 5)]}`
}

/** What pilots say in galaxy chat, by occasion. {star}, {planet}, {good}, {who} are filled in. */
export const CHAT = {
  discover: ['New star charted out past {star}. Nobody home yet.', 'Scanned {star}. Lonely out here.', 'Charted {star}, black skies and quiet.', 'Anyone been past {star}? Nothing on the maps.'],
  claim: ['Staked a claim at {star}. Hands off.', 'Filed my deed at {star}. Come visit once the Citadel is up.', 'Claimed a rock at {star}. Mine now.'],
  build: ['{building} going up at {star}.', 'Another {building} done at {star}. Slow and steady.', 'Finally broke ground on a {building} at {star}.'],
  siege: ['Laying siege at {star}. Nothing personal.', 'Guns out over {star}.', 'Whoever owns {star}: you should have built walls.'],
  besieged: ['Under siege at {star}! Anyone armed nearby?', 'Raiders over my planet at {star}. Help appreciated.', 'Someone is shelling {star}. Rude.'],
  seized: ['{star} is under new management.', 'Took the planet at {star}. Thanks for building it.'],
  trade: ['Good prices on {good} at Sol right now.', 'Buying {good} cheap, selling dear. The usual.', 'Who keeps cleaning out the {good} at Earth?', 'Ports at Sol are thin on {good} today.'],
  idle: ['Quiet shift.', 'Long haul today. Coffee is terrible.', 'Anyone else hear Minerva humming?', 'Fuel up, fly safe.', 'Rates at the yard went up again.', 'Corp meeting ran long. Back in the black soon.']
}

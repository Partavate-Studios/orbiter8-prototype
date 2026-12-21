// The words and pictures of "How planets grow" (star-map/tech-tree.vue). Every number the chain
// can tell us (what a building costs and needs, how long it takes, the Autofactory's parts, the claim
// fee, the colonist price, growth and production) is read at run time from the SDK's rules
// (sdk/src/contracts.js, planetRules), so this file holds only what the SDK has no table for:
// - what each step gives, mirroring docs/tech-trees/upgrades.md (Planet buildings, Branches,
//   Asteroid buildings) and the contracts (Planets.sol build and _nextStep);
// - what each class sells and its ports buy, mirroring docs/tech-trees/planet-classes.md and
//   Market._setMix (contracts/src/market/Market.sol);
// - the siege's layers and the parts' battle numbers, mirroring docs/tech-trees/upgrades.md
//   (Planet defenses, Ship parts) and the constants in contracts/src/battle/Combat.sol and Armory.sol.
// When the contracts change, fix those Markdown files and this one together. Only what is in the
// game today is here; the ideas and planned buildings in docs/tech-trees/ are left out.
import claim from '@/assets/art/claim.svg'
import colonists from '@/assets/art/colonists.svg'
import citadel from '@/assets/art/citadel.svg'
import colony from '@/assets/art/colony.svg'
import station from '@/assets/art/station.svg'
import port from '@/assets/art/port.svg'
import yards from '@/assets/art/yards.svg'
import armory from '@/assets/art/armory.svg'
import autofactory from '@/assets/art/autofactory.svg'
import beltPlatform from '@/assets/art/belt-platform.svg'
import beltMine from '@/assets/art/belt-mine.svg'
import droneSwarm from '@/assets/art/drone-swarm.svg'
import repairs from '@/assets/art/repairs.svg'
import orbitalPlatform from '@/assets/art/orbital-platform.svg'
import bfg from '@/assets/art/bfg.svg'
import moonGuns from '@/assets/art/moon-guns.svg'
import water from '@/assets/art/good-water.svg'
import metals from '@/assets/art/good-metals.svg'
import rare from '@/assets/art/good-rare.svg'
import he3 from '@/assets/art/good-he3.svg'
import organics from '@/assets/art/good-organics.svg'
import silicon from '@/assets/art/good-silicon.svg'
import equipment from '@/assets/art/good-equipment.svg'
import electronics from '@/assets/art/good-electronics.svg'
import { ASTEROID_ART } from '@/libs/body-art'

/** Each good's picture, by the Market's good id (0 water … 7 electronics). */
export const GOOD_ART = [water, metals, rare, he3, organics, silicon, equipment, electronics]

/**
 * The growth map: a planet's line, the Autofactory off the Colony, and an asteroid's line under the
 * planet steps it shares numbers with. `col` is the column along the line, `lane` the row (0 the
 * branch above, 1 planets, 2 asteroids). `step` names the building in the SDK's rules: `building`
 * for rules.buildings, `asteroid` for rules.asteroidBuildings.
 */
export const GROW_NODES = [
  {
    id: 'claim',
    name: 'Claim',
    col: 1,
    lane: 1,
    art: claim,
    kind: 'claim',
    what: 'Make a planet or an asteroid yours. Its deed is an NFT in your wallet.',
    gives: 'The body is yours to build on. Nobody else can land people or build there.'
  },
  {
    id: 'people',
    name: 'Colonists',
    col: 2,
    lane: 1,
    art: colonists,
    kind: 'people',
    what: 'Recruit people at Earth and carry them out in your holds, a hundred to a hold.',
    gives: 'Landed people wait for a Citadel (or an asteroid’s Platform) before they settle and grow.'
  },
  {
    id: 'citadel',
    name: 'Citadel',
    col: 3,
    lane: 1,
    art: citadel,
    building: 1,
    what: 'The first building: a fort and a home on the surface.',
    gives: 'People start to grow toward the planet’s cap, and it makes the goods its class sells into its storage (none while besieged).'
  },
  {
    id: 'colony',
    name: 'Colony',
    col: 4,
    lane: 1,
    art: colony,
    building: 2,
    what: 'Domes and fields: the planet becomes a working world.',
    gives: 'Opens the Station, and the Autofactory beside the line.'
  },
  {
    id: 'station',
    name: 'Station',
    col: 5,
    lane: 1,
    art: station,
    building: 3,
    what: 'A station in orbit over the planet.',
    gives: 'Opens the Port.'
  },
  {
    id: 'port',
    name: 'Port',
    col: 6,
    lane: 1,
    art: port,
    building: 4,
    what: 'A market at your station, trading by the planet’s class.',
    gives: 'Pilots trade at your port, and you take the fee on every trade.'
  },
  {
    id: 'yards',
    name: 'Yards',
    col: 7,
    lane: 1,
    art: yards,
    building: 5,
    what: 'A shipyard at your port.',
    gives: 'Visiting pilots buy cargo holds, drone bays and engine range there.'
  },
  {
    id: 'armory',
    name: 'Armory',
    col: 8,
    lane: 1,
    art: armory,
    building: 6,
    what: 'Weapons and armor for sale at your station: the top of the line.',
    gives: 'Pilots fit weapons and armor here, and you take a cut.'
  },
  {
    id: 'autofactory',
    name: 'Autofactory',
    col: 4,
    lane: 0,
    art: autofactory,
    building: 7,
    what: 'A factory beside the line, any time after the Colony.',
    gives: 'Builds drones, weapons, defenses, platforms, repair bots and the BFG from the goods in storage, five orders at a time. See the Autofactory tab.'
  },
  {
    id: 'a-platform',
    name: 'Platform',
    col: 3,
    lane: 2,
    art: beltPlatform,
    asteroid: 1,
    what: 'An asteroid’s first step: a deck and a dome bolted to the rock.',
    gives: 'People live on the asteroid: a hundred for each unit of its size.'
  },
  {
    id: 'a-mine',
    name: 'Mine',
    col: 4,
    lane: 2,
    art: beltMine,
    asteroid: 2,
    what: 'A derrick on the rock.',
    gives: 'The asteroid’s drones go to work: they mine what the rock is made of into its store, or stand guard.'
  },
  {
    id: 'a-port',
    name: 'Asteroid port',
    col: 6,
    lane: 2,
    art: port,
    asteroid: 4,
    what: 'A market on the asteroid. Asteroids skip the Station: they have no orbit to fill.',
    gives: 'Trades from the asteroid’s own store; you take the fee.'
  },
  {
    id: 'a-armory',
    name: 'Asteroid armory',
    col: 8,
    lane: 2,
    art: armory,
    asteroid: 6,
    what: 'Defenses for the rock. Asteroids have no Yards and no Autofactory.',
    gives: 'Weapon mounts like a moon’s, a small shield, and defense drones.'
  }
]

/** The map's lines: from → to. */
export const GROW_EDGES = [
  ['claim', 'people'],
  ['people', 'citadel'],
  ['citadel', 'colony'],
  ['colony', 'station'],
  ['station', 'port'],
  ['port', 'yards'],
  ['yards', 'armory'],
  ['colony', 'autofactory'],
  ['people', 'a-platform'],
  ['a-platform', 'a-mine'],
  ['a-mine', 'a-port'],
  ['a-port', 'a-armory']
]

/**
 * What each class sells (and makes) and what its ports buy, by good id: Market._setMix, as
 * planet-classes.md lists it. 10–12 are the asteroids (10 + composition).
 */
export const CLASS_MIX = {
  0: { sells: [4, 6, 7], buys: [1, 2, 3, 5], note: 'The most livable: the industry worlds.' },
  1: { sells: [1, 5], buys: [0, 3, 4], note: 'Thin crust, rich veins.' },
  2: { sells: [0, 4], buys: [1, 6, 7], note: 'Sea farms; sand on the sea floor.' },
  3: { sells: [2, 5], buys: [0, 4, 6], note: 'Dune fields over old ore beds.' },
  4: { sells: [0], buys: [2, 4, 7], note: 'Helium-3 trapped in the ice.' },
  5: { sells: [1, 2], buys: [0, 5, 7], note: 'Glass fields around the vents.' },
  6: { sells: [3], buys: [1, 4, 6], note: 'Floating cities; ice in the rings. Gas giants are big: sizes 16 to 63.' },
  7: { sells: [1, 6], buys: [0, 3, 4], note: 'Iron worlds with foundries.' },
  8: { sells: [2, 5], buys: [0, 6, 7], note: 'Molten metal near the surface.' },
  9: { sells: [4], buys: [1, 6, 7], note: 'Thick air, thicker water.' },
  10: { sells: [0, 4], buys: [3, 6, 7], note: 'Dark, crumbly, rich in ice and carbon.' },
  11: { sells: [1, 5], buys: [0, 4, 7], note: 'Stony rock: metals and sand.' },
  12: { sells: [1, 2], buys: [0, 3, 6], note: 'Solid ore: metals and rare elements.' }
}

/** The asteroid kinds, as the Classes tab lists them after the planets (BeltGen composition 0–2). */
export const ASTEROID_KINDS = [
  { cls: 10, name: 'Carbonaceous asteroid', art: ASTEROID_ART[0] },
  { cls: 11, name: 'Silicate asteroid', art: ASTEROID_ART[1] },
  { cls: 12, name: 'Metallic asteroid', art: ASTEROID_ART[2] }
]
/** People per unit of an asteroid's size once its Platform stands (Planets.ASTEROID_PEOPLE), and its sizes (BeltGen). */
export const ASTEROID_PEOPLE = 100
export const ASTEROID_SIZES = [1, 8]

/**
 * The Autofactory's parts by tier (docs/tech-trees/crafting.md), by Factory part id, with what each
 * does in battle (Combat.sol) and where it goes: `ship`, `planet`, `moons`.
 */
export const PART_TIERS = [
  { name: 'I · Basics', parts: [0, 9, 1, 5, 2] },
  { name: 'II · Weapons', parts: [3, 4, 6] },
  { name: 'III · For planets', parts: [7] },
  { name: 'IV · The big one', parts: [8] }
]
export const PART_INFO = {
  0: { art: droneSwarm, fits: ['ship', 'planet'], does: '2 damage a round each, double against weapons; point defense can’t stop them. 10 hit points.' },
  9: { art: droneSwarm, fits: ['ship'], does: 'Mines asteroids for you. Never sent into battle, so never lost.' },
  1: { art: repairs, fits: ['ship', 'planet'], does: 'Mends armor during a siege: 2 a round each on a ship, 5 on a planet.' },
  5: { ship: { armor: 5 }, fits: ['ship', 'planet'], does: '50 hit points a plate. Takes hits after the shield. Railguns do double against it.' },
  2: { ship: { pointDefense: 6 }, fits: ['ship', 'planet', 'moons'], does: 'Stops 15 missile damage a round. 30 hit points.' },
  3: { ship: { railguns: 3 }, fits: ['ship', 'planet', 'moons'], does: '12 damage a round: double against armor, a quarter against shields.' },
  4: { ship: { missiles: 3 }, fits: ['ship', 'planet', 'moons'], does: '12 damage a round: double against shields and platforms. Point defense stops them.' },
  6: { ship: { shields: 3 }, fits: ['ship', 'planet'], does: '60 a level, regaining a tenth of its strength every round.' },
  7: { art: orbitalPlatform, fits: ['planet'], does: '150 hit points and 4 more weapon mounts. Up to 3 a planet. The siege hits them first.' },
  8: { art: bfg, fits: ['planet'], does: 'One 300-damage shot, every 6 hours. One a planet. 200 hit points.' }
}
export const FIT_NAMES = { ship: 'Your ship', planet: 'Your planet', moons: 'Its moons' }

/**
 * A siege on a planet, outside in: where the hits land, in order (upgrades.md, Planet defenses;
 * Combat.sol, Armory.sol). Rounds every 30 minutes; allies at the star fire with the planet.
 */
export const DEFENSE_LAYERS = [
  {
    id: 'platforms',
    name: 'Orbital platforms',
    color: '#b9a6d6',
    art: orbitalPlatform,
    rules: 'Up to 3, from the Autofactory. 150 hit points each, and each adds 4 weapon mounts. Missiles do double against them. Destroyed in battle.'
  },
  {
    id: 'moons',
    name: 'Weapons on moons',
    color: '#ffd65c',
    art: moonGuns,
    rules: 'Each moon gives 6 free mounts for railguns, missile racks and point defense. Moons can’t be destroyed; the weapons on them can. They sit outside the shield, so they’re hit early.'
  },
  {
    id: 'shield',
    name: 'Shield',
    color: '#7fd4ff',
    rules: 'Up to 5 levels, 60 each. Regains a tenth of its strength every round. Railguns do a quarter against it; missiles double.'
  },
  {
    id: 'armor',
    name: 'Armor',
    color: '#c3b3da',
    rules: 'Up to 20 plates, 50 each. Repair bots mend 5 a round each. Railguns do double.'
  },
  {
    id: 'weapons',
    name: 'The planet’s weapons',
    color: '#5cffc8',
    rules: '12 mounts plus 4 a platform. Up to 60 drones, 20 repair bots and one BFG (a 300-damage shot every 6 hours). Drones do double against weapons.'
  },
  {
    id: 'hull',
    name: 'Hull',
    color: '#e5cfff',
    rules: '60 for each building in the line. With every layer gone the planet is worn down, and the attacker can file a claim on it: it’s theirs after a day.'
  }
]
/** How a siege runs (Combat.ROUND, Battle.CLAIM_WAIT), and an asteroid's smaller defenses (Armory.sol). */
export const SIEGE_NOTES = [
  'Rounds every 30 minutes. Both sides fire with what they have at the start of a round.',
  'Allies at the star fire with the planet, up to four of them.',
  'An asteroid with an Armory defends with 6 mounts, a one-level shield and its defense drones.'
]

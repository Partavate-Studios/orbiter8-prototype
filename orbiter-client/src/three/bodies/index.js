// What the 3D layer draws for each kind of sprite (three/stage.js). A factory makes one body:
//
//   create(object, { objects, stage }) → {
//     group,                      a THREE.Group, built in the sprite's SVG art units, seen from +z
//                                 (stage.js, "Coordinates"). The stage places, turns and scales it.
//     update?(frame),             every frame it's shown, after the stage has placed it: animate, or
//                                 move it elsewhere. frame: stage.js draw()'s, plus `sprite`, `scale`
//                                 (world units per art unit), `pixels` (per world unit) and `stage`.
//     refresh?(object, context),  the system was loaded again and this is the body's new object
//                                 (sdk/system.js): show what changed (a station's new yard…).
//     dispose?()                  free what only this body holds (shared models and sheets stay).
//   }
//
// What bodies offer each other (through stage.bodyOf(key), which is null until that body exists):
//
//   a station:  setClamp(pad, state)   The docking clamp at one of its pads (pad: degrees, as
//               sdk/game/docking.js PADS; seen here, a pad at p degrees is in the direction
//               (cos p, -sin p) of the station's own group). state: null to retract it, or
//               { reach, grip, deep, open, lit }, all but the last two in the station's art units:
//               reach, how far from the station's middle the clamp's head is (where it touches the
//               ship); grip, half the height of what it holds; deep, how far past the head its
//               fingers go; open, 0 (shut on the ship) to 1 (wide); lit, 0 to 1, its lock lights.
//               The ship docked there calls it every frame; a clamp nobody has set for half a second
//               retracts by itself.
//   an asteroid: deck                  How high above the rock's middle (in the asteroid's art units)
//               a station on it stands: the station there lifts itself by this much, and takes the
//               asteroid's own turn instead of spinning. Null until the rock is grown.
//
// A factory returns at once: a body whose model is still loading returns its empty group and fills it
// when the model arrives.
import { createStar } from './star.js'
import { createBlackHole } from './black-hole.js'
import { createPlanet } from './planet.js'
import { createMoon } from './moon.js'
import { createStation } from './station.js'
import { createShip } from './ship.js'
import { createAsteroid } from './asteroid.js'

export const factories = {
  star: (object) => (object.blackHole ? createBlackHole() : createStar(object)),
  planet: createPlanet,
  moon: createMoon,
  station: createStation,
  shell: createStation,
  ship: createShip,
  asteroid: createAsteroid
}

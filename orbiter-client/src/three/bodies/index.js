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
// A factory returns at once: a body whose model is still loading returns its empty group and fills it
// when the model arrives.
import { createPlanet } from './planet.js'
import { createMoon } from './moon.js'
import { createStation } from './station.js'
import { createShip } from './ship.js'
import { createAsteroid } from './asteroid.js'

export const factories = {
  planet: createPlanet,
  moon: createMoon,
  station: createStation,
  shell: createStation,
  ship: createShip,
  asteroid: createAsteroid
}

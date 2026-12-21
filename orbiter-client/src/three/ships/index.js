// The fleet's other ships in 3D, by their design in sdk/src/ship-designs.js (the Orbiter 8's own model
// is three/bodies/ship.js). Each `create()` gives { group, nozzles, glow }: the hull one unit long in
// the Orbiter 8 model's axes, where its engines' light leaves it, and that light's material.
//
// The design keys are old network names, never shown (Koda, 2026-12-21: those sponsorships didn't
// happen). Each is now one corporation's ship: polygon is X's, boba is Y's, moonbeam is Z's. Their names
// are still to be chosen; libs/corp-database.js has drafts (Meridian, Heirloom, Longshot).
import { BOBA_OUTLINE, createBobaHull } from './boba.js'
import { MOONBEAM_OUTLINE, createMoonbeamHull } from './moonbeam.js'
import { POLYGON_OUTLINE, createPolygonHull } from './polygon.js'

export const FLEET_HULLS = {
  polygon: { ...POLYGON_OUTLINE, create: createPolygonHull },
  boba: { ...BOBA_OUTLINE, create: createBobaHull },
  moonbeam: { ...MOONBEAM_OUTLINE, create: createMoonbeamHull }
}

// node reshape.mjs <in.obj> <out.obj>
// The ship's 3D model, reshaped to the proportions of the game's SVG ship (sprites/ship.svg.vue) as
// seen from above. The hull and the pods are bodies of revolution, so each is moved ring by ring:
// a station along the ship maps to a new station, and the radius there is scaled so the surface lands
// on the SVG's outline. Details (grooves, pod fins, collars, the nozzles' insides) ride along. Zones
// with detail keep their length; plain cylinder takes up the stretch. The struts are sheared to the
// SVG's sweep and re-seated on the hull and the pods.
//
// All lengths below are shares of the ship's length; stations run from the nose (0) to the tail (1).
import fs from 'node:fs'

const [input, output] = process.argv.slice(2)
const V = [], F = []
for (const line of fs.readFileSync(input, 'utf8').split('\n')) {
  if (line.startsWith('v ')) V.push(line.slice(2).trim().split(/\s+/).map(Number))
  else if (line.startsWith('f ')) F.push(line.slice(2).trim().split(/\s+/).map((s) => parseInt(s) - 1))
}
const top = Math.max(...V.map((v) => v[1])), L = top - Math.min(...V.map((v) => v[1]))
// model axes: +Y nose, ±Z pods, X dorsal → normalized { x, z, t }
const P = V.map((v) => ({ x: v[0] / L, z: v[2] / L, t: (top - v[1]) / L }))

// ---- the SVG ship's outline (path units; its length is 3547, its axis x = 2303) ----
const SVG = 3547
const bezier = (p0, p1, p2, p3, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const s = i / n, r = 1 - s; return [0, 1].map((k) => r * r * r * p0[k] + 3 * r * r * s * p1[k] + 3 * r * s * s * p2[k] + s * s * s * p3[k]) })
/** A dome's outline as a polar function about its base center: angle from the axis → radius, as a share of the dome's own radius. */
function domeShape(points, axisX, baseY, radius) {
  const table = points.map(([x, y]) => { const u = (baseY - y) / radius, v = (x - axisX) / radius; return [Math.atan2(v, u), Math.hypot(u, v)] }).sort((a, b) => a[0] - b[0])
  return (angle) => lerpTable(table, angle)
}
function lerpTable(table, x) {
  if (x <= table[0][0]) return table[0][1]
  for (let i = 1; i < table.length; i++) if (x <= table[i][0]) { const [x0, y0] = table[i - 1], [x1, y1] = table[i]; return x1 === x0 ? y1 : y0 + ((y1 - y0) * (x - x0)) / (x1 - x0) }
  return table[table.length - 1][1]
}
const hullDome = domeShape([...bezier([2303, 0], [2536, 0], [2746, 102], [2901, 259]), ...bezier([2901, 259], [3052, 411], [3150, 614], [3150, 847])], 2303, 847, 847)
const podDome = domeShape([...bezier([4132, 1655], [4262, 1655], [4379, 1713], [4466, 1801]), ...bezier([4466, 1801], [4551, 1886], [4606, 1999], [4606, 2129])], 4132.5, 2129, 473.5)

const HULL = {
  radius: 847 / SVG, // 0.2388
  // below the dome: [station, half-width]; the nozzle's line runs on past its corner
  outline: [[847, 847], [2836, 847], [2972, 445], [3421, 518], [3547, 518 + (126 * 73) / 449]].map(([y, w]) => [y / SVG, w / SVG])
}
const POD = {
  axis: 1829.5 / SVG, // from the ship's axis: 0.516
  radius: 473.5 / SVG, // 0.1335
  top: 1655 / SVG,
  outline: [[2129, 473.5], [2831, 473.5], [2899, 272], [3200, 321], [3300, 321 + (100 * 49) / 301]].map(([y, w]) => [y / SVG, w / SVG])
}

// ---- the model as it is (measured from its rings) ----
const M = {
  hull: { radius: 0.2372, domeEnd: 0.146, shoulder: [0.812, 0.852], nozzle: [[0.852, 0.1329], [0.98, 0.1575]] },
  pod: { axis: 0.5188, radius: 0.1058, top: Infinity, domeEnd: 0.596, shoulder: [0.742, 0.77], nozzle: [[0.77, 0.066], [0.842, 0.0748]] },
  // the strut's centerline (station by distance from the ship's axis), and where it meets hull and pod
  strut: { at: (a) => 0.6355 + 0.1346 * (a - 0.274), zone: [0.57, 0.695] }
}

// ---- where stations go: [model, target] knots, linear between ----
// Hull: dome | seam groove (kept) | cylinder | strut seat (kept, moved forward) | cylinder | groove (kept) | shoulder → chamfer | nozzle
const HULL_STATIONS = [[0.146, HULL.radius], [0.162, HULL.radius + 0.016], [0.565, 0.529], [0.7, 0.664], [0.794, 2836 / SVG - 0.018], [0.812, 2836 / SVG], [0.852, 2972 / SVG], [1, 0.985]]
const HULL_SEAT = -0.036 // how far the strut's seat on the hull moves
// Pod: dome | strut socket (kept; it starts right under the dome, as in the SVG) | cylinder | groove (kept) | shoulder → chamfer | nozzle
const POD_DOME_END = 0.588 // the SVG's is 0.600, but its strut meets the pod above that; the socket needs the room
const POD_STATIONS = [[0.596, POD_DOME_END], [0.608, 0.59], [0.698, 0.68], [0.722, 2831 / SVG - 0.02], [0.742, 2831 / SVG], [0.77, 2899 / SVG], [0.85, 0.915]]
const POD_SEAT = -0.018
// The strut: centered 0.5945 on the hull, swept back to 0.6362 at the pod's side (16°; the SVG's is 15°)
const STRUT = { hull: M.strut.at(M.hull.radius) + HULL_SEAT, pod: M.strut.at(M.pod.axis - M.pod.radius) + POD_SEAT }

// ---- parts: the hull (with its struts) and the two pods are separate meshes ----
const parent = P.map((_, i) => i)
const find = (a) => { while (parent[a] !== a) a = parent[a] = parent[parent[a]]; return a }
for (const f of F) for (let i = 1; i < f.length; i++) parent[find(f[i])] = find(f[0])
const extent = new Map()
P.forEach((p, i) => { const c = find(i); const e = extent.get(c) ?? { min: 9, max: -9 }; e.min = Math.min(e.min, p.z); e.max = Math.max(e.max, p.z); extent.set(c, e) })
const isHull = (i) => { const e = extent.get(find(i)); return e.min < 0 && e.max > 0 }
M.pod.top = Math.min(...P.filter((_, i) => !isHull(i)).map((p) => p.t))

/** A part's own outline through a stretch of stations, from its rings: [station, median radius]. */
function ringProfile(points, from, to) {
  const rings = new Map()
  for (const p of points) if (p.t >= from - 1e-4 && p.t <= to + 1e-4) { const key = Math.round(p.t * 20000); if (!rings.has(key)) rings.set(key, { t: 0, r: [] }); const ring = rings.get(key); ring.t += p.t; ring.r.push(p.r) }
  return [...rings.values()].filter((ring) => ring.r.length >= 24).map((ring) => [ring.t / ring.r.length, ring.r.sort((a, b) => a - b)[ring.r.length >> 1]]).sort((a, b) => a[0] - b[0])
}

function revolve(points, model, stations, target, dome, domeTo) {
  // the model's dome as a polar function, like the target's
  const domeHeight = model.domeEnd - model.top
  const polar = (p) => { const u = (model.domeEnd - p.t) / domeHeight, v = p.r / model.radius; return [Math.atan2(v, u), Math.hypot(u, v)] }
  const own = [[0, 1], ...ringProfile(points, model.top, model.domeEnd - 0.001).map(([t, r]) => polar({ t, r })).filter(([angle]) => angle > 0.15), [Math.PI / 2, 1]].sort((a, b) => a[0] - b[0])
  const shoulder = ringProfile(points, ...model.shoulder)
  const ownRadius = (t) => (t <= model.shoulder[0] ? model.radius : t <= model.shoulder[1] ? lerpTable(shoulder, t) : lerpTable([...model.nozzle, [9, model.nozzle[1][1]]], t))
  const station = (t) => lerpTable(stations, t)
  for (const p of points) {
    if (p.t < model.domeEnd) {
      const [angle, m] = polar(p)
      const reach = (m / lerpTable(own, Math.min(angle, Math.PI / 2))) * dome(Math.min(angle, Math.PI / 2))
      p.T = domeTo.end - domeTo.height * reach * Math.cos(angle)
      p.R = target.radius * reach * Math.sin(angle)
    } else {
      p.T = station(p.t)
      // (past the model's own nozzle line, its lip: keep the last ratio)
      const at = Math.min(p.t, model.nozzle[1][0])
      p.R = (p.r * lerpTable(target.outline, station(at))) / ownRadius(at)
    }
  }
}
const smooth = (x) => { const s = Math.min(1, Math.max(0, x)); return s * s * (3 - 2 * s) }

// ---- the hull ----
const hull = P.filter((_, i) => isHull(i))
for (const p of hull) p.r = Math.hypot(p.x, p.z)
M.hull.top = 0
// (rings for the profiles: only points on the hull's own surface, not the struts)
revolve(hull, M.hull, HULL_STATIONS, HULL, hullDome, { end: HULL.radius, height: HULL.radius })
const podInner = M.pod.axis - M.pod.radius, podInnerTo = POD.axis - POD.radius
const podScale = POD.radius / M.pod.radius
for (const p of hull) {
  const scale = p.r ? p.R / p.r : 1
  let x = p.x * scale, z = p.z * scale, t = p.T
  // the struts: everything that stands off the hull between these stations
  const off = p.t > M.strut.zone[0] && p.t < M.strut.zone[1] ? smooth((p.r - M.hull.radius) / 0.012) : 0
  if (off > 0) {
    const a = Math.abs(p.z)
    // out from the hull to the pod's side, then on into the pod at the pod's own scale
    const to = a <= podInner ? HULL.radius + ((a - M.hull.radius) * (podInnerTo - HULL.radius)) / (podInner - M.hull.radius) : POD.axis - (M.pod.axis - a) * podScale
    const along = (to - HULL.radius) / (podInnerTo - HULL.radius)
    const st = p.t - M.strut.at(a) + STRUT.hull + (STRUT.pod - STRUT.hull) * along
    // (thicker toward the pod, whose socket grew with the pod)
    const sx = p.x * (HULL.radius / M.hull.radius + (podScale - HULL.radius / M.hull.radius) * Math.min(1, Math.max(0, along)))
    x += (sx - x) * off
    z += (Math.sign(p.z) * to - z) * off
    t += (st - t) * off
  }
  Object.assign(p, { X: x, Z: z, T: t })
}

// ---- the pods ----
for (const side of [-1, 1]) {
  const pod = P.filter((p, i) => !isHull(i) && Math.sign(p.z) === side)
  for (const p of pod) { p.zl = Math.abs(p.z) - M.pod.axis; p.r = Math.hypot(p.x, p.zl) }
  revolve(pod, M.pod, POD_STATIONS, POD, podDome, { end: POD_DOME_END, height: POD_DOME_END - POD.top })
  for (const p of pod) { const scale = p.r ? p.R / p.r : 1; p.X = p.x * scale; p.Z = side * (POD.axis + p.zl * scale) }
}

const length = Math.max(...P.map((p) => p.T))
const lines = ['# Orbiter 8, reshaped to the game\'s SVG ship (reshape.mjs). Nose +Y, pods ±Z, dorsal +X.']
for (const p of P) lines.push('v ' + [p.X * L, top - p.T * L, p.Z * L].map((n) => n.toFixed(6)).join(' '))
for (const f of F) lines.push('f ' + f.map((i) => i + 1).join(' '))
fs.writeFileSync(output, lines.join('\n') + '\n')
console.log(output, ': length', length.toFixed(3), 'of the old one; span', ((2 * Math.max(...P.map((p) => p.Z))) / length).toFixed(3), 'of its length')

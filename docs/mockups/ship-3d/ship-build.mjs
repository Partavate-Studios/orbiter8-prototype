// node ship-build.mjs <reshaped.obj> <out.glb> [maxError=0.0004] [creaseDegrees=40]
// The reshaped ship (reshape.mjs) as a game-ready GLB: slimmed, smooth normals with hard edges kept,
// and texture coordinates that wrap the skin sheet (gen-texture.mjs) around it. The hull and the pods
// are bodies of revolution, so their skin is simply unrolled: across = around the axis (the middle of
// the sheet is the top of the ship), down = along the surface from nose to tail.
import fs from 'node:fs'
import { MeshoptSimplifier } from 'meshoptimizer'

const [input, output, maxError = '0.0004', creaseDegrees = '40'] = process.argv.slice(2)
const positions = []
let indices = []
for (const line of fs.readFileSync(input, 'utf8').split('\n')) {
  if (line.startsWith('v ')) positions.push(...line.slice(2).trim().split(/\s+/).map(Number))
  else if (line.startsWith('f ')) { const f = line.slice(2).trim().split(/\s+/).map((s) => parseInt(s) - 1); for (let i = 2; i < f.length; i++) indices.push(f[0], f[i - 1], f[i]) }
}
const pos = new Float32Array(positions)
const count = pos.length / 3

// parts, from the full mesh: the hull (with its struts) straddles the axis; a pod sits to one side
const parent = Array.from({ length: count }, (_, i) => i)
const find = (a) => { while (parent[a] !== a) a = parent[a] = parent[parent[a]]; return a }
for (let i = 0; i < indices.length; i += 3) { parent[find(indices[i + 1])] = find(indices[i]); parent[find(indices[i + 2])] = find(indices[i]) }
const reach = new Map()
for (let i = 0; i < count; i++) { const c = find(i), e = reach.get(c) ?? { min: 9, max: -9 }; e.min = Math.min(e.min, pos[i * 3 + 2]); e.max = Math.max(e.max, pos[i * 3 + 2]); reach.set(c, e) }
const sideOf = (i) => { const e = reach.get(find(i)); return e.min < 0 && e.max > 0 ? 0 : Math.sign(e.max) }

await MeshoptSimplifier.ready
const before = indices.length / 3
if (Number(maxError) > 0) indices = [...MeshoptSimplifier.simplify(new Uint32Array(indices), pos, 3, 0, Number(maxError), [])[0]]

// ---- the ship's shape, in shares of the SVG ship's length (as reshape.mjs made it) ----
let top = -Infinity, bottom = Infinity
for (let i = 0; i < count; i++) { top = Math.max(top, pos[i * 3 + 1]); bottom = Math.min(bottom, pos[i * 3 + 1]) }
const UNIT = (top - bottom) / 0.985
const lerp = (table, x) => { if (x <= table[0][0]) return table[0][1]; for (let i = 1; i < table.length; i++) if (x <= table[i][0]) { const [x0, y0] = table[i - 1], [x1, y1] = table[i]; return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0) } return table[table.length - 1][1] }
const HULL = { radius: 0.2388, domeEnd: 0.2388, domeHeight: 0.2388, top: 0, table: [[0.2388, 0.2388], [0.7996, 0.2388], [0.8379, 0.1255], [0.985, 0.1494]] }
const POD = { axis: 0.5158, radius: 0.1335, domeEnd: 0.588, domeHeight: 0.588 - 0.4666, top: 0.4666, table: [[0.588, 0.1335], [0.7981, 0.1335], [0.8173, 0.0767], [0.915, 0.0926]] }
for (const part of [HULL, POD]) {
  part.outline = (t) => (t < part.domeEnd ? part.radius * Math.sqrt(Math.max(0, 1 - ((part.domeEnd - t) / part.domeHeight) ** 2)) : lerp(part.table, t))
  // distance along the surface from the nose: [station, distance] past the dome
  const domeArc = (Math.PI / 2) * Math.sqrt((part.radius ** 2 + part.domeHeight ** 2) / 2)
  part.arcs = [[part.domeEnd, domeArc]]
  for (let i = 1; i < part.table.length; i++) part.arcs.push([part.table[i][0], part.arcs[i - 1][1] + Math.hypot(part.table[i][0] - part.table[i - 1][0], part.table[i][1] - part.table[i - 1][1])])
  part.length = part.arcs[part.arcs.length - 1][1]
  part.along = (t, r) => (t < part.domeEnd ? (Math.atan2(r / part.radius, (part.domeEnd - t) / part.domeHeight) / (Math.PI / 2)) * domeArc : lerp(part.arcs, t)) / part.length
}
const STRUT = { from: HULL.radius, to: POD.axis - POD.radius, center: (a) => 0.5945 + ((a - 0.2388) * (0.6362 - 0.5945)) / (0.3823 - 0.2388), width: 0.086 }
// the sheet (gen-texture.mjs), in pixels of 2048
const SHEET = { hull: [0, 1280], pod: [1280, 1920], strut: { x: 26, w: 460, y: 1984, h: 100 }, engine: { x: 576, y: 1984, r: 58 } }

const at = (i) => ({ x: pos[i * 3] / UNIT, t: (top - pos[i * 3 + 1]) / UNIT, z: pos[i * 3 + 2] / UNIT })
/** Which piece of the sheet a triangle wears, from its middle. */
function wears(side, p) {
  if (side === 0) {
    const r = Math.hypot(p.x, p.z)
    if (p.t > 0.5 && p.t < 0.7 && r > HULL.radius + 0.006 && Math.abs(p.x) < 0.06) return 'strut'
    if (p.t > 0.845 && r < HULL.outline(p.t) - 0.018) return 'engine'
    return 'skin'
  }
  const r = Math.hypot(p.x, Math.abs(p.z) - POD.axis)
  if (p.t > 0.825 && r < POD.outline(p.t) - 0.012) return 'engine'
  if (p.t > 0.583 && p.t < 0.69 && r < POD.radius - 0.008) return 'engine' // the strut's socket
  return 'skin'
}
function uv(side, kind, p, middle) {
  const part = side === 0 ? HULL : POD
  const zl = side === 0 ? p.z : p.z - side * POD.axis
  const r = Math.hypot(p.x, zl)
  if (kind === 'strut') {
    const a = Math.abs(p.z)
    return [(SHEET.strut.x + SHEET.strut.w * Math.min(1.05, Math.max(-0.05, (a - STRUT.from) / (STRUT.to - STRUT.from)))) / 2048, (SHEET.strut.y + SHEET.strut.h * Math.min(0.6, Math.max(-0.6, (p.t - STRUT.center(a)) / STRUT.width))) / 2048]
  }
  if (kind === 'engine') { const k = SHEET.engine.r / (part.radius * 0.66) / 2048; return [SHEET.engine.x / 2048 + Math.max(-0.028, Math.min(0.028, p.x * k)), SHEET.engine.y / 2048 + Math.max(-0.028, Math.min(0.028, zl * k))] }
  // around: the middle of the sheet is the top of the ship (+x); kept on the same turn as the triangle's middle
  let around = r < 1e-5 ? middle : 0.5 - Math.atan2(zl, p.x) / (2 * Math.PI)
  if (middle != null) { if (around - middle > 0.5) around -= 1; if (middle - around > 0.5) around += 1 }
  const [y0, y1] = side === 0 ? SHEET.hull : SHEET.pod
  return [around, (y0 + (y1 - y0) * Math.min(1, part.along(p.t, r))) / 2048]
}

// ---- normals: shared across edges gentler than the crease angle ----
const faceCount = indices.length / 3
const faceNormal = new Float64Array(faceCount * 3)
const facesAt = new Map()
for (let f = 0; f < faceCount; f++) {
  const [a, b, c] = [0, 1, 2].map((k) => indices[f * 3 + k] * 3)
  const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2]
  const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2]
  faceNormal.set([uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], f * 3)
  for (let k = 0; k < 3; k++) { const v = indices[f * 3 + k]; if (!facesAt.has(v)) facesAt.set(v, []); facesAt.get(v).push(f) }
}
const unit = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l] }
const cosCrease = Math.cos((Number(creaseDegrees) * Math.PI) / 180)
const outPos = [], outNormal = [], outUv = [], outIndex = [], seen = new Map()
const worn = { skin: 0, strut: 0, engine: 0 }
for (let f = 0; f < faceCount; f++) {
  const mine = unit(faceNormal[f * 3], faceNormal[f * 3 + 1], faceNormal[f * 3 + 2])
  const corners = [0, 1, 2].map((k) => at(indices[f * 3 + k]))
  const side = sideOf(indices[f * 3])
  const middle = { x: (corners[0].x + corners[1].x + corners[2].x) / 3, t: (corners[0].t + corners[1].t + corners[2].t) / 3, z: (corners[0].z + corners[1].z + corners[2].z) / 3 }
  const kind = wears(side, middle)
  worn[kind]++
  const middleAround = kind === 'skin' ? uv(side, kind, middle, null)[0] : null
  for (let k = 0; k < 3; k++) {
    const v = indices[f * 3 + k]
    let nx = 0, ny = 0, nz = 0
    for (const other of facesAt.get(v)) {
      const o = [faceNormal[other * 3], faceNormal[other * 3 + 1], faceNormal[other * 3 + 2]]
      const u = unit(...o)
      if (u[0] * mine[0] + u[1] * mine[1] + u[2] * mine[2] >= cosCrease) { nx += o[0]; ny += o[1]; nz += o[2] }
    }
    const normal = unit(nx, ny, nz)
    const st = uv(side, kind, corners[k], middleAround)
    const key = v + '|' + normal.map((x) => Math.round(x * 500)).join(',') + '|' + st.map((x) => Math.round(x * 4096)).join(',')
    if (!seen.has(key)) { seen.set(key, outPos.length / 3); outPos.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); outNormal.push(...normal); outUv.push(...st) }
    outIndex.push(seen.get(key))
  }
}
const vertexCount = outPos.length / 3

// ---- GLB: one mesh; positions, normals and texture coordinates as floats ----
const wide = vertexCount > 65535
const pad4 = (buffer, fill = 0) => Buffer.concat([buffer, Buffer.alloc((4 - (buffer.length % 4)) % 4, fill)])
const parts = [Buffer.from(new Float32Array(outPos).buffer), Buffer.from(new Float32Array(outNormal).buffer), Buffer.from(new Float32Array(outUv).buffer), Buffer.from((wide ? new Uint32Array(outIndex) : new Uint16Array(outIndex)).buffer)]
let offset = 0
const bufferViews = parts.map((part, i) => { const view = { buffer: 0, byteOffset: offset, byteLength: part.length, target: i === 3 ? 34963 : 34962 }; offset += part.length; return view })
const bin = pad4(Buffer.concat(parts))
const axis = (k) => outPos.filter((_, i) => i % 3 === k)
const gltf = {
  asset: { version: '2.0', generator: 'orbiter8 ship-build' },
  scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: 'Orbiter 8' }],
  meshes: [{ name: 'Orbiter 8', primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3 }] }],
  buffers: [{ byteLength: bin.length }], bufferViews,
  accessors: [
    { bufferView: 0, componentType: 5126, count: vertexCount, type: 'VEC3', min: [0, 1, 2].map((k) => Math.min(...axis(k))), max: [0, 1, 2].map((k) => Math.max(...axis(k))) },
    { bufferView: 1, componentType: 5126, count: vertexCount, type: 'VEC3' },
    { bufferView: 2, componentType: 5126, count: vertexCount, type: 'VEC2' },
    { bufferView: 3, componentType: wide ? 5125 : 5123, count: outIndex.length, type: 'SCALAR' }
  ]
}
const json = pad4(Buffer.from(JSON.stringify(gltf)), 0x20)
const header = Buffer.alloc(12)
header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + json.length + 8 + bin.length, 8)
const chunk = (type, data) => { const h = Buffer.alloc(8); h.writeUInt32LE(data.length, 0); h.writeUInt32LE(type, 4); return Buffer.concat([h, data]) }
fs.writeFileSync(output, Buffer.concat([header, chunk(0x4e4f534a, json), chunk(0x004e4942, bin)]))
console.log(output, ':', before, '→', faceCount, 'triangles,', vertexCount, 'vertices,', (fs.statSync(output).size / 1024).toFixed(0), 'KB; wearing', JSON.stringify(worn))

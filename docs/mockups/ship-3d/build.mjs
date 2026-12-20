// node build.mjs <in.obj> <out.glb> [maxError=0.002] [creaseDegrees=40]
// The ship's model, slimmed and smoothed: fewer triangles where the surface is flat or gently curved
// (within maxError of the original, as a share of the ship's size), and normals that are shared across
// edges gentler than the crease angle, so round parts shade round and hard edges stay hard.
import fs from 'node:fs'
import { MeshoptSimplifier } from 'meshoptimizer'

const [input, output, maxError = '0.002', creaseDegrees = '40'] = process.argv.slice(2)
const positions = []
let indices = []
for (const line of fs.readFileSync(input, 'utf8').split('\n')) {
  if (line.startsWith('v ')) positions.push(...line.slice(2).trim().split(/\s+/).map(Number))
  else if (line.startsWith('f ')) {
    const f = line.slice(2).trim().split(/\s+/).map((s) => parseInt(s) - 1)
    for (let i = 2; i < f.length; i++) indices.push(f[0], f[i - 1], f[i])
  }
}
const before = indices.length / 3
await MeshoptSimplifier.ready
const pos = new Float32Array(positions)
if (Number(maxError) > 0) {
  const [simplified, error] = MeshoptSimplifier.simplify(new Uint32Array(indices), pos, 3, 0, Number(maxError), [])
  indices = [...simplified]
  console.log('simplified', before, '→', indices.length / 3, 'triangles, error', error.toFixed(5))
}

// Face normals (area-weighted), then per corner: the sum of the normals of the faces around that
// vertex that lie within the crease angle of this face.
const faceCount = indices.length / 3
const faceNormal = new Float64Array(faceCount * 3)
const facesAt = new Map()
for (let f = 0; f < faceCount; f++) {
  const [a, b, c] = [0, 1, 2].map((k) => indices[f * 3 + k] * 3)
  const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2]
  const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2]
  faceNormal.set([uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], f * 3)
  for (let k = 0; k < 3; k++) {
    const v = indices[f * 3 + k]
    if (!facesAt.has(v)) facesAt.set(v, [])
    facesAt.get(v).push(f)
  }
}
const unit = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l] }
const cosCrease = Math.cos((Number(creaseDegrees) * Math.PI) / 180)
const outPos = [], outNormal = [], outIndex = [], seen = new Map()
for (let f = 0; f < faceCount; f++) {
  const mine = unit(faceNormal[f * 3], faceNormal[f * 3 + 1], faceNormal[f * 3 + 2])
  for (let k = 0; k < 3; k++) {
    const v = indices[f * 3 + k]
    let nx = 0, ny = 0, nz = 0
    for (const other of facesAt.get(v)) {
      const o = [faceNormal[other * 3], faceNormal[other * 3 + 1], faceNormal[other * 3 + 2]]
      const u = unit(...o)
      if (u[0] * mine[0] + u[1] * mine[1] + u[2] * mine[2] >= cosCrease) { nx += o[0]; ny += o[1]; nz += o[2] }
    }
    const n = unit(nx, ny, nz)
    const key = v + '|' + n.map((x) => Math.round(x * 500)).join(',')
    if (!seen.has(key)) {
      seen.set(key, outPos.length / 3)
      outPos.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2])
      outNormal.push(...n)
    }
    outIndex.push(seen.get(key))
  }
}
const vertexCount = outPos.length / 3

// GLB: one mesh, one primitive; positions and normals as floats, 16-bit indices when they fit.
const wide = vertexCount > 65535
const indexBytes = Buffer.from((wide ? new Uint32Array(outIndex) : new Uint16Array(outIndex)).buffer)
const pad4 = (buffer, fill = 0) => Buffer.concat([buffer, Buffer.alloc((4 - (buffer.length % 4)) % 4, fill)])
const posBytes = Buffer.from(new Float32Array(outPos).buffer)
const normalBytes = Buffer.from(new Float32Array(outNormal).buffer)
const indexPadded = pad4(indexBytes)
const bin = Buffer.concat([posBytes, normalBytes, indexPadded])
const min = [0, 1, 2].map((k) => Math.min(...outPos.filter((_, i) => i % 3 === k)))
const max = [0, 1, 2].map((k) => Math.max(...outPos.filter((_, i) => i % 3 === k)))
const gltf = {
  asset: { version: '2.0', generator: 'orbiter8 ship build' },
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [{ mesh: 0, name: 'Orbiter 8' }],
  meshes: [{ name: 'Orbiter 8', primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2 }] }],
  buffers: [{ byteLength: bin.length }],
  bufferViews: [
    { buffer: 0, byteOffset: 0, byteLength: posBytes.length, target: 34962 },
    { buffer: 0, byteOffset: posBytes.length, byteLength: normalBytes.length, target: 34962 },
    { buffer: 0, byteOffset: posBytes.length + normalBytes.length, byteLength: indexBytes.length, target: 34963 }
  ],
  accessors: [
    { bufferView: 0, componentType: 5126, count: vertexCount, type: 'VEC3', min, max },
    { bufferView: 1, componentType: 5126, count: vertexCount, type: 'VEC3' },
    { bufferView: 2, componentType: wide ? 5125 : 5123, count: outIndex.length, type: 'SCALAR' }
  ]
}
const json = pad4(Buffer.from(JSON.stringify(gltf)), 0x20)
const header = Buffer.alloc(12)
header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + json.length + 8 + bin.length, 8)
const chunk = (type, data) => { const h = Buffer.alloc(8); h.writeUInt32LE(data.length, 0); h.writeUInt32LE(type, 4); return Buffer.concat([h, data]) }
fs.writeFileSync(output, Buffer.concat([header, chunk(0x4e4f534a, json), chunk(0x004e4942, bin)]))
console.log(output, ':', faceCount, 'triangles,', vertexCount, 'vertices,', (fs.statSync(output).size / 1024).toFixed(0), 'KB')

// Saved worlds on disk (dev/worlds/README.md): each is a folder dev/worlds/<name>/ holding the local
// chain's whole state as anvil dumped it (state.json.gz), the deployment's addresses, the contracts'
// identity, and the list of its simulated pilots. The folders are kept out of git.
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs'
import { gunzipSync, createGunzip, createGzip } from 'node:zlib'
import { createWriteStream } from 'node:fs'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execSync } from 'node:child_process'

export const WORLDS = new URL('./', import.meta.url).pathname
const NAME = /^[a-z0-9][a-z0-9_-]{0,40}$/i

export function worldDir(name) {
  if (!NAME.test(name ?? '')) throw new Error(`A world's name is letters, digits, - and _ (got "${name}").`)
  return join(WORLDS, name)
}

export function listWorlds() {
  return readdirSync(WORLDS)
    .filter((n) => NAME.test(n) && existsSync(join(WORLDS, n, 'world.json')))
    .map((n) => readWorld(n))
}

/** A world's metadata (world.json), its deployment and its pilots; throws if there's no such world. */
export function readWorld(name) {
  const dir = worldDir(name)
  if (!existsSync(join(dir, 'world.json'))) {
    const known = readdirSync(WORLDS).filter((n) => existsSync(join(WORLDS, n, 'world.json')))
    throw new Error(`No saved world "${name}" in dev/worlds/ (${known.length ? 'saved: ' + known.join(', ') : 'none saved yet'}).`)
  }
  const read = (f) => (existsSync(join(dir, f)) ? JSON.parse(readFileSync(join(dir, f), 'utf8')) : null)
  return { ...read('world.json'), name, dir, deployment: read('deployment.json'), pilots: read('pilots.json') ?? [] }
}

/** The world's state as a plain JSON file anvil can --load-state (it doesn't read gzip): written to a temp file. */
export function stateFileFor(name, suffix = '') {
  const gz = readFileSync(join(worldDir(name), 'state.json.gz'))
  const file = join(tmpdir(), `orbiter8-world-${name}${suffix}.json`)
  writeFileSync(file, gunzipSync(gz))
  return file
}

function gitCommit() {
  try {
    return execSync('git rev-parse --short HEAD', { cwd: WORLDS, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return null
  }
}

/**
 * Saves the chain at `rpc` as world `name`: anvil's state (anvil_dumpState, gzip as it comes), with the
 * deployment, the contracts' identity, the pilots and `extra` metadata. Refuses to replace a saved
 * world unless `force`; a replaced world's files are kept beside it as <name>.previous until the next save.
 */
export async function saveWorld({ name, rpc, url, deployment, identity, pilots = [], extra = {}, force = false }) {
  const dir = worldDir(name)
  if (existsSync(join(dir, 'world.json')) && !force) {
    throw new Error(`World "${name}" is already saved. Save under another name, or add --force to replace it.`)
  }
  const block = await rpc('eth_getBlockByNumber', ['latest', false])
  const tmp = `${dir}.saving`
  rmSync(tmp, { recursive: true, force: true })
  mkdirSync(tmp, { recursive: true })
  await dumpState(url, join(tmp, 'state.json.gz'), { gzip: true })
  writeFileSync(join(tmp, 'deployment.json'), JSON.stringify({ chainId: deployment.chainId, contracts: deployment.contracts }, null, 2) + '\n')
  writeFileSync(join(tmp, 'pilots.json'), JSON.stringify(pilots, null, 2) + '\n')
  const world = {
    name,
    saved: new Date().toISOString(),
    block: Number(block.number),
    chainTime: Number(block.timestamp),
    commit: gitCommit(),
    identity,
    simulatedPilots: pilots.length,
    ...extra
  }
  writeFileSync(join(tmp, 'world.json'), JSON.stringify(world, null, 2) + '\n')
  if (existsSync(dir)) {
    rmSync(`${dir}.previous`, { recursive: true, force: true })
    renameSync(dir, `${dir}.previous`)
  }
  renameSync(tmp, dir)
  return { ...world, bytes: statSync(join(dir, 'state.json.gz')).size, dir }
}

/**
 * Streams the chain's state (anvil_dumpState) to `file`, without the transactions' call traces: anvil
 * keeps a trace of every transaction, the called contracts' whole bytecode in every frame (about 250 KB a
 * move), which is 98% of a dump and nothing the game reads (its receipts and logs stay). Streamed, as a
 * long session's dump outgrows what one string can hold. `gzip`: written compressed (a saved world) or
 * plain (for anvil's --load-state).
 */
export async function dumpState(url, file, { gzip = false } = {}) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'anvil_dumpState', params: [] })
  })
  if (!res.ok) throw new Error(`anvil_dumpState: ${res.status}`)
  await pipeline(res.body, hexResult(), createGunzip(), withoutTraces(), ...(gzip ? [createGzip({ level: 6 })] : []), createWriteStream(file))
}

/** The JSON-RPC response's "result":"0x…" hex, as bytes. */
function hexResult() {
  let started = false
  let done = false
  let head = ''
  let odd = ''
  return new Transform({
    transform(chunk, _enc, cb) {
      if (done) return cb()
      let text = chunk.toString('latin1')
      if (!started) {
        head += text
        const at = head.indexOf('"result":"0x')
        if (at < 0) {
          if (head.includes('"error"')) return cb(new Error(`anvil_dumpState: ${head.slice(0, 200)}`))
          return cb()
        }
        started = true
        text = head.slice(at + 12)
        head = ''
      }
      const end = text.indexOf('"')
      if (end >= 0) {
        text = text.slice(0, end)
        done = true
      }
      text = odd + text
      odd = text.length % 2 ? text.slice(-1) : ''
      cb(null, Buffer.from(odd ? text.slice(0, -1) : text, 'hex'))
    }
  })
}

/** Drops every "traces":[…] value from a JSON stream (keeping it valid JSON: "traces":[]). */
export function withoutTraces() {
  const KEY = Buffer.from('"traces":')
  let inString = false
  let escaped = false
  let matched = 0 // how much of KEY the bytes just passed (outside strings, or the key's own string) match
  let skipping = 0 // bracket depth inside a skipped value; 0: not skipping
  let skipString = false
  let skipEscaped = false
  let awaitingValue = false
  return new Transform({
    transform(chunk, _enc, cb) {
      const out = Buffer.allocUnsafe(chunk.length * 2 + 2)
      let n = 0
      for (let i = 0; i < chunk.length; i++) {
        const b = chunk[i]
        if (awaitingValue) {
          if (b === 0x20 || b === 0x0a || b === 0x0d || b === 0x09) continue
          awaitingValue = false
          if (b === 0x5b || b === 0x7b) {
            skipping = 1
            out[n++] = 0x5b
            out[n++] = 0x5d
            continue
          }
          // not an array or object (null): keep it
        }
        if (skipping) {
          if (skipString) {
            if (skipEscaped) skipEscaped = false
            else if (b === 0x5c) skipEscaped = true
            else if (b === 0x22) skipString = false
          } else if (b === 0x22) skipString = true
          else if (b === 0x5b || b === 0x7b) skipping++
          else if (b === 0x5d || b === 0x7d) skipping--
          continue
        }
        out[n++] = b
        if (inString) {
          if (escaped) escaped = false
          else if (b === 0x5c) escaped = true
          else if (b === 0x22) inString = false
        } else if (b === 0x22) inString = true
        // the key, quotes and colon included, matched byte by byte across chunks
        matched = b === KEY[matched] ? matched + 1 : b === KEY[0] ? 1 : 0
        if (matched === KEY.length) {
          matched = 0
          awaitingValue = true
        }
      }
      cb(null, out.subarray(0, n))
    }
  })
}

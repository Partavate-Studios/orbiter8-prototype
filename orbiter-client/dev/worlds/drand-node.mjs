// drand rounds for the simulated pilots, in Node: sdk/src/drand.js's relays, with a cache on disk (a
// world's scans name old rounds, and many pilots ask for them), and a fallback for a machine whose DNS
// won't resolve the relays: their address from Cloudflare's DNS over HTTPS, the TLS name kept.
import https from 'node:https'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { timeOf } from '../../../sdk/src/drand.js'

const HOSTS = ['api.drand.sh', 'api2.drand.sh', 'api3.drand.sh']
const CACHE_FILE = new URL('./.drand-cache.json', import.meta.url).pathname
const cache = new Map(existsSync(CACHE_FILE) ? Object.entries(JSON.parse(readFileSync(CACHE_FILE, 'utf8'))) : [])
let dirty = 0
const addresses = new Map()

function get(host, path, address) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      {
        host,
        path,
        ...(/^[\d.]+$/.test(host) ? {} : { servername: host }),
        timeout: 10_000,
        headers: { accept: host === '1.1.1.1' ? 'application/dns-json' : 'application/json' },
        ...(address ? { lookup: (_h, opts, cb) => (opts?.all ? cb(null, [{ address, family: 4 }]) : cb(null, address, 4)) } : {})
      },
      (res) => {
        let body = ''
        res.on('data', (d) => (body += d))
        res.on('end', () => resolve({ status: res.statusCode, body }))
      }
    )
    req.on('timeout', () => req.destroy(new Error(`${host}: timed out`)))
    req.on('error', reject)
  })
}

/** A host's IPv4 address from DNS over HTTPS (1.1.1.1, reached by its address). */
async function resolveOverHttps(host) {
  if (addresses.has(host)) return addresses.get(host)
  const { body } = await get('1.1.1.1', `/dns-query?name=${host}&type=A`)
  const answer = JSON.parse(body).Answer?.find((a) => a.type === 1)?.data
  if (!answer) throw new Error(`${host}: no address`)
  addresses.set(host, answer)
  return answer
}

/** A round's signature (0x hex), or null if it isn't published yet. */
export async function fetchRound(round) {
  const key = String(round)
  if (cache.has(key)) return cache.get(key)
  if (timeOf(round) > Date.now() / 1000 - 1) return null
  let lastError
  for (const host of HOSTS) {
    for (const viaHttps of [false, true]) {
      try {
        const address = viaHttps ? await resolveOverHttps(host) : null
        const { status, body } = await get(host, `/v2/beacons/evmnet/rounds/${round}`, address)
        if (status === 404 || status === 425) return null
        if (status !== 200) throw new Error(`${host}: ${status}`)
        const signature = '0x' + JSON.parse(body).signature
        cache.set(key, signature)
        if (++dirty >= 20) flushDrandCache()
        return signature
      } catch (error) {
        lastError = error
      }
    }
  }
  throw lastError ?? new Error('No drand relay answered')
}

export function flushDrandCache() {
  if (!dirty) return
  writeFileSync(CACHE_FILE, JSON.stringify(Object.fromEntries(cache)))
  dirty = 0
}

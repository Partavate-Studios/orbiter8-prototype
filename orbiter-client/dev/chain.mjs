// The local chain's pieces, shared by `npm run local` (dev/local.js) and the saved worlds (dev/worlds/):
// starting anvil, deploying the contracts, and naming which contracts a chain runs (their identity).
import { spawn, spawnSync } from 'node:child_process'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { id as hashText } from 'ethers'

export const CONTRACTS = new URL('../../contracts/', import.meta.url).pathname
const FOUNDRY = join(homedir(), '.foundry', 'bin')
/** Test accounts anvil makes (its default mnemonic, so 0-29 are the same as ever): 0-4 are for people
 * (0 deploys), 10 and up for the simulated pilots (dev/worlds/), the rest for the harness's bots. */
export const ACCOUNTS = 130
// Scans wait 4 s for their drand round here (blocks every second keep it safely in the future); a
// deployed network sets its own (Deploy.s.sol, 30 s for Polkadot Hub's 24 s timestamp steps, B5).
export const env = { SCAN_DELAY: '4', ...process.env, PATH: `${FOUNDRY}:${process.env.PATH}` }

export function rpcAt(url) {
  let id = 0
  return async function rpc(method, params = []) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params })
    })
    const json = await res.json()
    if (json.error) throw new Error(`${method}: ${json.error.message}`)
    return json.result
  }
}

export async function chainIsUp(rpc) {
  try {
    return Boolean(await rpc('eth_chainId'))
  } catch {
    return false
  }
}

/**
 * Starts anvil on `port`, blocks every second (so time moves on for drand rounds and timers even when
 * nobody plays), and resolves once it answers. `loadState`: a state file to start from (a saved world);
 * `timestamp`: the first block's time (a world growing in the past, dev/worlds/world.mjs); `gasLimit`: room
 * in each block for a crowd's moves (the same world.mjs).
 */
export async function startAnvil({ port, loadState, timestamp, gasLimit }) {
  const args = ['--port', String(port), '--block-time', '1', '--accounts', String(ACCOUNTS), '--silent']
  if (gasLimit) args.push('--gas-limit', String(gasLimit))
  if (loadState) args.push('--load-state', loadState)
  if (timestamp) args.push('--timestamp', String(timestamp))
  const child = spawn('anvil', args, { env, stdio: ['ignore', 'ignore', 'inherit'] })
  const rpc = rpcAt(`http://127.0.0.1:${port}`)
  // a big world takes a few seconds to load
  for (let i = 0; i < 240 && !(await chainIsUp(rpc)); i++) await new Promise((resolve) => setTimeout(resolve, 250))
  if (!(await chainIsUp(rpc))) {
    child.kill()
    throw new Error('Local chain did not start.')
  }
  return { child, rpc }
}

/** Deploys the contracts from anvil's first (unlocked) account; no private key needed. Returns { chainId, contracts }. */
export async function deploy(url, rpc, { quiet = false } = {}) {
  const [deployer] = await rpc('eth_accounts')
  const run = spawnSync(
    'forge',
    ['script', 'script/Deploy.s.sol', '--rpc-url', url, '--broadcast', '--unlocked', '--sender', deployer],
    { cwd: CONTRACTS, env, stdio: ['ignore', quiet ? 'ignore' : 'inherit', 'inherit'] }
  )
  if (run.status !== 0) throw new Error('Deploy failed.')
  const chainId = Number(await rpc('eth_chainId'))
  const contracts = JSON.parse(readFileSync(join(CONTRACTS, 'deployments', `${chainId}.json`), 'utf8'))
  return { chainId, contracts }
}

/** Builds the contracts if they changed (a no-op otherwise), so their identity is today's. */
export function buildContracts() {
  const run = spawnSync('forge', ['build'], { cwd: CONTRACTS, env, stdio: ['ignore', 'ignore', 'inherit'] })
  return run.status === 0
}

/** Runtime bytecode without its trailing metadata (which changes with comments and paths alone). */
function stripMetadata(hex) {
  const code = hex.startsWith('0x') ? hex.slice(2) : hex
  if (code.length < 4) return code
  const length = parseInt(code.slice(-4), 16) * 2 + 4
  return length < code.length ? code.slice(0, -length) : code
}

/**
 * Which contracts the build holds: each contract under contracts/src by its runtime bytecode's hash
 * (metadata stripped), and one hash of them all. A saved world records it; a world started on
 * contracts with another identity needs rebuilding.
 */
export function contractsIdentity() {
  const out = join(CONTRACTS, 'out')
  const contracts = {}
  if (existsSync(out)) {
    for (const dir of readdirSync(out)) {
      if (!dir.endsWith('.sol')) continue
      for (const file of readdirSync(join(out, dir))) {
        if (!file.endsWith('.json')) continue
        const artifact = JSON.parse(readFileSync(join(out, dir, file), 'utf8'))
        const target = Object.keys(artifact.metadata?.settings?.compilationTarget ?? {})[0] ?? ''
        const code = artifact.deployedBytecode?.object ?? '0x'
        if (!target.startsWith('src/') || code.length <= 2) continue
        // as text: a contract that links a library holds placeholders, not hex
        contracts[file.replace(/\.json$/, '')] = hashText(stripMetadata(code))
      }
    }
  }
  const sorted = Object.fromEntries(Object.entries(contracts).sort(([a], [b]) => a.localeCompare(b)))
  return { hash: hashText(JSON.stringify(sorted)), contracts: sorted }
}

/** The names of contracts whose code differs between two identities (added and removed ones too). */
export function changedContracts(a, b) {
  const names = new Set([...Object.keys(a.contracts ?? {}), ...Object.keys(b.contracts ?? {})])
  return [...names].filter((n) => a.contracts?.[n] !== b.contracts?.[n]).sort()
}

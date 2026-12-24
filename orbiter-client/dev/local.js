// `npm run local`: the local setup. Starts Foundry's local
// chain, deploys the contracts (../contracts), and runs the dev server with the dev wallet.
// Everything resets when you stop it (Ctrl+C). Needs Foundry (forge, anvil) on PATH or in ~/.foundry/bin.
// CHAIN_PORT and UI_PORT run a second copy beside the first (e.g. CHAIN_PORT=8546 UI_PORT=8092): it
// writes its own deployment file, dev/local-deployment-<CHAIN_PORT>.json.
//
// WORLD=<name> (or `npm run local -- --world <name>`) starts from a saved world instead of a fresh
// deployment (dev/worlds/README.md): the chain as it was saved, every time; what you did since is gone
// unless you saved it (`npm run world -- save <name>`). PILOTS=30 also starts that many of the world's
// simulated pilots, playing at a person's pace while you play.
import { spawn } from 'node:child_process'
import { writeFileSync, rmSync } from 'node:fs'
import { ACCOUNTS, env, rpcAt, chainIsUp, startAnvil, deploy, buildContracts, contractsIdentity, changedContracts } from './chain.mjs'

const CHAIN_PORT = process.env.CHAIN_PORT ?? '8545'
const UI_PORT = process.env.UI_PORT ?? '8080'
const RPC = `http://127.0.0.1:${CHAIN_PORT}`
const SUFFIX = CHAIN_PORT === '8545' ? '' : `-${CHAIN_PORT}`
const flag = process.argv.indexOf('--world')
const WORLD = flag > 0 ? process.argv[flag + 1] : process.env.WORLD
const rpc = rpcAt(RPC)
const children = []
const cleanup = []

function stopAll() {
  for (const child of children) child.kill()
  for (const step of cleanup) step()
}
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    stopAll()
    process.exit(0)
  })
}

if (await chainIsUp(rpc)) {
  console.error(`Something is already listening on ${RPC}. Stop it first (this script starts its own chain).`)
  process.exit(1)
}

let deployment
try {
  if (WORLD) deployment = await startWorld(WORLD)
  else {
    const { child } = await startAnvil({ port: CHAIN_PORT })
    children.push(child)
    deployment = { ...(await deploy(RPC, rpc)), identity: contractsIdentity().hash }
  }
} catch (error) {
  console.error(error.message)
  stopAll()
  process.exit(1)
}
writeFileSync(new URL(`./local-deployment${SUFFIX}.json`, import.meta.url), JSON.stringify({ ...deployment, rpc: RPC }, null, 2) + '\n')

if (WORLD && Number(process.env.PILOTS ?? 0) > 0) {
  const pilots = spawn('node', [new URL('./worlds/pilots.mjs', import.meta.url).pathname], {
    stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...env, LOCAL_FILE: SUFFIX, COUNT: process.env.PILOTS }
  })
  children.push(pilots)
  console.log(`${process.env.PILOTS} of the world's simulated pilots are playing along (log: dev/worlds/.live${SUFFIX}.log).`)
}

console.log(`\nOpen http://localhost:${UI_PORT}/ (add ?account=2, ?account=3 … to play as other pilots).\n`)
spawn('npx', ['vite', '--port', UI_PORT, '--strictPort'], {
  stdio: 'inherit',
  env: { ...env, VITE_DEV_WALLET: '1', VITE_LOCAL_RPC: RPC, VITE_LOCAL_FILE: SUFFIX }
}).on('exit', () => {
  stopAll()
  process.exit(0)
})

/** Starts the chain from a saved world: its state, its time brought up to now, its contracts checked. */
async function startWorld(name) {
  const { readWorld, stateFileFor } = await import('./worlds/worlds.mjs')
  const world = readWorld(name)
  buildContracts()
  const changed = changedContracts(world.identity ?? {}, contractsIdentity())
  if (changed.length) {
    const line = '!'.repeat(78)
    console.warn(`\n${line}\n  World "${name}" was saved with other contracts than these (${changed.join(', ')}).`)
    console.warn(`  The client works only with the current contracts: rebuild it (npm run world -- grow ${name} --force).`)
    console.warn(`  Starting it anyway, as saved.\n${line}\n`)
  }
  const file = stateFileFor(name, SUFFIX)
  cleanup.push(() => rmSync(file, { force: true }))
  const { child } = await startAnvil({ port: CHAIN_PORT, loadState: file })
  children.push(child)
  const accounts = await rpc('eth_accounts')
  if (accounts.length < ACCOUNTS) throw new Error(`The chain has ${accounts.length} accounts, not ${ACCOUNTS}.`)
  const code = await rpc('eth_getCode', [world.deployment.contracts.pilots, 'latest'])
  if (code === '0x') throw new Error(`World "${name}" has no contracts at its deployment's addresses: its state didn't load.`)
  // The chain picks up at the time it was saved. The client times things by the clock, so the world
  // catches up to now in one step: whatever was under way since the save (buildings, growth, sieges) is done.
  const latest = await rpc('eth_getBlockByNumber', ['latest', false])
  const now = Math.floor(Date.now() / 1000)
  const behind = now - Number(latest.timestamp)
  if (behind > 0) {
    await rpc('evm_setNextBlockTimestamp', [now])
    await rpc('evm_mine')
  }
  const hours = (behind / 3600).toFixed(1)
  console.log(`\nWorld "${name}": ${world.simulatedPilots} simulated pilots, saved ${world.saved} at block ${world.block}${behind > 60 ? `; ${hours} h passed since` : ''}.`)
  return { chainId: world.deployment.chainId, contracts: world.deployment.contracts, identity: world.identity?.hash, world: name }
}

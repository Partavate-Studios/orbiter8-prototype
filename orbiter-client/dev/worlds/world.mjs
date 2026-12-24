// Saved worlds (dev/worlds/README.md), from orbiter-client/:
//   npm run world -- grow <name> [--pilots 100] [--hours 36] [--speed 60] [--force]
//       grows a world on its own chain (CHAIN_PORT, default 8570) and saves it as <name>
//   npm run world -- save <name> [--force]
//       saves the running local chain (CHAIN_PORT, default 8545: `npm run local`) as <name>
//   npm run world -- list
//   WORLD=<name> npm run local      plays it (dev/local.js); every start is the saved copy again
//
// Growing: the chain starts `hours` in the past, so the pilots' scans name drand rounds already out
// (a round published after the chain's time can't be proven, which is why the clock may never run
// ahead of the real one). A clock then warps the chain forward `speed` times faster than real time,
// for building timers, growth, mining and sieges, until it reaches now; the world is saved there.
import { writeFileSync, appendFileSync, copyFileSync, rmSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { Contract, JsonRpcProvider } from 'ethers'
import { readFileSync } from 'node:fs'
import { rpcAt, chainIsUp, startAnvil, deploy, contractsIdentity, changedContracts } from '../chain.mjs'
import { saveWorld, readWorld, listWorlds, worldDir, dumpState, WORLDS } from './worlds.mjs'
import { tmpdir } from 'node:os'
import { makeRoster, seeded } from './roster.mjs'
import { runPilots } from './pilots.mjs'
import { flushDrandCache } from './drand-node.mjs'

const [command, name] = process.argv.slice(2)
const option = (flag, fallback) => {
  const i = process.argv.indexOf(flag)
  return i > 0 ? process.argv[i + 1] : fallback
}
const force = process.argv.includes('--force')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const abi = (n) => JSON.parse(readFileSync(new URL(`../../../sdk/src/abi/${n}.json`, import.meta.url), 'utf8'))

try {
  if (command === 'grow') await grow()
  else if (command === 'save') await save()
  else if (command === 'list') list()
  else {
    console.log(readFileSync(new URL(import.meta.url)).toString().split('\n').slice(0, 9).join('\n').replace(/^\/\/ ?/gm, ''))
    process.exit(command ? 1 : 0)
  }
} catch (error) {
  console.error(error.message)
  process.exit(1)
}

function list() {
  const worlds = listWorlds()
  if (!worlds.length) return console.log('No saved worlds yet (npm run world -- grow <name>).')
  const current = contractsIdentity()
  for (const w of worlds) {
    const stale = changedContracts(w.identity ?? {}, current).length ? '  (contracts changed since: needs rebuilding)' : ''
    console.log(`${w.name}: saved ${w.saved}, ${w.simulatedPilots} simulated pilots, block ${w.block}${stale}`)
    if (w.stats) console.log('   ' + Object.entries(w.stats).map(([k, v]) => `${k} ${v}`).join(', '))
  }
}

/** Saves the running local chain under `name`. */
async function save() {
  worldDir(name)
  const port = process.env.CHAIN_PORT ?? '8545'
  const suffix = port === '8545' ? '' : `-${port}`
  const file = new URL(`../local-deployment${suffix}.json`, import.meta.url)
  if (!existsSync(file)) throw new Error(`No dev/local-deployment${suffix}.json: is \`npm run local\` running on ${port}?`)
  const deployment = JSON.parse(readFileSync(file, 'utf8'))
  const rpc = rpcAt(deployment.rpc)
  if (!(await chainIsUp(rpc))) throw new Error(`No chain answers at ${deployment.rpc}.`)
  // a chain started from a world keeps that world's identity and pilots; a fresh one has today's contracts and none
  let identity = contractsIdentity()
  let pilots = []
  let from = null
  if (deployment.world) {
    try {
      const source = readWorld(deployment.world)
      identity = source.identity
      pilots = source.pilots
      from = deployment.world
    } catch {
      // its world was deleted since: today's identity, no pilot list
    }
  } else if (deployment.identity && deployment.identity !== identity.hash) {
    console.warn('The contracts were rebuilt since this chain was deployed: the saved identity is today\'s build.')
  }
  const saved = await saveWorld({ name, rpc, url: deployment.rpc, deployment, identity, pilots, extra: { from, stats: await worldStats(deployment) }, force })
  console.log(`Saved world "${name}" (${(saved.bytes / 1e6).toFixed(1)} MB) at block ${saved.block}. Start it with: WORLD=${name} npm run local`)
}

/** What happened in a world, counted from its events. */
async function worldStats(deployment) {
  const provider = new JsonRpcProvider(deployment.rpc, undefined, { staticNetwork: true })
  const c = (n) => new Contract(deployment.contracts[n.toLowerCase()], abi(n), provider)
  const count = async (n, event) => (await c(n).queryFilter(c(n).filters[event]())).length
  const [pilots, stars, claims, buildings, sieges, seized, chat, trades] = await Promise.all([
    count('Pilots', 'Registered'),
    count('Galaxy', 'Discovered'),
    count('Claims', 'Claimed'),
    count('Planets', 'BuildingStarted'),
    count('Battle', 'SiegeStarted'),
    count('Planets', 'PlanetSeized'),
    count('Pilots', 'Broadcast'),
    count('Market', 'Traded')
  ])
  provider.destroy()
  return { pilots, stars, claims, buildings, sieges, seized, chat, trades }
}

/** What a simulated pilot starts with, by role: savings standing in for weeks of trading. */
function stipend(role, rand) {
  const range = { explorer: [260_000, 400_000], builder: [500_000, 1_600_000], miner: [400_000, 900_000], trader: [20_000, 80_000], raider: [500_000, 800_000] }[role]
  return Math.round(range[0] + rand() * (range[1] - range[0]))
}

async function grow() {
  const dir = worldDir(name)
  if (existsSync(join(dir, 'world.json')) && !force) throw new Error(`World "${name}" is already saved. Add --force to grow it again.`)
  const count = Number(option('--pilots', 100))
  const hours = Number(option('--hours', 36))
  const speed = Number(option('--speed', 60))
  const port = process.env.CHAIN_PORT ?? '8570'
  const url = `http://127.0.0.1:${port}`
  const rpc = rpcAt(url)
  if (await chainIsUp(rpc)) throw new Error(`Something is already listening on ${url}. Pick another CHAIN_PORT.`)
  const roster = makeRoster(count)
  const logFile = join(WORLDS, `.grow-${name}.log`)
  rmSync(logFile, { force: true })
  const log = (line) => appendFileSync(logFile, line + '\n')

  // the chain starts in the past: `hours` of game time to warp through, and a margin for the deploy
  const startTime = Math.floor(Date.now() / 1000) - hours * 3600 - 900
  console.log(`Growing "${name}": ${count} pilots, ${hours} game hours at ${speed}x (about ${Math.round((hours * 3600) / speed / 60)} minutes), chain on ${port}.`)
  let { child } = await startAnvil({ port, timestamp: startTime, gasLimit: 120_000_000 })
  const stopAnvil = () => child.kill()
  for (const event of ['SIGINT', 'SIGTERM', 'uncaughtException', 'unhandledRejection']) {
    process.on(event, (error) => {
      if (error instanceof Error) console.error(error)
      stopAnvil()
      process.exit(1)
    })
  }
  try {
    const deployed = await deploy(url, rpc, { quiet: true })
    const identity = contractsIdentity()
    const deployment = { ...deployed, rpc: url, identity: identity.hash }
    writeFileSync(new URL(`../local-deployment-${port}.json`, import.meta.url), JSON.stringify(deployment, null, 2) + '\n')
    const provider = new JsonRpcProvider(url, undefined, { staticNetwork: true, pollingInterval: 250, batchMaxCount: 50 })
    const accounts = await rpc('eth_accounts')
    for (const p of roster) p.address = accounts[p.account].toLowerCase()

    // savings for the pilots: the admin (the deployer) takes the Credits contract's game role for it, then gives it back
    const admin = await provider.getSigner(0)
    const credits = new Contract(deployed.contracts.credits, abi('Credits'), admin)
    const role = await credits.GAME_MODULE()
    await (await credits.grantRole(role, await admin.getAddress())).wait()
    const rand = seeded(42)
    const mints = []
    for (const p of roster) mints.push(await credits.mint(p.address, stipend(p.role, rand)))
    await Promise.all(mints.map((tx) => tx.wait()))
    await (await credits.revokeRole(role, await admin.getAddress())).wait()

    // the clock: the chain's time, warped ahead each second, never closer than 5 minutes to now
    let chainTime = startTime
    const endTime = startTime + hours * 3600
    let clockPaused = false
    const clock = setInterval(async () => {
      if (clockPaused) return
      try {
        const block = await rpc('eth_getBlockByNumber', ['latest', false])
        chainTime = Number(block.timestamp)
        const room = Math.floor(Date.now() / 1000) - 300 - chainTime
        const warp = Math.min(speed - 1, room, endTime - chainTime)
        if (warp > 0) await rpc('evm_increaseTime', [warp])
      } catch {
        // the next tick tries again
      }
    }, 1000)

    const world = await runPilots({ deployment, provider, roster, fast: true, now: () => chainTime, log })
    // Every so often the chain is stopped and started again from its own dump, without the call traces
    // anvil keeps of every transaction (worlds.mjs dumpState): they'd outgrow memory and the final dump.
    const stateFile = join(tmpdir(), `orbiter8-grow-${name}.json`)
    const total = () => Object.values(world.stats.moves).reduce((a, b) => a + b, 0) + Object.values(world.stats.fails).reduce((a, b) => a + b, 0)
    let shedAt = 0
    async function shed() {
      let release
      world.paused = new Promise((r) => (release = r))
      for (let i = 0; i < 300 && world.inflight > 0; i++) await sleep(100)
      clockPaused = true
      await sleep(1500) // a last block for anything just sent
      await dumpState(url, stateFile)
      const exited = new Promise((r) => child.once('exit', r))
      child.kill()
      await exited
      ;({ child } = await startAnvil({ port, loadState: stateFile, gasLimit: 120_000_000 }))
      rmSync(stateFile, { force: true })
      clockPaused = false
      world.paused = null
      release()
      shedAt = total()
    }
    const t0 = Date.now()
    let reported = Date.now()
    while (chainTime < endTime && !world.stopping) {
      await sleep(5_000)
      if (total() - shedAt > 1500) await shed()
      if (Date.now() - reported < 30_000) continue
      reported = Date.now()
      const moves = Object.values(world.stats.moves).reduce((a, b) => a + b, 0)
      const fails = Object.values(world.stats.fails).reduce((a, b) => a + b, 0)
      const gameHours = ((chainTime - startTime) / 3600).toFixed(1)
      console.log(`  ${Math.round((Date.now() - t0) / 60000)} min: game hour ${gameHours}/${hours}, ${moves} moves, ${fails} refused`)
      flushDrandCache()
    }
    console.log('Stopping the pilots…')
    world.stopping = true
    await Promise.race([world.done, sleep(90_000)])
    clearInterval(clock)
    flushDrandCache()
    // the chain catches up with the clock (the last minutes pass at once), so the client times things right
    await rpc('evm_setNextBlockTimestamp', [Math.floor(Date.now() / 1000)])
    await rpc('evm_mine')
    const stats = await worldStats(deployment)
    const pilots = roster.map(({ account, address, callsign, ship, role, corporation, chat }) => ({ account, address, callsign, ship, role, corporation, chat }))
    const saved = await saveWorld({
      name,
      rpc,
      url,
      deployment,
      identity,
      pilots,
      force,
      extra: {
        grown: { pilots: count, gameHours: hours, speed, minutes: Math.round((Date.now() - t0) / 60000), moves: world.stats.moves, refused: world.stats.fails },
        stats
      }
    })
    copyFileSync(logFile, join(saved.dir, 'grow.log'))
    rmSync(logFile, { force: true })
    console.log(`\nSaved world "${name}" (${(saved.bytes / 1e6).toFixed(1)} MB):`, stats)
    console.log(`Play it with: WORLD=${name} npm run local`)
    provider.destroy()
  } finally {
    stopAnvil()
  }
  process.exit(0)
}

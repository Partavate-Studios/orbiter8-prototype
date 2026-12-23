# The golden path: shipping a Product in the Polkadot App (2026-12-23)

How to build, test and publish a Polkadot App mini-app (a "Product"), written for whoever turns
Orbiter 8 into one. It gathers what Koda's sibling project **Polkadice** (`/home/koda/dev/polkadice`,
a port of PolyDice, built 2026-12-01 to 2026-12-20) learned by doing it, checked against Parity's
docs on 2026-12-23. Polkadice's own record is `polkadice/docs/design.md` (sections 12 to 17) and
`polkadice/docs/payment-research.md`; read them for the details behind any line here.

Every item carries a tag:

- **[polkadice]**: learned in Polkadice, by running it (with the date if it matters).
- **[docs 2026-12-23]**: confirmed in the online docs or package registry on that date. Sources at the end.
- **[unverified]**: read or inferred, not run or confirmed.

Things change fast here (the SDK released eight minor versions in a month). Check the dated items
again before relying on them.

## 1. The steps, in order

### 1.1 Pick the network track

There are two test networks for Products. They are separate chains: a contract, a name or a balance
on one doesn't exist on the other. **[docs 2026-12-23]**

| | `paseo` preset: Paseo Next v2 | `devnet` preset: Products Devnet |
|---|---|---|
| Operator | Parity | Polkadot Community Foundation (PCF) |
| Asset Hub | para 1500 (Asset Hub Next) | para 1000, EVM chain id 420420417 |
| People | para 1502 (People Next) | para 1004 |
| Hosts | Parity's Desktop builds (`polkadot-desktop-community` releases), nightly Android (`trinity-user-agents` releases) | PCF's App builds (Google Play, TestFlight) and PCF's Desktop |
| SDK | the latest (`@parity/product-sdk` 0.52.0, 2026-12-17) | pinned to 0.39.0 (TrUAPI 0.25) per the docs of 2026-12-19 **[polkadice]**; newer SDKs don't run there |
| Publish | `playground` CLI (`pg`); names end `.paseo`; served at `https://<label>.paseo.li` | `pad` and `dotns` CLIs (`--env devnet`); names end `.dot`; served at `https://<label>.dev-dot.li` |
| Signing | an `AsPgas` signed extension: only the product-account signer works, not Polkadot.js-style signing | standard |

- The docs treat `paseo` as the main track: it is the default for Desktop's dev builds, the Apps
  tooling and `playground`. **[docs 2026-12-23]**
- Neither is production. The `polkadot` and `kusama` presets are "not live yet". **[docs 2026-12-23]**
- **Polkadot Hub TestNet, where Orbiter 8 plays today, is the `devnet` chain** (para 1000, chain id
  420420417), not Parity's main track. Polkadice chose `paseo` (its D25: "I would want the latest").
- Previewnet (`.testnet` names, where `polkadot-direction.md` found dotNS on 2026-11-18) no longer
  appears in the docs. **[docs 2026-12-23]**

### 1.2 Get tokens

- Paseo Next v2: `https://faucet.polkadot.io/?parachain=1500`, with an SS58 address. The faucet's
  default sends to para 1000 (the `devnet` chain), and the Paseo Next balance stays at zero with no
  error. `pg drip` sends 1 PAS per run to the product account, up to 10 PAS. **[docs 2026-12-23]**
- On 2026-12-19 the faucet paid Polkadice's account on **People Next (1502)**, not Asset Hub Next.
  `PolkadotXcm.limited_teleport_assets` from People, signed through the Host, moved 4,000 PAS across
  in one block. **[polkadice]** If the tokens don't show on Asset Hub, look on People.
- Publishing needs a **Bulletin Chain storage authorization**, not tokens: request it at
  `paritytech.github.io/polkadot-bulletin-chain/authorizations` (devnet: the Bulletin Chain Console's
  Faucet tab). **[docs 2026-12-23]**
- Statement Store allowances on the testnet: "not yet documented". **[docs 2026-12-23]**

### 1.3 Choose the product id once

- The product id is a dotNS name with the network's ending (`orbiter8game.paseo`, `orbiter8game.dot`).
  It fixes the product accounts (`//product//{productId}/{index}`) and the personhood context, so a
  change later moves every player to new accounts. **[docs 2026-12-23]** for the naming rules;
  account derivation from `polkadot-direction.md` step 4.
- Labels: 3 to 63 characters, lowercase, digits and hyphens. 9+ characters: anyone. 6 to 8: "not sold
  on this path; earned in the Polkadot App". 5 or fewer: governance. Registration is commit-reveal
  and pauses about a minute. **[docs 2026-12-23]**
- The test Host accepts any id (Polkadice used `polkadice.dot`, `polkadice.paseo` and
  `localhost:5200`), so dev accounts differ by id. **[polkadice]**

### 1.4 Set up the client

- **Use the Product SDK for everything.** No direct RPC or WebSocket, no hardcoded endpoints, no
  public IPFS gateway: the Host picks the network. **[polkadice, from the docs of 2026-12-19]**
- **Use the individual packages**, not the `createApp` facade: `-host`, `-chain-client`,
  `-descriptors`, `-signer`, `-tx`, `-contracts`, `-local-storage`, `-utils`. They return `Result`
  values (check `.ok`); a contract read returns `{ success, value }`. **[polkadice]**
- Vite `base: "./"`: the bundle is served from any path (Bulletin, a `.paseo.li` name), so assets
  must be relative. Orbiter's `vite.config.js` already does this. **[polkadice]**
- Detect the Host with `isInsideContainer()`, behind a timeout (Polkadice: 3 s, false on timeout).
  **[polkadice]**
- Chain: `getChainAPI("paseo")` from `-chain-client` gives typed PAPI access to Asset Hub (and the
  other chains the Host serves). **[polkadice]**
- Account: `requestPermission({ tag: "ChainSubmit" })`, then `getAccountsProvider()` →
  `getProductAccount(productId, 0)` → `getProductAccountSigner(account)`. Polkadice calls the accounts
  provider directly because `SignerManager.connect()` (signer 0.18.0) hung on Desktop 0.9.23.
  **[polkadice]** (`polkadice/app/src/chain/host.ts` is a clean ~100-line example.)
- Per-device data: the Host's key-value store (`createLocalKvStore({ prefix })` from
  `-local-storage`). The docs say "no browser `localStorage` fallback". Outside a Host, Polkadice keeps
  it in memory. **[polkadice]**

### 1.5 Call contracts

- Reads: dry-run `ReviveApi.call(origin, dest, value, undefined, undefined, data, { at: "best" })`,
  ABI-coded with viem. `result.value.flags & 1` means it reverted; decode the error with the ABI.
  **[polkadice]**
- Writes: dry-run first, then `tx.Revive.call({ dest, value, weight_limit, storage_deposit_limit,
  data })`, sent with `submitAndWatch` from `-tx`, which reports `signing`, `broadcasting`, `in-block`.
  Handle `TxSigningRejectedError`, `TxTimeoutError` (a timeout while signing means no approval;
  after broadcasting, it may still land) and `TxDispatchError`. **[polkadice]** (`revive.ts`.)
- **Several calls, one approval:** `tx.Utility.batch_all({ calls })`, all or nothing. A call that
  depends on an earlier one in the batch can't be dry-run: give it fixed, generous limits. **[polkadice]**
- Events: read `Revive.ContractEmitted` from the transaction's own events and decode them with the
  ABI. **[polkadice]**
- Fields a view doesn't return can be read straight from storage with `ReviveApi.get_storage`
  (`keccak256(key, slot)` for a mapping). **[polkadice]**
- Map each signing account once (`Revive.map_account`), or writes fail with `AccountNotMapped`. The
  SDK's helper is `ensureContractAccountMapped`. **[docs 2026-12-23]**
- `@parity/product-sdk-contracts` with a `cdm.json` is the documented route; Polkadice used viem plus
  PAPI directly, which also works. **[polkadice]**

### 1.6 Contracts: build and deploy

- The documented target is **PolkaVM on pallet-revive**: Rust (`pvm_contract_sdk`, built with
  `cargo pvm-contract build`) or Solidity through `resolc` (cdm ships Foundry and Hardhat templates).
  The page doesn't mention EVM bytecode (REVM). **[docs 2026-12-23]** Polkadice's own reading of
  2026-12-19 quotes the docs as "Do not target mainnet-EVM/Ethereum tooling or legacy ink!/Wasm".
- **`cdm`** (Contract Dependency Manager) builds, deploys, uploads the ABI to Bulletin and registers
  `@scope/name` in an on-chain registry. `cdm init -n paseo`, `cdm account map`, `cdm deploy -n paseo
  --suri …`, then `cdm install @scope/name` writes `cdm.json`, which the app reads. **[docs 2026-12-23]**
- The registry is permanent and first-come. Without `--suri` or `cdm init`, `cdm` falls back to
  `//Alice` and parks the name on a public key. **[docs 2026-12-23]**
- **Contracts are treated as immutable:** a change is a new deployment at a new address, its storage
  starts empty, and migration is manual. **[docs 2026-12-23]** Polkadice dropped upgradability for this
  (its D16 revised: "If we can't upgrade, we can't upgrade"); a new version adopts the old one's NFT
  collection.
- Polkadice never deployed through `cdm`: its installer was blocked by Claude Code's auto mode. It
  deployed with `Revive.instantiate_with_code` through the test Host (`spikes/hello-product/src/rev.ts`).
  **[polkadice]** So `cdm deploy` and the registry are **[unverified]** for us.

### 1.7 The dev loop

- **Desktop:** run the app on `localhost`, type `localhost:PORT` in Desktop's address bar, "Skip (Dev
  only)" when unpaired. **[polkadice, from the docs of 2026-12-19]** Desktop blocks every other network
  address (Orbiter found this on 2026-11-14).
- **Parity's test Host, `@parity/truapi-host`:** `createTestHostServer({ port, productUrl, productId,
  networks, accounts, loginBehavior: "auto" })` serves a page that iframes the Product, runs the real
  TrUAPI core (WASM), proxies live Paseo Next, and signs with built-in dev accounts (`alice`, `bob`…).
  No phone, no prompts; works in headless Chrome, so a Puppeteer harness can drive it. **[polkadice]**
  (`polkadice/app/test-host.mjs`, 40 lines.) Add People Next to `networks` to reach it.
- What the test Host doesn't cover: the real approval prompts, personhood, real allowances (it
  answers granted), NFT purses and payments (`Unsupported`). **[polkadice]**
- The SDK also has a fake app for unit tests (`@parity/product-sdk/testing`). **[polkadice, from docs]**
- Parity ships Claude Code skills for the SDK (`paritytech/product-sdk` plugin). They are installed in
  Koda's Claude Code already (`product-sdk:*` skills). Keep them current; stale skills teach stale APIs.

### 1.8 Publish

- `playground build`, then `playground deploy` (interactive: README as the detail page, contracts,
  signer, build directory, domain label, listing in the Playground directory; `-y` with flags for
  scripts). It prints the URL, the domain, the app CID and the IPFS CID. **[docs 2026-12-23]**
- The bundle goes to the **Bulletin Chain**, one transaction per chunk plus a manifest. **It is kept
  about two weeks** unless renewed, and `playground deploy` does not renew it. Renewing keeps the CID.
  **[docs 2026-12-23]**
- Open it at `https://<label>.paseo.li`, or `<label>.paseo` in Desktop. **[docs 2026-12-23]**
- Polkadice hasn't published yet. **[unverified]** for us end to end.

## 2. Gotchas

1. **Version skew between the SDK and Desktop.** Desktop 0.9.23 (2026-12-08, still the latest on
   2026-12-23) loads a Product in an Electron `<webview>`. `@parity/truapi` 0.34.0 (2026-12-16) dropped
   that transport, so `product-sdk-host` 0.38.x reports `isInsideContainer() === false` inside Desktop.
   Fix: pin `product-sdk-host` 0.37.2 (truapi 0.33), `-signer` 0.18.0, `-chain-client` 0.14.2, and
   add an npm `overrides` entry for the host package. **[polkadice]** Still true on 2026-12-23: npm's
   latest is host 0.38.1 on truapi 0.34.0, and no Desktop newer than 0.9.23. **[docs 2026-12-23]**
   Before upgrading the SDK, check which TrUAPI the Host speaks.
2. **Desktop can't reach the phone on Paseo Next** ([polkadot-desktop-community#106](https://github.com/paritytech/polkadot-desktop-community/issues/106)).
   `getProductAccount` never returns: the light client times out after 180 s, trusted providers fail
   at once with `accountFull` (the device account's 2-statement allowance is held by max-expiry
   statements). Re-pairing doesn't help. **[polkadice, 2026-12-19]** Still open on 2026-12-23.
   **[docs 2026-12-23]** Until it's fixed, nobody gets a phone-approved signature through Desktop on
   Paseo Next: build against the test Host.
3. **A fresh key has no contract address.** A contract names a key by its 20-byte address, and a new
   32-byte key's address doesn't resolve back to it until the key has an account on chain. Polkadice's
   first contract mint sent an NFT to an account nobody controls. Before any mint or transfer to a
   key, check `ReviveApi.account_id(ReviveApi.address(key)) == key`; if not, send it a little PAS (0.1)
   or have it `map_account`. **[polkadice]**
4. **Dry-run weights are too low for calls that mint.** `setup()` ran out of gas at the dry-run's
   weight (`Revive.OutOfGas`); tripling it worked. Polkadice multiplies weight by 3 and sets the
   deposit limit to twice the dry-run's charge plus 1 PAS. **[polkadice]**
5. **Native value has two scales.** The chain counts PAS in 10 decimals (planck); a contract sees
   `msg.value` in 18. `Revive.call`'s `value` is planck, and the contract sees it times 10^8. A price set
   in the contract that isn't a multiple of 10^8 can't be paid exactly. **[polkadice]**
6. **PolkaVM memory: build strings in preallocated buffers, never by concatenation.** Solidity never
   frees memory within a call; growing strings copied an SVG about 60 times and trapped
   (`ContractTrapped`) at resolc's default heap, 128 KiB and 256 KiB; it ran at 512 KiB. The buffered
   version ran at the default heap. **[polkadice, 2026-12-12]** This explains Orbiter's "reads that
   return long lists fail" on PolkaVM (2026-11-14).
7. **PolkaVM costs more:** the same read about 8x the gas of EVM bytecode, deploys about 1.7x, code 2.4
   to 8.5x larger. **[polkadice]** Orbiter measured the same direction (deploy 25.3 vs 17.7 PAS).
8. **PGAS storage deposits are mostly burned.** pallet-revive's deposit on Paseo Next (`PGasDeposit`)
   charges the transaction's origin in PGAS when it holds PGAS, and only 10% comes back on release.
   **[polkadice, read from Parity's runtime source 2026-12-20]** Any storage a player's call writes is
   then a cost, not a refundable deposit.
9. **Scarcity deposits come from the collection owner, in PAS.** About 0.2 PAS per collection and per
   metadata entry. When a contract owns the collection, it pays for every mint, and PGAS doesn't cover
   it. Polkadice makes the buyer pay the deposit on top of the price (its D39). **[polkadice]**
10. **Scarcity metadata values are at most 256 bytes** (keys 32; up to 16 entries per instance). A
    picture drawn by a contract can't be stored there: the collection precompile's `tokenURI` comes from
    a stored `tokenURI` key, a CID on Bulletin. Polkadice gave up its contract-drawn picture for this
    (its D26). **[polkadice, read from the chain 2026-12-19]**
11. **The test Host has no NFT purses or payments.** Every `nftPurse` call and `requestPayment`
    answers `Unsupported` (trinity-user-agents#2154, product-sdk#527). Payments are served only by the
    native phone Hosts. **[polkadice]**
12. **No BLS12-381 precompiles on Paseo Next.** BN254 pairing (`0x08`) and SHA-256 are there, so
    drand's BN254 network (`evmnet`, which Orbiter verifies) works and `quicknet` doesn't. **[polkadice,
    2026-12-19]**
13. **The chain clock lags.** On Paseo Next the chain's timestamp ran up to a minute behind, so
    Polkadice plans a drand delay of 30 to 40 rounds. **[polkadice]** Orbiter's 30-second scan delay
    (B5) was set for Polkadot Hub TestNet's 24-second timestamp steps. **[unverified]** on Paseo Next.
14. **Permissions are static,** declared in the manifest. A new one means a new bundle and a
    re-approval. `ExternalRequest` allows outbound HTTP only to URL patterns declared there; a denied
    permission returns `PermissionDenied`. `ChainSubmit` only allows *asking* to sign. **[docs
    2026-12-23]** The manifest's format isn't documented on that page. **[unverified]**
15. **AutoSigning is still `NotAvailable`** on the Android and iOS wallets: "keep per-transaction
    signing as the real path". **[docs 2026-12-23]** Every write is a phone approval with no push
    notification, so show a pending state that doesn't freeze the game. **[polkadice]**
16. **Entropy isn't randomness.** The Host's entropy call returns the same 32 bytes every time. Use
    `crypto.getRandomValues` for unpredictable values, a beacon for verifiable ones. **[polkadice, from
    the TrUAPI docs]**
17. **Phone Hosts use a hand-written bridge** whose method names differ from the spec and between iOS
    and Android, so "works in Desktop" doesn't prove "works on the phone". **[polkadice, from the
    TrUAPI docs]**
18. **Keep CLIs at their latest release:** they carry network presets and addresses, and an old one can
    report success against a retired deployment. **[polkadice, from docs]**

## 3. Payments and the stablecoin (if Orbiter ever sells for real money)

From Polkadice's `payment-research.md` (2026-12-20), all on Paseo Next:

- The App's balance is **Coinage**, private coins on the People chain wrapping **pUSD** at 1 cent a
  unit. `requestPayment` pays a plain account, returns no receipt, and settles on People, so a contract
  can't take it atomically. RFC-0006 says so itself. **[polkadice]**
- pUSD is also an ordinary Asset Hub asset (id 50000413, 6 decimals) with an **ERC-20 precompile** at
  `0x02faf21d00000000000000000000000001200000` (asset id in bytes 0-3, `0x0120` at bytes 16-17). A
  contract can take it with `approve` + `transferFrom` in one `batch_all`. Polkadice ran this once.
  **[polkadice]**
- There's a PAS/pUSD pool, but no contract can read it, and no oracle. A price in DOT is an admin
  setting updated by hand. **[polkadice]**
- Mainnet asset ids will differ: store them as settings. **[unverified]**

## 4. What it means for Orbiter 8

Where Orbiter already stands is in [`polkadot-direction.md`](polkadot-direction.md). Against this path:

**Already in line:**
- `base: './'` in Vite; a static bundle; Desktop runs the game about as Chrome does (2026-11-14).
- Contracts called as `Revive.call` through the Host, with dry runs for reads (the step-4 adapter).
- drand verified through BN254 pairing, which Paseo Next has.

**Needs a decision from Koda** (also listed in `polkadot-direction.md`, "Still open"):
1. **Which track.** The game's contracts are on the `devnet` chain (para 1000), where the SDK is pinned
   at 0.39. Parity's main track, its newest SDK, Desktop's default and the nightly Android App are on
   `paseo` (para 1500). Polkadice moved to `paseo`. Moving means a redeploy there and new faucet funds.
2. **The product id's ending.** D101 says `orbiter8game.testnet` on Previewnet; Previewnet is gone from
   the docs. Now: `orbiter8game.paseo` (Paseo Next) or `orbiter8game.dot` (devnet and, later, mainnet).
3. **Upgradable contracts (D14, UUPS) against `cdm`'s immutable model.** UUPS works on both engines
   (2026-11-13), and Orbiter could keep it and skip `cdm`'s registry, or follow the platform. Polkadice
   chose immutable.
4. **EVM bytecode against PolkaVM.** The docs only describe PolkaVM. Orbiter runs EVM bytecode, which
   Polkadot Hub still runs. Gotcha 6 shows how to fix PolkaVM's long reads if Koda wants to move.
5. **D107 (pictures drawn by the contract on demand) against D105 (ships as Scarcity NFTs).** Scarcity's
   `tokenURI` is a stored value of at most 256 bytes, so the App can't call our contract to draw a ship.
   This is the conflict D107 says to bring to Koda; Polkadice met it and chose pre-rendered pictures.
6. **Who pays deposits.** With PGAS, 90% of a player's storage deposit is burned (gotcha 8), which
   changes `cost-estimates.md`'s "refundable" for players who play on PGAS. Scarcity mints cost the
   owning contract about 0.2 PAS per metadata entry (Orbiter measured 0.3 PAS per ship).

**Still to test for Orbiter:**
- The real approval flow on a phone, through Desktop (blocked by #106) or a published Product.
- Whether a Product may submit a bare `Revive.eth_transact` (the session-key path, D103).
- NFT purses and the Pocket: still `Unsupported` in the test Host; needs a real Host.
- The manifest's `ExternalRequest` pattern for drand's relays (and their CORS on Polkadot Web).
- `cdm deploy`, `playground deploy`, Bulletin renewal of the bundle every two weeks.
- The dev wallet and other per-device data moved from `localStorage` to the Host's KV store inside a Host.
- Polkadice's Puppeteer-plus-test-Host loop as a harness mode for Orbiter (`polkadice/app/tools/`).

## Sources

Checked 2026-12-23 (each page says "Last updated Dec 10, 2026"):
- [Polkadot Apps docs, index](https://developers.polkadot.com/apps/)
- [Networks (concepts)](https://developers.polkadot.com/apps/concepts/networks/) and [Networks and Endpoints](https://developers.polkadot.com/apps/reference/networks/)
- [Deploy Your App](https://developers.polkadot.com/apps/deploy-your-app/)
- [Add a Smart Contract to Your Product](https://developers.polkadot.com/apps/build/deploy-a-smart-contract/)
- [Get TestNet Tokens](https://developers.polkadot.com/apps/get-started/get-testnet-tokens/)
- [Polkadot Desktop permissions](https://developers.polkadot.com/reference/apps/hosts/polkadot-desktop/permissions/)
- [Allowances and Permissions](https://developers.polkadot.com/apps/concepts/allowances/)
- npm: `@parity/product-sdk` 0.52.0, `-host` 0.38.1 (depends on `@parity/truapi` ^0.34.0), `-signer` 0.18.2,
  `-contracts` 0.12.4 (all 2026-12-17); `@parity/truapi` and `@parity/truapi-host` 0.34.0 (2026-12-16)
- GitHub: [polkadot-desktop-community releases](https://github.com/paritytech/polkadot-desktop-community/releases)
  (latest v0.9.23, 2026-12-08) and [issue #106](https://github.com/paritytech/polkadot-desktop-community/issues/106) (open)

From Polkadice (read 2026-12-23): `docs/design.md` sections 12-17, `docs/payment-research.md`,
`app/src/chain/` (`host.ts`, `revive.ts`, `keys.ts`, `config.ts`), `app/test-host.mjs`,
`spikes/hello-product/`, and its git log.

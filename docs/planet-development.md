# Developing a planet on its map: Koda's notes (2026-12-22)

Design notes only; nothing here is built. They pick up the planet maps demo
([`mockups/planet-maps/`](mockups/planet-maps/), a hex map grown from a seed, with buildings placed on
it) and the "How planets grow" tree ([`tech-trees/upgrades.md`](tech-trees/upgrades.md)), and they
touch the industry plan ([`industry-plan.md`](industry-plan.md): autofactories, drones, cargo ships).
Recorded from Koda's message of 2026-12-22, which came while the UI work was going on. Start here
when walking through "how planets grow" with him.

## What Koda said

**Different planets, different needs.** Does the planet have an atmosphere? If not, it needs a dome.

**Or: everything simply *is* a dome** (Koda, later the same day, an idea to explore when we get there).
On a planet with no atmosphere, every building is drawn as a dome, and there's no dome to build. An
earthlike planet uses slightly different art for the same buildings. His reference was a picture of a
Mars base: a field of glass geodesic domes of several sizes on red ground, many with greenery inside,
joined by glass tube corridors, with a landing pad, a dish and a few other things standing on their
own. (The picture isn't kept in the repo: it's someone else's art.)

**The citadel is the core of a community.**
- It gives **power**. Buildings must stand **within a certain distance** of a citadel.
- It is where a **dome** mounts, to give atmosphere.
- The dome is a **force field**. When two touch, they **join into one bigger cover**.

**Building is a design of its own.** We need a full design for building on the planet: "basically a
rudimentary mining game".
- The citadel alone doesn't house a growing population: **barracks or quarters** are needed.
- Some buildings take **more than one tile**, the citadel among them.
- Others are **upgradeable or expandable**.

**Two routes, and blends of them** ("StarCraft-style building… multiple paths"):
- **Colonists** need atmosphere. Humans breed for free while there is room.
- **Robots** don't need atmosphere. They are made in the autofactory, which ties it up.
- You can mix the two.

**Mining, again.**
- An **asteroid is easy**: fly up to it and send out your drones.
- A **planet is hard**: everything has to go up and come down. Either you build **infrastructure**
  to mine a planet, or it's just **slow until you do**, because the drones take a while to go
  between the planet and the ship with each load. To be tuned later.
- The **mining path should be as rewarding as the trading path**. A miner still has to sell, which
  is a lot like trading. But a mining operation feeding your own port that sells the goods is a great
  place to get to.

**Production should be real.**
- A planet's production should come from its **infrastructure and mining stats**.
- A station's **stock should refill from what its planet actually produces**. Until now it refills
  by magic.

**Moving goods within a system.** Someone who owns several planets in a system can **move resources
between them**. Perhaps it takes a few blocks, little ships moving the goods. There will be a lot more
whole-system play later. (This matches industry-plan.md's cargo ships.)

**Ship-building autofactories orbit the sun.**
- There is one at **Sol that builds Orbiter 8s**.
- A long build path leads to an autofactory at **another star** that builds the **new ships** (the
  corporations' hulls). Perhaps you must own the whole system and feed it resources.
- Perhaps you also need some **deal with the corporation** to build its ships. Koda isn't sure what
  that looks like yet.

## How this meets what exists

- **The upgrade chain.** Claim → Citadel → Colony → Station → Port → Yards → Armory
  (`tech-trees/upgrades.md`) builds one of each with no place on the map. These notes move toward
  placed buildings with footprints, a power range and upgrades.
- **The planet maps demo** already places buildings on tiles and marks water and other ground that
  can't be built on. It has no power range, domes, footprints or atmosphere yet.
- **Planet classes.** Atmosphere would be a new trait per class, or per planet: terrestrial, oceanic
  and swamp likely have one; rocky, ice, volcanic, ferrous and lava likely don't.
- **People.** Today a planet's population grows to a cap (people per size). Housing and domes would
  set the cap instead.
- **Industry plan.** It already has drones that build, cargo ships within a system, three sizes of
  autofactory and the solar autofactory (its note of 2026-12-20). These notes add robots as
  colonists and the corporation deal.
- **Stations refilling from production** reaches into the contracts' economy (`docs/demo4-tuning.md`).

## Questions to walk through with Koda

1. How is atmosphere decided: by planet class, per planet from its seed, or both?
2. Domes as a building you place, or simply as how buildings look where there's no air? If placed, a dome's reach: a fixed radius from the citadel, or grown by upgrades? Do joined domes share power
   too, or only air?
3. Is there more than one citadel per planet, as more power sources? Or is a smaller power building
   the way to extend reach?
4. What do robots cost to run? Colonists cost room and air; robots cost autofactory time, and perhaps
   power or upkeep.
5. Planet mining infrastructure: a space elevator, a launch rail, landing pads? And how slow is
   mining without it?
6. Station refill from production: does a port sell only what its own planet makes, plus what you
   bring in?
7. The corporation deal for ship-building: rank, a contract, a share of each ship?

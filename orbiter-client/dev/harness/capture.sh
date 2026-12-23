#!/bin/sh
# Capture the standard screen set + pan/zoom trace for a build served at $1 into $2.
# Expects a freshly deployed local chain (start-chain.sh + deploy-local.cjs).
set -e
cd "$(dirname "$0")"
URL=$1
OUT=$2
NEW_PLAYER=0xFFcf8FDEE72ac11b5c542428B35EEF5769C409f0
./chain-reset.sh

# New player: the title, then the intro. Without WebGL (no WEBGL=1 here) it's the plain intro
# (components/intro/intro-plain.vue): the ID reader's name, Minerva's console (a sponsor, the job), the
# ship's name, waking in orbit. The 3D intro has its own walk-through: the intro section of README.md.
B() { echo "eval:[...document.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith('$1'))?.click()"; }
ACCOUNT=$NEW_PLAYER node explore.mjs "$URL" "$OUT" wait:5000 shot:01-title \
  click:Continue wait:6000 shot:02-reader \
  'type:#intro-name=Tester' "$(B 'File with Minerva')" wait:9000 shot:03-console \
  "$(B 'Choose Corp Y')" wait:7000 shot:04-mail "$(B 'Open the job database')" wait:800 "$(B 'Pilot')" wait:600 "$(B 'Accept the job')" wait:1500 \
  'type:#intro-ship=Rocinante' "$(B Sign)" wait:14000 shot:05-launch "$(B Understood)" wait:3000

# Same player in the star map.
ACCOUNT=$NEW_PLAYER node explore.mjs "$URL" "$OUT" wait:5000 click:Continue wait:12000 \
  shot:06-starmap-ship-card \
  commit:UI/closeMenu commit:UI/selectSprite='"planet:3"' wait:2500 shot:07-planet-card \
  commit:UI/selectSprite='"station:3"' wait:2500 shot:08-station-card \
  commit:UI/openMenu='"planets"' wait:2500 shot:09-planets-menu \
  commit:UI/closeMenu commit:UI/openMenu='"trade"' wait:2500 shot:10-trade-menu \
  commit:UI/closeMenu commit:UI/openMenu='"settings"' wait:2500 shot:11-settings-menu \
  commit:UI/closeMenu commit:UI/zoomOutToNeighbors wait:3500 shot:12-neighbor-view \
  commit:UI/exitNeighborView commit:UI/jumpAnimationOn wait:1500 shot:13-jump-animation wait:2500 shot:14-jump-animation-later \
  commit:UI/jumpAnimationOff wait:6000 commit:UI/selectSprite='"star"' wait:2000 shot:15-starmap \
  trace:panzoom-trace wait:1000 shot:16-after-panzoom

#!/usr/bin/env python3
"""Draws docs/mockups/observation-deck.svg: the observation deck of a station over Earth, after
Koda's desktop wallpaper, in Orbiter 8's flat art and palette (orbiter-client/src/libs/palette.js).
Just for fun. Run: python3 docs/mockups/observation-deck.py

With --frame it draws only the deck, the window a hole, for the title-deck lab
(orbiter-client/src/components/title/title-deck.vue): the game's own title scene shows through the glass.
It is written to orbiter-client/src/assets/art/observation-deck-frame.svg, with the motion's styles inside.
Nobody walks there (Koda, 2026-12-10: the walker "looks ridiculous"): two of the crew by the glass shift
their weight, very slowly, and that is all. The floor strip has no lamps where the title's parts sit.

With --title it draws the same deck as a living title screen instead: the scene with its parts animated
(ships flying, the planet turning, a crew member walking), the logo on the glass, set into
docs/mockups/title-deck/rework.template.html and written to docs/mockups/title-deck/rework.html.
"""
import math
import random
import re
import sys
from pathlib import Path

rnd = random.Random(8)
FRAME = '--frame' in sys.argv
TITLE = '--title' in sys.argv or FRAME  # the frame moves like the title
W, H = 1920, 1200

# palette.js
PINK_LIGHT = '#ff6fb0'
YELLOW, YELLOW_LIGHT = '#ccff00', '#ebff99'
SPACE, SPACE_DEEP = '#130e24', '#0b0916'
SURFACE_1, SURFACE_2, SURFACE_3 = '#1b1531', '#251d40', '#302651'
BORDER, BORDER_STRONG = '#3f3566', '#5a4c8c'
TEXT, TEXT_2, TEXT_3 = '#f1eefa', '#bdb5d4', '#9088aa'
BRAND_500, BRAND_400, BRAND_300 = '#7b4fe6', '#8b5cf6', '#b9a0ff'
GOODS = {'ICE': '#7fddf0', 'MET': '#a9b3c1', 'RAR': '#d9e1ec', 'HE3': '#6f8cff', 'ORG': '#74cf84',
         'SIL': '#7a90a6', 'EQP': '#e08a4f', 'ELC': '#3cc7a8'}
STAR_BLUE = '#9db4ff'
INK = '#05040b'  # silhouettes
FONT = "font-family=\"Ubuntu, 'Noto Sans', sans-serif\""

# the window
WX, WY, WW, WH, WR = 258, 225, 1407, 577, 62
# The title's deck (Koda, 2026-12-23: space was wasted under the strip): the window is taller there, its
# sill and the crew at it DROP lower, and the lit strip in the floor is lower still (STRIP, its top edge).
DROP = 50 if FRAME else 0
WH += DROP
SILL = WY + WH
STRIP = 990 if FRAME else 930
# the glass, cut out of the wall when the frame is drawn alone (the view behind it is someone else's)
HOLE = (f'M{WX + WR},{WY}H{WX + WW - WR}A{WR},{WR} 0 0 1 {WX + WW},{WY + WR}V{WY + WH - WR}'
        f'A{WR},{WR} 0 0 1 {WX + WW - WR},{WY + WH}H{WX + WR}A{WR},{WR} 0 0 1 {WX},{WY + WH - WR}'
        f'V{WY + WR}A{WR},{WR} 0 0 1 {WX + WR},{WY}Z') if FRAME else ''


def wall(y0, y1, fill):
    """A wall from y0 to y1, all the way across; with the glass cut out of it when the frame is drawn alone."""
    if not FRAME:
        return f'<rect{f' x="0" y="{y0}"' if y0 == 0 and y1 != H else ''} width="{W}" height="{y1 - y0}" fill="{fill}"/>'
    return f'<path fill-rule="evenodd" fill="{fill}" d="M0,{y0}H{W}V{y1}H0Z{HOLE}"/>'
# the planet: a huge circle whose top is the horizon
PR = 7670
PCX, PCY = 960, 608 + PR
STAR = (965, 318)
MOON = (1500, 470, 34) if TITLE else (1088, 458, 34)  # the title's logo takes the middle pane

out = []
add = out.append


def limb(x):
    return PCY - math.sqrt(PR * PR - (x - PCX) ** 2)


def text(x, y, s, size=12, fill=TEXT, anchor='start', weight=400, opacity=1, spacing=0, cls=''):
    extra = f' letter-spacing="{spacing}"' if spacing else ''
    extra += f' class="{cls}"' if cls else ''
    return (f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size}" fill="{fill}" text-anchor="{anchor}" '
            f'font-weight="{weight}" opacity="{opacity}"{extra}>{s}</text>')


# ---------------------------------------------------------------- defs
# the frame's crew are lit from behind, by the window: a faint cool edge (the window's blue-violet light)
# instead of a shadow at the feet. Tight and dim: an edge, not a halo.
RIM = ('\n  <filter id="rim" x="-30%" y="-15%" width="160%" height="130%">'
       '<feGaussianBlur in="SourceAlpha" stdDeviation="1.1" result="b"/><feFlood flood-color="#8fa8ff" flood-opacity="0.55"/>'
       '<feComposite in2="b" operator="in" result="glow"/><feMerge><feMergeNode in="glow"/><feMergeNode in="SourceGraphic"/></feMerge>'
       '</filter>') if FRAME else ''
add(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" {FONT}>
<!-- The observation deck: a station's big window over Earth, after Koda's wallpaper, in Orbiter 8's
     flat art and palette. Drawn by docs/mockups/observation-deck.py (just for fun). -->
<defs>
  <clipPath id="win"><rect x="{WX}" y="{WY}" width="{WW}" height="{WH}" rx="{WR}"/></clipPath>
  <clipPath id="planet"><circle cx="{PCX}" cy="{PCY}" r="{PR}"/></clipPath>
  <clipPath id="near-floor"><rect x="-3000" y="{SILL}" width="8000" height="{STRIP - SILL}"/></clipPath>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#0c0920"/><stop offset="1" stop-color="#1d1756"/>
  </linearGradient>
  <radialGradient id="starglow" gradientUnits="userSpaceOnUse" cx="{STAR[0]}" cy="{STAR[1]}" r="560">
    <stop offset="0" stop-color="#8f9bff" stop-opacity="0.85"/>
    <stop offset="0.12" stop-color="#5f5cf0" stop-opacity="0.55"/>
    <stop offset="0.5" stop-color="#4a36c8" stop-opacity="0.2"/>
    <stop offset="1" stop-color="#2a1a4a" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="starcore">
    <stop offset="0" stop-color="#ffffff"/><stop offset="0.25" stop-color="#ffffff" stop-opacity="0.95"/>
    <stop offset="0.5" stop-color="{STAR_BLUE}" stop-opacity="0.5"/><stop offset="1" stop-color="{STAR_BLUE}" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="flare">
    <stop offset="0" stop-color="#ffffff"/><stop offset="0.3" stop-color="#dfe6ff" stop-opacity="0.7"/>
    <stop offset="1" stop-color="{STAR_BLUE}" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="ocean" gradientUnits="userSpaceOnUse" cx="{PCX}" cy="{PCY}" r="{PR}">
    <stop offset="0.972" stop-color="#1a2a6e"/><stop offset="0.986" stop-color="#2452b4"/>
    <stop offset="0.9955" stop-color="#2f7fd9"/><stop offset="0.9992" stop-color="#8fd4ff"/>
    <stop offset="1" stop-color="#e9fbff"/>
  </radialGradient>
  <radialGradient id="sunlit" gradientUnits="userSpaceOnUse" cx="{STAR[0]}" cy="640" r="520" gradientTransform="translate(0 512) scale(1 0.2)">
    <stop offset="0" stop-color="#ffffff" stop-opacity="0.5"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="moon" x1="0.15" y1="0.1" x2="0.9" y2="0.95">
    <stop offset="0" stop-color="#efe8f7"/><stop offset="0.45" stop-color="#9a8fb2"/><stop offset="1" stop-color="#352d4f"/>
  </linearGradient>
  <linearGradient id="floor" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#15103a"/><stop offset="0.3" stop-color="#0c0920"/><stop offset="1" stop-color="#050409"/>
  </linearGradient>
  <linearGradient id="spill" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#8a86ff" stop-opacity="0.5"/><stop offset="0.35" stop-color="#6a55e0" stop-opacity="0.2"/>
    <stop offset="1" stop-color="#6a55e0" stop-opacity="0"/>
  </linearGradient>
  <linearGradient id="sign" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="{BRAND_400}"/><stop offset="1" stop-color="#5a35c0"/>
  </linearGradient>
  <linearGradient id="screen" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#1f1a55"/><stop offset="1" stop-color="#140f38"/>
  </linearGradient>
  <linearGradient id="lamp" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#2a2260" stop-opacity="0"/><stop offset="0.8" stop-color="#9aa0ff" stop-opacity="0.5"/>
    <stop offset="1" stop-color="#eef0ff"/>
  </linearGradient>
  <linearGradient id="gauge" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="{YELLOW_LIGHT}"/><stop offset="0.5" stop-color="{GOODS['ELC']}"/><stop offset="1" stop-color="{GOODS['HE3']}"/>
  </linearGradient>
  <linearGradient id="engine" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#ffe0ff"/><stop offset="0.12" stop-color="#ff99ff" stop-opacity="0.6"/>
    <stop offset="1" stop-color="#ff00ff" stop-opacity="0"/>
  </linearGradient>
  <radialGradient id="vignette" cx="0.5" cy="0.45" r="0.75">
    <stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.75"/>
  </radialGradient>
  <filter id="blur4" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4"/></filter>
  <filter id="blur10" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10"/></filter>
  <filter id="blur24" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="24"/></filter>{RIM}
</defs>
{wall(0, H, '#07060f')}''')

# ---------------------------------------------------------------- ceiling and walls
add(wall(0, SILL, '#090714'))
for i in range(7):  # ribbed ceiling, converging
    y = 96 + i * 18
    add(f'<line x1="0" y1="{y}" x2="{W}" y2="{y}" stroke="{BORDER}" stroke-width="1" opacity="{0.10 + i * 0.03:.2f}"/>')
add(f'<rect x="776" y="124" width="358" height="98" fill="#0d0a1e" stroke="{BORDER}" stroke-opacity="0.5"/>')
for i in range(6):
    y = 134 + i * 13
    add(f'<line x1="784" y1="{y}" x2="1126" y2="{y}" stroke="{BORDER_STRONG}" stroke-width="5" opacity="0.22"/>')
add(f'<rect x="776" y="150" width="358" height="72" fill="url(#lamp)"/>')
add(f'<rect x="700" y="200" width="510" height="40" fill="#b9bfff" opacity="0.55" filter="url(#blur24)"/>')

# ---------------------------------------------------------------- the view
view_from = len(out)
add('<g clip-path="url(#win)">')
add(f'<rect x="{WX}" y="{WY}" width="{WW}" height="{WH}" fill="url(#sky)"/>')
add(f'<rect x="{WX}" y="{WY}" width="{WW}" height="{WH}" fill="url(#starglow)"/>')
# nebula wisps, faint
for cx, cy, rx, ry, c in [(480, 380, 220, 90, '#4a2a9a'), (1420, 430, 260, 110, '#3a2a8a'), (1250, 300, 180, 60, '#5a3ac0')]:
    add(f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{c}" opacity="0.28" filter="url(#blur24)"/>')
# stars
for _ in range(260):
    x, y = rnd.uniform(WX, WX + WW), rnd.uniform(WY, 640)
    if y > limb(x) - 6:
        continue
    r = rnd.choice([0.7, 0.8, 1, 1, 1.2, 1.6])
    c = rnd.choice(['#ffffff', '#ffffff', STAR_BLUE, BRAND_300, '#cad7ff', '#fff1c4'])
    tw = f' class="tw" style="animation-delay:-{rnd.uniform(0, 7):.1f}s"' if TITLE and rnd.random() < 0.45 else ''
    add(f'<circle{tw} cx="{x:.0f}" cy="{y:.0f}" r="{r}" fill="{c}" opacity="{rnd.uniform(0.35, 0.95):.2f}"/>')
for x, y, s in [(296, 348, 9), (618, 324, 7), (535, 460, 9), (1436, 330, 9), (1541, 452, 8), (866, 400, 5),
                (1320, 262, 5), (1168, 496, 6), (402, 520, 5), (1602, 300, 4)]:  # four-point sparkles
    add(f'<path d="M{x},{y - s} Q{x},{y} {x + s},{y} Q{x},{y} {x},{y + s} Q{x},{y} {x - s},{y} Q{x},{y} {x},{y - s}Z" fill="#dfe6ff"/>')
    add(f'<circle cx="{x}" cy="{y}" r="{s * 1.6}" fill="{STAR_BLUE}" opacity="0.18"/>')

# the moon's orbit, dashed as on the system map; the planet hides the rest of it
orb_r = math.hypot(MOON[0] - 960, MOON[1] - 1500)
if not TITLE:
    add(f'<circle cx="960" cy="1500" r="{orb_r:.1f}" fill="none" stroke="{TEXT_2}" stroke-width="1.6" stroke-dasharray="5 9" stroke-linecap="round" opacity="0.4"/>')

# the star
sx, sy = STAR
add(f'<ellipse cx="{sx}" cy="{sy + 150}" rx="26" ry="330" fill="url(#flare)" opacity="0.35"/>')
add(f'<circle class="starcore" cx="{sx}" cy="{sy}" r="120" fill="url(#starcore)"/>')
add(f'<ellipse cx="{sx}" cy="{sy}" rx="240" ry="3.2" fill="url(#flare)"/>')
add(f'<ellipse cx="{sx}" cy="{sy}" rx="3.4" ry="150" fill="url(#flare)"/>')
add('<g class="rays">')
for a in (45, 135):
    add(f'<ellipse cx="{sx}" cy="{sy}" rx="70" ry="1.6" fill="url(#flare)" opacity="0.8" transform="rotate({a} {sx} {sy})"/>')
add('</g>')
add(f'<circle cx="{sx}" cy="{sy}" r="13" fill="#ffffff"/>')

# the moon: a flat rocky sphere with a few marks, and the map's selection ring
mx, my, mr = MOON
add(f'<circle cx="{mx}" cy="{my}" r="{mr + 14}" fill="none" stroke="{TEXT}" stroke-width="1.4" stroke-dasharray="1.5 6" stroke-linecap="round" opacity="0.55"/>')
add(f'<circle cx="{mx}" cy="{my}" r="{mr}" fill="url(#moon)"/>')
add(f'<clipPath id="moonclip"><circle cx="{mx}" cy="{my}" r="{mr}"/></clipPath><g clip-path="url(#moonclip)" fill="#4a3f63" opacity="0.4">')
for dx, dy, r in [(-12, -8, 7), (6, -16, 4.5), (-2, 10, 9), (14, 4, 5), (-18, 12, 4)]:
    add(f'<circle cx="{mx + dx}" cy="{my + dy}" r="{r}"/>')
add('</g>')
add(f'<path d="M{mx - mr - 14},{my - 8} l-22,-14 h-34" fill="none" stroke="{TEXT_2}" stroke-width="1.2" opacity="0.7"/>')
add(text(mx - mr - 38, my - 42, 'Luna', 15, TEXT, 'end', opacity=0.9))
add(text(mx - mr - 38, my - 28, 'ROCKY · UNCLAIMED', 9, TEXT_2, 'end', spacing=1))


# the Orbiter 8 class hull, from the game's own ship designs (nose up, about 4600 units across)
_designs = (Path(__file__).parents[2] / 'sdk/src/ship-designs.js').read_text()
_o8 = _designs[_designs.index('orbiter8: {'):_designs.index('polygon: {')]
SHIP_TRANSFORM = re.search(r"transform: '([^']+)'", _o8).group(1)
SHIP_D = re.search(r"d: '([^']+)'", _o8).group(1)
SHIP_ENGINES = [[int(n) for n in m.split(',')] for m in re.findall(r"\[\s*(-?\d+, -?\d+, \d+, \d+)\s*\]", _o8)]


def ship(x, y, heading, across, fill):
    """An Orbiter 8 ship `across` pixels wide, its nose turned `heading` degrees clockwise from up, engines lit."""
    k = across / 4600
    flames = ''.join(f'<rect x="{ex}" y="{ey}" width="{ew}" height="{eh * 0.45:.0f}" rx="200" fill="url(#engine)"/>'
                     for ex, ey, ew, eh in SHIP_ENGINES)
    return (f'<g transform="translate({x} {y}) rotate({heading}) scale({k:.5f})">{flames}'
            f'<path transform="{SHIP_TRANSFORM}" d="{SHIP_D}" fill="{fill}"/></g>')


def flight(path, dur, begin, sizes, color, fly=1.0):
    """A ship flying `path` once every `dur` seconds, growing or shrinking between `sizes` (pixels across).
    With fly < 1 it is in view for that share of the time and gone for the rest."""
    timing = f'dur="{dur}s" begin="{begin}s" repeatCount="indefinite"'
    if fly < 1:
        keys = f'keyTimes="0;{fly};1" calcMode="linear"'
        motion = f'<animateMotion path="{path}" rotate="auto" keyPoints="0;1;1" {keys} {timing}/>'
        fade = (f'<animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;{fly * 0.08:.3f};{fly * 0.9:.3f};{fly};1" {timing}/>')
        scale = f'<animateTransform attributeName="transform" type="scale" values="{sizes[0]};{sizes[1]};{sizes[1]}" {keys} {timing}/>'
        start = ' opacity="0"'
    else:
        motion = f'<animateMotion path="{path}" rotate="auto" {timing}/>'
        fade, start = '', ''
        scale = f'<animateTransform attributeName="transform" type="scale" values="{sizes[0]};{sizes[1]}" {timing}/>'
    return f'<g color="{color}"{start}>{motion}{fade}<g transform="scale({sizes[0]})">{scale}<use href="#o8ship"/></g></g>'


if TITLE:
    # one hull to reuse, nose along +x for animateMotion's rotate="auto", one unit across
    flames = ''.join(f'<rect x="{ex}" y="{ey}" width="{ew}" height="{eh * 0.3:.0f}" rx="200" fill="url(#engine)"/>' for ex, ey, ew, eh in SHIP_ENGINES)
    add(f'<defs><g id="o8ship"><g transform="rotate(90) scale({1 / 4600:.7f})"><g class="plume">{flames}</g>'
        f'<path transform="{SHIP_TRANSFORM}" d="{SHIP_D}" fill="currentColor"/></g></g></defs>')
    # far traffic, which the planet hides when it dips below the horizon
    for i, (size, col) in enumerate([(14, '#f4eefc'), (11, '#c9b8e6'), (12, '#f4eefc')]):
        add(flight(f'M1720,{430 + i * 14} C1300,{330 + i * 10} 800,{520 - i * 12} 220,{350 + i * 16}', 95, -30 - i * 2.4, (size, size), col))
    add(flight('M220,300 C600,255 1100,360 1720,285', 130, -70, (8, 8), '#c9b8e6'))
    add(flight('M230,520 C420,380 560,300 760,262', 80, -10, (10, 5), '#f4eefc'))
    # you, in yellow, holding in a parking orbit: the dashed line is your route
    loop = 'M330,440 a150,56 0 1 1 300,0 a150,56 0 1 1 -300,0'
    add('<g transform="rotate(-12 480 440)">')
    add(f'<path d="{loop}" fill="none" stroke="{YELLOW_LIGHT}" stroke-width="1.6" stroke-dasharray="2 8" stroke-linecap="round" opacity="0.6"/>')
    add(flight(loop, 52, -8, (28, 28), YELLOW))
    add(f'<g><animateMotion path="{loop}" dur="52s" begin="-8s" repeatCount="indefinite"/><g transform="rotate(12)">'
        f'<circle r="21" fill="none" stroke="{YELLOW}" stroke-width="1.2" opacity="0.6"/>{text(28, -8, "You", 13, YELLOW_LIGHT)}</g></g>')
    add('</g>')
else:
    # you, in yellow, coming in; two others leaving
    add(f'<path d="M330,585 Q470,470 596,449" fill="none" stroke="{YELLOW_LIGHT}" stroke-width="1.6" stroke-dasharray="2 8" stroke-linecap="round" opacity="0.7"/>')
    add(ship(608, 447, 76, 30, YELLOW))
    add(f'<circle cx="608" cy="447" r="22" fill="none" stroke="{YELLOW}" stroke-width="1.2" opacity="0.6"/>')
    add(text(638, 440, 'You', 13, YELLOW_LIGHT))
    add(ship(1452, 382, 62, 22, '#f4eefc'))
    add(ship(1496, 408, 62, 17, '#c9b8e6'))

# the planet
add(f'<circle cx="{PCX}" cy="{PCY}" r="{PR + 5}" fill="none" stroke="#7fc4ff" stroke-width="22" opacity="0.75" filter="url(#blur10)"/>')
add(f'<circle cx="{PCX}" cy="{PCY}" r="{PR}" fill="url(#ocean)"/>')
add('<g clip-path="url(#planet)">')


def mass(cx, depth, size, fill, opacity, pills):
    """A landmass or cloud bank: stacked pills, flatter and smaller toward the horizon."""
    h = 3 + depth * 0.105
    g = [f'<g fill="{fill}" opacity="{opacity}">']
    y = limb(cx) + depth - pills * h * 0.4
    x = cx
    for _ in range(pills):
        w = size * rnd.uniform(0.45, 1.0) * (0.55 + depth / 170)
        x += rnd.uniform(-0.25, 0.25) * size
        g.append(f'<rect x="{x - w / 2:.0f}" y="{y:.1f}" width="{w:.0f}" height="{h:.1f}" rx="{h / 2:.1f}"/>')
        y += h * 0.8
    g.append('</g>')
    return ''.join(g)


GREEN, SAND, RUST = '#5fd27e', '#e8c28a', '#d98a5a'
lands = [(980, 118, 330, SAND, 7), (900, 150, 300, RUST, 5), (1120, 150, 260, GREEN, 5), (790, 96, 230, GREEN, 5),
         (1010, 70, 240, SAND, 4), (430, 120, 260, GREEN, 6), (360, 60, 170, GREEN, 4), (560, 42, 150, GREEN, 3),
         (1400, 96, 270, GREEN, 6), (1540, 48, 170, SAND, 4), (1290, 40, 150, GREEN, 3), (1560, 150, 220, GREEN, 4),
         (700, 30, 120, GREEN, 3), (1130, 26, 110, GREEN, 2), (300, 150, 200, SAND, 4)]
if TITLE:
    # The marks repeat every TURN degrees round the planet, so turning by one TURN loops without a seam.
    TURN = 10
    half = PR * math.sin(math.radians(TURN / 2))
    land = ''.join(mass(PCX + ((cx - PCX + half) % (2 * half)) - half, d, size, fill, 0.8, pills) for cx, d, size, fill, pills in lands)
    clouds = ''
    for _ in range(44):
        d = rnd.choice([rnd.uniform(8, 40), rnd.uniform(8, 40), rnd.uniform(40, 120), rnd.uniform(40, 185)])
        deep = d > 90
        clouds += mass(rnd.uniform(PCX - half, PCX + half), d, rnd.uniform(60, 110 if deep else 170), '#ffffff',
                       round(rnd.uniform(0.3, 0.5) if deep else rnd.uniform(0.5, 0.85), 2), rnd.randint(1, 2 if deep else 3))
    add(f'<defs><g id="land">{land}</g><g id="clouds">{clouds}</g></defs>')
    for gid, dur in (('land', 640), ('clouds', 400)):
        uses = ''.join(f'<use href="#{gid}" transform="rotate({k * TURN} {PCX} {PCY})"/>' for k in (-1, 0, 1, 2))
        add(f'<g>{uses}<animateTransform attributeName="transform" type="rotate" from="0 {PCX} {PCY}" to="{-TURN} {PCX} {PCY}" dur="{dur}s" repeatCount="indefinite"/></g>')
else:
    for cx, d, size, fill, pills in lands:
        add(mass(cx, d, size, fill, 0.8, pills))
    for _ in range(46):  # clouds
        cx = rnd.uniform(WX - 40, WX + WW + 40)
        d = rnd.choice([rnd.uniform(8, 40), rnd.uniform(8, 40), rnd.uniform(40, 120), rnd.uniform(40, 185)])
        deep = d > 90
        add(mass(cx, d, rnd.uniform(60, 110 if deep else 170), '#ffffff', round(rnd.uniform(0.3, 0.5) if deep else rnd.uniform(0.5, 0.85), 2),
                 rnd.randint(1, 2 if deep else 3)))
add(f'<rect x="{WX}" y="590" width="{WW}" height="220" fill="url(#sunlit)"/>')
# the terminator's shade toward the sill, in the game's purple
add(f'<rect x="{WX}" y="700" width="{WW}" height="110" fill="#1c0f4a" opacity="0.15"/>')
add('</g>')
add(f'<circle cx="{PCX}" cy="{PCY}" r="{PR}" fill="none" stroke="#eafaff" stroke-width="2.2" opacity="0.95"/>')
if TITLE:
    # near traffic, in front of the planet: one leaving from under the deck, one coming in to dock, one passing
    add(flight('M900,850 C780,640 560,470 318,292', 34, -4, (90, 4), '#f4eefc', fly=0.72))
    add(flight('M1262,268 C1300,400 1340,560 1590,870', 41, -19, (4, 110), '#e6dcf5', fly=0.7))
    add(flight('M200,742 C600,700 1300,724 1720,664', 64, -22, (34, 34), '#c9b8e6'))
    add('<path class="meteor" d="M0,0 l-90,34" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" fill="none"/>')
add('</g>')  # window clip
if TITLE:
    # the logo, on the glass of the middle pane, under the star
    logo = (Path(__file__).parents[2] / 'orbiter-client/src/components/assets/Orbiter8Logo.svg.vue').read_text()
    logo = logo[logo.index('<g id="orbiter8logo">'):logo.index('</svg>')]
    add(f'<g class="logo" transform="translate(722 388) scale({470 / 1253:.4f})">{logo}</g>')

if FRAME:  # no view and no logo: the title scene and the game's logo go there
    del out[view_from:]
    sx = 602  # the title scene's sun, through the glass

# glass sheen and the frame
add(f'<path d="M{WX + 120},{WY} L{WX + 420},{WY} L{WX + 60},{SILL} L{WX},{SILL} L{WX},{WY + 320}Z" fill="#fff" opacity="0.025" clip-path="url(#win)"/>')
add(f'<rect x="{WX}" y="{WY}" width="{WW}" height="{WH}" rx="{WR}" fill="none" stroke="#06050e" stroke-width="16"/>')
add(f'<rect x="{WX + 8}" y="{WY + 8}" width="{WW - 16}" height="{WH - 16}" rx="{WR - 8}" fill="none" stroke="{BRAND_300}" stroke-width="1.5" opacity="0.45"/>')
add(f'<rect x="{WX - 9}" y="{WY - 9}" width="{WW + 18}" height="{WH + 18}" rx="{WR + 9}" fill="none" stroke="{BORDER_STRONG}" stroke-width="1.5" opacity="0.5"/>')
for x in (() if FRAME else (703, 1205)):  # mullions (the frame is one solid pane)
    add(f'<rect x="{x}" y="270" width="6" height="{SILL - 262}" fill="#06050e"/>')
    add(f'<rect x="{x + 6}" y="270" width="1.2" height="{SILL - 270}" fill="{BRAND_300}" opacity="0.35"/>')

# ---------------------------------------------------------------- the floor
add(f'<rect x="0" y="{SILL}" width="{W}" height="{H - SILL}" fill="url(#floor)"/>')
add(f'<path d="M{WX},{SILL} L{WX + WW},{SILL} L{W + 260},{H} L-260,{H}Z" fill="url(#spill)"/>')
add(f'<ellipse cx="{sx}" cy="{SILL + 40}" rx="210" ry="70" fill="#b9bfff" opacity="0.28" filter="url(#blur24)"/>')
# tiles: lines to a vanishing point, and rows that widen toward us
VPX, VPY = 960, 640
for i in range(-22, 23):
    x2 = VPX + i * 150
    t = (SILL - VPY) / (H - VPY)
    x1 = VPX + (x2 - VPX) * t
    add(f'<line x1="{x1:.0f}" y1="{SILL}" x2="{x2}" y2="{H}" stroke="{BRAND_300}" stroke-width="1" opacity="0.05"/>')
y, step = SILL + 10, 12
while y < H:
    add(f'<line x1="0" y1="{y:.0f}" x2="{W}" y2="{y:.0f}" stroke="{BRAND_300}" stroke-width="1" opacity="0.045"/>')
    y += step
    step *= 1.32
for x in (() if FRAME else (706, 1208)):  # the mullions' shadows
    x2 = VPX + (x - VPX) * 3.2
    add(f'<path d="M{x - 3},{SILL} L{x + 3},{SILL} L{x2 + 26},930 L{x2 - 26},930Z" fill="#05040b" opacity="0.5"/>')
add(f'<rect x="{WX + 30}" y="{SILL - 1}" width="{WW - 60}" height="2.5" fill="#dfe3ff" opacity="0.8"/>')
add(f'<rect x="{WX + 30}" y="{SILL - 4}" width="{WW - 60}" height="10" fill="#9aa0ff" opacity="0.5" filter="url(#blur4)"/>')


# ---------------------------------------------------------------- screens
def panel(x, y, w, h, fill='url(#screen)', rx=10, glow=BRAND_400):
    return (f'<rect x="{x - 6}" y="{y - 6}" width="{w + 12}" height="{h + 12}" rx="{rx + 6}" fill="{glow}" opacity="0.35" filter="url(#blur10)"/>'
            f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{BRAND_300}" stroke-opacity="0.55" stroke-width="1.5"/>')


def clip(cid, x, y, w, h, rx=10):
    return f'<clipPath id="{cid}"><rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}"/></clipPath>'


SY, SH = 162, 114
# 1: the sign
add(panel(307, SY, 233, SH, 'url(#sign)'))
add(text(423.5, 190, 'OBSERVATION DECK', 17, TEXT, 'middle', 700, spacing=1))
add(text(423.5, 208, 'I.S.S. · Sol · Earth orbit', 12, TEXT, 'middle', opacity=0.85))
add(f'<line x1="330" y1="218" x2="517" y2="218" stroke="{TEXT}" opacity="0.3"/>')
add(text(423.5, 236, 'Please keep communicators', 12, TEXT, 'middle', 500))
add(text(423.5, 252, 'quiet near the glass.', 12, TEXT, 'middle', 500))
add(text(423.5, 268, '— Minerva', 10, TEXT, 'middle', opacity=0.7))

# 2: the system map
add(panel(557, SY, 235, SH))  # in the title deck, the network's status covers it on wide screens
add(clip('s2', 557, SY, 235, SH))
add('<g clip-path="url(#s2)">')
cx, cy = 690, 222
add(f'<circle cx="{cx}" cy="{cy}" r="60" fill="#fff1c4" opacity="0.10" filter="url(#blur10)"/>')
for i, r in enumerate([14, 26, 38, 52, 68, 86, 106]):
    add(f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="{BRAND_300}" stroke-width="1" stroke-dasharray="2 4" opacity="0.5"/>')
    a = rnd.uniform(0, 6.28) if i != 2 else 3.7
    px, py = cx + r * math.cos(a), cy + r * math.sin(a)
    col = ['#9a8fb2', '#e5823e', '#2f7fd9', '#a5583c', '#e58fb5', '#ffe4c4', '#9adfff'][i]
    dot = f'<circle cx="{px:.1f}" cy="{py:.1f}" r="{[2.5, 3, 3.6, 3, 6, 5, 4][i]}" fill="{col}"/>'
    if i == 2:
        dot += f'<circle cx="{px:.1f}" cy="{py:.1f}" r="8" fill="none" stroke="{YELLOW}" stroke-width="1.4"/>'
    if TITLE:  # the planets go round
        dot = (f'<g>{dot}<animateTransform attributeName="transform" type="rotate" from="0 {cx} {cy}" to="-360 {cx} {cy}" '
               f'dur="{24 * (i + 1) ** 1.5:.0f}s" repeatCount="indefinite"/></g>')
    add(dot)
add(f'<circle cx="{cx}" cy="{cy}" r="5.5" fill="#fff1c4"/>')
add('</g>')
add(text(569, 180, 'STAR SYSTEM 0', 8, TEXT_2, spacing=1))
add(text(569, 197, 'Sol', 16, TEXT, weight=500))

# 3: the galaxy, in hexes
add(panel(1117, SY, 235, SH))
add(clip('s3', 1117, SY, 235, SH))
add('<g clip-path="url(#s3)">')
HR = 11


def hexc(col, row):
    return 1117 + 4 + col * HR * 1.732 + (row % 2) * HR * 0.866, SY + 6 + row * HR * 1.5


def hexpath(x, y, r=HR):
    pts = [(x + r * math.sin(math.radians(a)), y - r * math.cos(math.radians(a))) for a in range(0, 360, 60)]
    return 'M' + ' L'.join(f'{px:.1f},{py:.1f}' for px, py in pts) + 'Z'


route = [(2, 5), (3, 4), (4, 4), (5, 3), (6, 3), (7, 2)]
for row in range(8):
    for col in range(13):
        x, y = hexc(col, row)
        visited = (col, row) in route
        add(f'<path d="{hexpath(x, y)}" fill="{YELLOW if visited else "#2a1a4a"}" fill-opacity="{0.14 if visited else 0.5}" stroke="#4a3f75" stroke-width="1"/>')
        if visited or rnd.random() < 0.34:
            c = rnd.choice(['#9db4ff', '#fff1c4', '#ffd2a1', '#ffb08a', '#cad7ff'])
            add(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{rnd.choice([1.6, 2, 2.6])}" fill="{c}"/>')
pts = ' '.join(f'{hexc(c, r)[0]:.1f},{hexc(c, r)[1]:.1f}' for c, r in route)
add(f'<polyline class="route" points="{pts}" fill="none" stroke="{YELLOW_LIGHT}" stroke-width="1.6" stroke-dasharray="3 3"/>')
x, y = hexc(*route[0])
add(f'<circle class="here" cx="{x:.1f}" cy="{y:.1f}" r="5" fill="none" stroke="{YELLOW}" stroke-width="1.6"/>')
x, y = hexc(10, 5)
add(f'<path d="{hexpath(x, y)}" fill="{PINK_LIGHT}" fill-opacity="0.2" stroke="{PINK_LIGHT}" stroke-width="1.4"/>')
add('</g>')

# 4: the market
add(panel(1367, SY, 235, SH))
add(text(1381, 181, 'SPACE STATION · MARKET', 8, TEXT_2, spacing=1))
add(f'<line x1="1381" y1="188" x2="1588" y2="188" stroke="{BORDER_STRONG}"/>')
rows = [('MET', '↑119¢', 'RAR', '↑259¢'), ('HE3', '↑197¢', 'ORG', '↓56¢'), ('SIL', '↑88¢', 'EQP', '↓190¢'), ('ELC', '↓247¢', 'ICE', '↑42¢')]
for i, (a, pa, b, pb) in enumerate(rows):
    y = 207 + i * 19
    for code, price, x in ((a, pa, 1381), (b, pb, 1490)):
        add(text(x, y, code, 13, GOODS[code], weight=700))
        add(text(x + 96, y, price, 13, YELLOW_LIGHT if price[0] == '↑' else TEXT_2, 'end', cls='price'))
# cables up to the ceiling
for x in (330, 517, 580, 769, 1140, 1329, 1390, 1579):
    add(f'<rect x="{x}" y="118" width="2" height="{SY - 118}" fill="{BORDER}" opacity="0.7"/>')

# ---------------------------------------------------------------- wall consoles
LINE = '#8f9cff'
# left, upper: an approach plot
add('<g id="con-left">')
consoles_from = len(out)
add(panel(-20, 237, 260, 260))
add(clip('l1', -20, 237, 260, 260))
add('<g clip-path="url(#l1)" fill="none">')
for rx, ry in [(150, 62), (110, 44), (60, 80)]:
    add(f'<ellipse cx="0" cy="356" rx="{rx}" ry="{ry}" stroke="{GOODS["ICE"]}" stroke-width="1.5" opacity="0.75"/>')
add(f'<path d="M-10,356 H240" stroke="{LINE}" stroke-dasharray="6 5" opacity="0.7"/>')
add(f'<path d="M130,356 L226,292 A116,116 0 0 1 226,420Z" fill="{GOODS["ORG"]}" fill-opacity="0.12" stroke="{GOODS["ORG"]}" stroke-width="1.2"/>')
add(f'<path d="M130,356 L218,297" stroke="{TEXT}" stroke-width="3"/><path d="M130,356 L214,414" stroke="{TEXT}" stroke-width="3"/>')
add(f'<circle cx="52" cy="290" r="3" fill="{GOODS["ORG"]}"/><path d="M176,424 l6,-10 l6,10Z" fill="{YELLOW}"/>')
add('</g>')
add(text(178, 361, '−0.01', 15, TEXT, weight=500))
for i, lab in enumerate(['RANGE', 'BEARING', 'DRIFT', 'CLOSING']):
    add(text(52 + i * 46, 252, lab, 6.5, GOODS['HE3'], spacing=0.5))
    add(text(52 + i * 46, 263, f'{rnd.uniform(0, 9):.2f}', 7.5, TEXT_2))
add(f'<rect x="56" y="436" width="172" height="48" rx="5" fill="{SURFACE_2}" opacity="0.8" stroke="{BORDER_STRONG}"/>')
for i in range(3):
    add(text(150, 450 + i * 12, f'CAD{i + 1}', 7, TEXT_3))
    add(text(205, 450 + i * 12, f'{rnd.randint(2, 300)}', 7, TEXT_2, 'end'))
    add(f'<rect x="64" y="{445 + i * 12}" width="{rnd.randint(30, 70)}" height="5" rx="2.5" fill="{GOODS["HE3"]}" opacity="0.8"/>')
add(f'<rect x="222" y="456" width="3" height="22" fill="{GOODS["ELC"]}"/>')

# left, lower: spectra, switches, a gauge
add(panel(-20, 530, 258, 256))
add(clip('l2', -20, 530, 258, 256))
add('<g clip-path="url(#l2)">')


def spikes(x0, x1, base, height, n):
    pts = [f'{x0},{base}']
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        pts.append(f'{x:.1f},{base - height * (0.15 + 0.85 * rnd.random() ** 2):.1f}')
    pts.append(f'{x1},{base}')
    return ' '.join(pts)


add(f'<polygon points="{spikes(0, 92, 588, 50, 30)}" fill="{GOODS["EQP"]}" opacity="0.85"/>')
add(f'<polygon points="{spikes(0, 92, 588, 30, 24)}" fill="{YELLOW_LIGHT}" opacity="0.7"/>')
for i, lab in enumerate(['PWR', 'SCAN', 'JUMP', 'DOCK', 'YARD', 'ARMS']):
    x, y = 100 + (i % 3) * 37, 538 + (i // 3) * 28
    on = i in (1, 3)
    add(f'<rect x="{x}" y="{y}" width="32" height="23" rx="5" fill="{BRAND_500 if on else SURFACE_3}" stroke="{BRAND_300}" stroke-opacity="0.6"/>')
    add(text(x + 16, y + 15, lab, 7.5, TEXT, 'middle', 700))
add(text(100, 603, 'VELOCITY RATE', 7, TEXT_2, spacing=0.8))
# a fan of field lines
for i in range(14):
    yy = 612 + i * 4
    c = [GOODS['ELC'], GOODS['ICE'], GOODS['HE3'], BRAND_300][i % 4]
    add(f'<path d="M0,{yy} C30,{yy - 6} 50,{640 - i} 86,{626 + i * 1.5}" fill="none" stroke="{c}" stroke-width="1" opacity="0.8"/>')
pts = ' '.join(f'{100 + i * 2.6:.1f},{650 - 26 * abs(math.sin(i * 0.55)) * rnd.uniform(0.4, 1):.1f}' for i in range(46))
add(f'<polyline points="{pts}" fill="none" stroke="{GOODS["ICE"]}" stroke-width="1.4"/>')
add(f'<rect x="0" y="668" width="130" height="10" fill="{TEXT}" opacity="0.9"/>')
add(text(140, 677, 'WAVE ACTIVE', 7, TEXT, weight=700))
for i, c in enumerate([GOODS['ELC'], YELLOW_LIGHT, GOODS['EQP'], GOODS['HE3']]):
    y = 700 + i * 16
    add(text(6, y + 4, ['MAX', 'MIN', 'AVG', 'NOW'][i], 6.5, c, weight=700))
    pts = ' '.join(f'{54 + j * 4:.0f},{y - 6 * math.sin(j * 0.5 + i) * rnd.uniform(0.3, 1):.1f}' for j in range(18))
    add(f'<polyline points="{pts}" fill="none" stroke="{c}" stroke-width="1.6"/>')
add(f'<path d="M140,752 A36,36 0 0 1 212,752Z" fill="url(#gauge)"/>')
for r in (12, 24):
    add(f'<path d="M{176 - r},752 A{r},{r} 0 0 1 {176 + r},752" fill="none" stroke="#0b0916" stroke-opacity="0.35"/>')
add(f'<path d="M176,752 L198,726" stroke="{TEXT}" stroke-width="1.5"/>')
add(f'<rect x="4" y="764" width="34" height="12" rx="6" fill="{BRAND_500}"/><rect x="44" y="764" width="34" height="12" rx="6" fill="{SURFACE_3}" stroke="{BRAND_300}" stroke-opacity="0.5"/>')
add('</g>')

# right, upper: the horizon
add('</g><g id="con-right">')
add(panel(1690, 240, 250, 252))
add(clip('r1', 1690, 240, 250, 252))
add('<g clip-path="url(#r1)">')
add(f'<rect x="1690" y="240" width="250" height="14" fill="{TEXT}" opacity="0.92"/>')
for i, lab in enumerate(['VIEW', 'PROTO', 'ATTITUDE']):
    y = 259 + i * 12
    add(f'<rect x="1696" y="{y}" width="40" height="9" rx="2" fill="{BRAND_500}"/>')
    add(text(1716, y + 7, lab, 6, TEXT, 'middle', 700))
    add(f'<rect x="1744" y="{y}" width="136" height="9" rx="2" fill="{SURFACE_3}"/>')
    add(f'<rect x="1748" y="{y + 3}" width="{rnd.randint(50, 120)}" height="3" rx="1.5" fill="{TEXT_2}" opacity="0.8"/>')
add(f'<path d="M1690,392 Q1790,360 1890,378 L1890,424 L1690,424Z" fill="{GOODS["HE3"]}" opacity="0.75"/>')
add(f'<path d="M1690,392 Q1790,360 1890,378" fill="none" stroke="{GOODS["ICE"]}" stroke-width="2"/>')
add(f'<line x1="1757" y1="300" x2="1757" y2="424" stroke="{PINK_LIGHT}" stroke-width="1"/><circle cx="1757" cy="316" r="7" fill="none" stroke="{PINK_LIGHT}"/>')
add(f'<rect x="1782" y="352" width="98" height="46" fill="none" stroke="{TEXT_2}" stroke-opacity="0.5"/>')
for x, y, up in [(1800, 304, False), (1850, 304, False), (1708, 362, True), (1750, 362, True), (1806, 362, True)]:
    d = 'l5,-7 l5,7Z' if up else 'l5,7 l5,-7Z'
    add(f'<path d="M{x},{y} {d}" fill="{GOODS["ORG"]}"/><path d="M{x + 12},{y} {d}" fill="{GOODS["ORG"]}"/>')
for r in range(4):
    for c in range(4):
        add(text(1698 + c * 48, 446 + r * 11, ['ATT', 'ROLL', 'PITCH', 'YAW'][c] if r == 0 else f'{rnd.uniform(0, 60):.1f}',
                 6.5, GOODS['HE3'] if r == 0 else TEXT_2))
add(f'<rect x="1890" y="240" width="60" height="252" fill="{SURFACE_1}"/>')
for i in range(5):
    add(f'<rect x="1898" y="{262 + i * 44}" width="30" height="34" fill="{[GOODS["EQP"], YELLOW_LIGHT, GOODS["ORG"], GOODS["ELC"], GOODS["HE3"]][i]}" opacity="0.8"/>')
add('</g>')

# right, lower: the hold's manifest and a waveform
add(panel(1694, 530, 250, 256))
add(clip('r2', 1694, 530, 250, 256))
add('<g clip-path="url(#r2)">')
for i, code in enumerate(['ORG', 'ELC', 'EQP', 'MET', 'HE3', 'ICE', 'RAR']):
    y = 534 + i * 30
    add(f'<rect x="1699" y="{y}" width="30" height="25" rx="6" fill="{GOODS[code]}"/>')
    add(text(1714, y + 16, code, 9, '#0b0916', 'middle', 700))
add(f'<rect x="1736" y="538" width="118" height="48" rx="4" fill="{SURFACE_2}" stroke="{BORDER_STRONG}"/>')
for r in range(5):
    add(f'<rect x="1742" y="{545 + r * 8}" width="{rnd.randint(40, 104)}" height="3" rx="1.5" fill="{[GOODS["HE3"], TEXT_2, YELLOW_LIGHT][r % 3]}" opacity="0.8"/>')
pts = ' '.join(f'{1862 + i * 1.6:.1f},{575 + 30 * math.sin(i * 0.9) * math.exp(-((i - 20) / 11) ** 2) * rnd.uniform(0.5, 1.2):.1f}' for i in range(40))
add(f'<polyline points="{pts}" fill="none" stroke="{TEXT}" stroke-width="1.2"/>')
for i, lab in enumerate(['Completed', 'NAV 004', 'Awaiting command', 'NAV 005']):
    y = 596 + i * 13
    add(f'<rect x="1736" y="{y}" width="184" height="11" rx="2" fill="{SURFACE_3 if i % 2 else SURFACE_2}"/>')
    add(text(1741, y + 8, lab, 6.5, TEXT_2 if i % 2 == 0 else GOODS['ICE']))
for k in range(9):  # a rolling mesh
    pts = ' '.join(f'{1736 + i * 6:.0f},{700 + k * 7 + 22 * math.sin(i * 0.33 + k * 0.5) * math.cos(i * 0.11 - k * 0.3):.1f}' for i in range(34))
    add(f'<polyline points="{pts}" fill="none" stroke="{[GOODS["ICE"], GOODS["HE3"], BRAND_300][k % 3]}" stroke-width="1" opacity="0.85"/>')
add('</g>')
add('</g>')
if TITLE:  # their traces run
    for i in range(consoles_from, len(out)):
        out[i] = out[i].replace('<polyline ', '<polyline class="wave" ')
# the consoles' light on the floor
for x, w in ((0, 240), (1690, 230)):
    add(f'<rect x="{x}" y="{SILL - 6}" width="{w}" height="70" fill="{BRAND_400}" opacity="0.22" filter="url(#blur24)"/>')


# ---------------------------------------------------------------- people
def figure(pose='stand', flip=False):
    """A crew silhouette 100 units tall, feet at the origin, seen from behind."""
    g = [f'<g fill="{INK}" stroke="{INK}" stroke-linecap="round" stroke-linejoin="round"{" transform=\"scale(-1 1)\"" if flip else ""}>']
    g.append('<circle cx="0" cy="-91" r="7.6" stroke="none"/>')
    g.append('<rect x="-3" y="-85" width="6" height="8" stroke="none"/>')
    g.append('<rect x="-10.5" y="-81" width="21" height="39" rx="7" stroke="none"/>')
    if pose == 'walk':
        g.append('<path d="M-3,-46 L-15,-4 M3,-46 L13,-24 L15,-4" fill="none" stroke-width="8.6"/>')
        g.append('<path d="M-17,-2 h7 M13,-2 h8" fill="none" stroke-width="4.5"/>')
        g.append('<path d="M-10,-76 L-17,-50 M10,-76 L16,-58 L20,-47" fill="none" stroke-width="6"/>')
    else:
        g.append('<path d="M-5,-46 L-6,-4 M5,-46 L6,-4" fill="none" stroke-width="8.6"/>')
        g.append('<path d="M-8,-2 h4 M4,-2 h5" fill="none" stroke-width="4.5"/>')
        if pose == 'tablet':
            g.append('<path d="M-11,-76 L-13,-48 M11,-76 L15,-60 L26,-65" fill="none" stroke-width="6"/>')
            g.append('<path d="M22,-70 L36,-76" fill="none" stroke-width="2.6"/>')
        else:
            g.append('<path d="M-11,-76 L-13,-46 M11,-76 L13,-46" fill="none" stroke-width="6"/>')
    g.append('</g>')
    return ''.join(g)


people = [(766, 823, 108, 'tablet', False), (899, 821, 103, 'stand', False), (938, 821, 98, 'stand', True),
          (1232, 886, 172, 'walk', False), (147, 802, 82, 'stand', False), (181, 802, 86, 'stand', True),
          (1712, 804, 84, 'stand', False)]
if TITLE:
    people = [p for p in people if p[3] != 'walk']  # the walker walks, below
people = [(x, y + DROP, h, pose, flip) for x, y, h, pose, flip in people]
add('<g clip-path="url(#near-floor)">')
SWAY = {938: 'sway', 147: 'sway late'} if FRAME else {}  # by the glass: a slow shift of weight, feet planted


def crew(x, pose, flip):
    body = figure(pose, flip)
    return f'<g class="{SWAY[x]}">{body}</g>' if x in SWAY else body


for x, y, h, pose, flip in people:  # reflections in the polished floor, stretched toward us
    s = h / 100
    add(f'<g transform="translate({x if FRAME else round(x + (x - 960) * 0.03)} {y}) scale({s} {-s * 1.25})" opacity="0.42">{crew(x, pose, flip)}</g>')
add('</g>')
for x, y, h, pose, flip in people:
    s = h / 100
    if not FRAME:
        add(f'<ellipse cx="{x}" cy="{y}" rx="{16 * s:.0f}" ry="{3.5 * s:.1f}" fill="{INK}" opacity="0.8"/>')
    add(f'<g transform="translate({x} {y}) scale({s})"{' filter="url(#rim)"' if FRAME else ''}>{crew(x, pose, flip)}</g>')
# the tablet's glow
add(f'<path{' class="tablet"' if FRAME else ''} d="M790,{747 + DROP} L805,{740 + DROP}" stroke="{BRAND_300}" stroke-width="2" stroke-linecap="round" opacity="0.9"/>')

if TITLE and not FRAME:
    # someone crossing the deck: two poses, swapped on each step
    s = 1.72
    add('<g class="walker">')
    for step, flip in (('step-a', False), ('step-b', True)):
        add(f'<g class="{step}"><g clip-path="url(#near-floor)"><g transform="translate(0 886) scale({s} {-s * 1.25})" opacity="0.42">{figure("walk", flip)}</g></g>'
            f'<ellipse cx="0" cy="886" rx="{16 * s:.0f}" ry="{3.5 * s:.1f}" fill="{INK}" opacity="0.8"/>'
            f'<g transform="translate(0 886) scale({s})">{figure("walk", flip)}</g></g>')
    add('</g>')

# ---------------------------------------------------------------- the lit strip in the floor
add(f'<rect x="0" y="{STRIP}" width="{W}" height="56" fill="#030207"/>')
add(f'<rect x="0" y="{STRIP - 1}" width="{W}" height="1.5" fill="{BRAND_300}" opacity="0.18"/>')
add(f'<rect x="0" y="{STRIP + 56}" width="{W}" height="1.5" fill="{BRAND_300}" opacity="0.10"/>')
for i in range(9):
    x = 147 + i * 203.25
    rot = -(x - 960) / 813 * 40
    if TITLE and not FRAME and i == 4:
        continue  # the main button sits here
    if FRAME and i in (1, 2, 4, 6, 7):
        continue  # the title's parts sit here: the network's pill, Minerva's console, the Settings and Network gems
    add(f'<g class="lamp" style="animation-delay:{i * 0.4:.1f}s"><g transform="translate({x:.0f} {STRIP + 28}) rotate({rot:.1f})">'
        f'<rect x="-12" y="-22" width="24" height="44" rx="12" fill="{GOODS["HE3"]}" opacity="0.75" filter="url(#blur10)"/>'
        f'<rect x="-4.5" y="-15" width="9" height="30" rx="4.5" fill="#dfe6ff"/>'
        f'<rect x="-2" y="-11" width="4" height="22" rx="2" fill="#ffffff"/></g></g>')
    add(f'<ellipse cx="{x:.0f}" cy="{STRIP + 72}" rx="34" ry="10" fill="{GOODS["HE3"]}" opacity="0.16" filter="url(#blur10)"/>')

add(f'<rect width="{W}" height="{H}" fill="url(#vignette)"/>')
add('</svg>')

svg = '\n'.join(out) + '\n'
if FRAME:
    target = Path(__file__).parents[2] / 'orbiter-client/src/assets/art/observation-deck-frame.svg'
    svg = svg.replace('<defs>', '''<style>
  .wave { stroke-dasharray: 46 6; animation: scan 3.2s linear infinite; }
  @keyframes scan { to { stroke-dashoffset: -52; } }
  .route { animation: march 1.2s linear infinite; }
  @keyframes march { to { stroke-dashoffset: -6; } }
  .here { transform-box: fill-box; transform-origin: center; animation: ping 2.4s ease-out infinite; }
  @keyframes ping { 0% { transform: scale(0.8); opacity: 1; } 100% { transform: scale(2); opacity: 0; } }
  .lamp { animation: lamp 3.6s ease-in-out infinite; }
  @keyframes lamp { 0%, 100% { opacity: 0.55; } 12% { opacity: 1; } 40% { opacity: 0.55; } }
  .sway { transform-origin: 0 0; animation: sway 13s ease-in-out infinite; }
  .sway.late { animation-duration: 17s; animation-delay: -6s; }
  @keyframes sway { 0%, 30%, 100% { transform: rotate(0deg); } 45%, 80% { transform: rotate(1.3deg); } }
  .tablet { animation: tablet 7s ease-in-out infinite; }
  @keyframes tablet { 0%, 100% { opacity: 0.9; } 50% { opacity: 0.55; } }
  @media (prefers-reduced-motion: reduce) {
    * { animation: none !important; }
  }
</style>
<defs>''', 1)
elif TITLE:
    folder = Path(__file__).with_name('title-deck')
    scene = svg.replace(f'width="{W}" height="{H}" ', 'id="scene" aria-hidden="true" ', 1)
    target = folder / 'rework.html'
    svg = (folder / 'rework.template.html').read_text().replace('<!--SCENE-->', scene)
if not TITLE:
    target = Path(__file__).with_name('observation-deck.svg')
target.write_text(svg)
print(f'wrote {target} ({target.stat().st_size // 1024} KB)')

"""The desktop, third layout (docs/mockups/shine/README.md): the top row is the world (where you are, what's
here), the bottom row is you (who you are; what you're doing with the selected thing). Run by build.py, which
passes the built desktop page, the built phone page (for the trade menu's parts) and the substitutions."""
import re

CSS = '''
/* ── third layout: top row the world, bottom row you ── */
/* top left: where you are. The galaxy's hexagons hang off the map's bottom corner, into the screen */
.desk .mapb { top: 16px; bottom: auto; }
.desk .hexb { top: auto; bottom: -62px; left: -22px; }
/* top right: what's here, bodies only; the full list is a drawer pull tucked under the strip */
.desk .bodies { top: 16px; right: 16px; width: 470px; height: 60px; padding: 11px 16px 0; z-index: 2; }
.desk .bodies .row { margin-top: 0; padding: 0; }
.desk .bodies .bd { width: 42px; gap: 5px; }
.desk .bodies .subs { gap: 3px; } .desk .bodies .subs i { width: 6px; height: 6px; }
.pull { position: absolute; right: 44px; top: 70px; z-index: 1; height: 34px; padding: 6px 14px 0 12px; display: flex; align-items: center; gap: 7px;
  border-radius: 0 0 14px 14px; border: 1px solid #6a5cab; border-top: 0; background: linear-gradient(#1c1440, #2a1d5a); color: var(--text2); font-size: 12px;
  box-shadow: 0 6px 12px #000a; cursor: pointer; transition: transform 0.2s; }
.pull:hover { transform: translateY(3px); color: var(--text); }
.pull svg { width: 15px; height: 15px; }
.pull b { color: var(--text); font-weight: 500; }
/* bottom left: who you are, the tools just above */
.desk .plate { top: auto; bottom: 16px; }
.desk .tools { top: auto; bottom: 88px; }
/* a menu opens in the bottom-right quadrant, where you act on the selected thing: it rises over the actions,
   the card stays beside it so you can see what you're trading with, and Minerva sits on the card */
.desk .sheet { left: auto; top: auto; right: 16px; bottom: 16px; width: 440px; height: auto; }
.desk .sheet .good { padding-top: 7px; padding-bottom: 7px; }
/* the card slides left to make room, with its tabs and Minerva; the world slides left with it, so the
   station you're trading at sits in the open space beside the card */
.desk .sheet ~ .pcard { right: 468px; }
.desk .sheet ~ .attach { right: 712px; }
.desk .menu-co { right: 468px; width: 252px; }
.desk .sheet ~ .pcard, .desk .sheet ~ .attach, .desk .menu-co { transition: right 0.35s ease-out; }
.desk:has(.sheet) .world { translate: -260px 0; }
.desk .menu-co .key { padding: 0 8px; }
.desk .xclose { margin-left: auto; align-self: flex-start; flex: none; width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; cursor: pointer;
  border: 1px solid #8f84c4; background: radial-gradient(circle, #2a1d5a, #120c26 78%); box-shadow: 0 0 10px #8b5cf655; }
.desk .xclose svg { width: 14px; height: 14px; }
.world-dim { position: absolute; inset: 0; pointer-events: none; background: linear-gradient(90deg, transparent 55%, #0b0916aa); }
'''

LIST = '<svg class="ic" viewBox="0 0 24 24"><path d="M5 4v16M5 6h5M5 12h5M5 18h5M14 6h6M14 12h6M14 18h6"/></svg>'


def build(desk, phone):
    def rep(a, b):
        nonlocal desk
        assert a in desk, a[:60]
        desk = desk.replace(a, b, 1)

    rep('</style>', CSS + '</style>')
    desk = re.sub(r'<div class="intro">.*?</div>', '''<div class="intro">
  <h1>Orbiter 8, the desktop, third layout</h1>
  <p>A mock, not the game. The top row is the world: where you are (the map), what's here (the bodies). The bottom row is you: who you are, and what you're doing with the thing you picked.</p>
</div>''', desk, count=1, flags=re.S)
    # the strip loses its title and its button; the button becomes a drawer pull under it
    desk = re.sub(r'<div class="top">.*?</a></div>', '', desk, count=1, flags=re.S)
    i = desk.index('<!-- bottom left: the map')
    desk = desk[:i] + f'<a class="pull" title="Everything in this system">{LIST}<b>55</b> objects</a>\n\n  ' + desk[i:]
    # the zoom rail: plus, slider, minus. The ship and rings stops weren't clear; the slider says enough
    desk = re.sub(r'<img class="stop"[^>]*>\s*', '', desk, count=1)
    desk = re.sub(r'<svg class="stop ic".*?</svg>\s*', '', desk, count=1, flags=re.S)
    desk = desk.replace('<!-- top left: you, and the tools (Settings first, Help last) -->', '<!-- bottom left: you, the tools above -->')
    still = desk

    # the trade menu open against the right edge; the card slides left beside it
    sheet = phone[phone.index('<div class="fr sheet">'):phone.index('<div class="close">')]
    i = desk.index('<div class="fr acts">')
    j = desk.index('<div class="attach">')
    desk = desk[:i] + sheet + desk[j:]
    rep('<div class="fr co">', '<div class="fr co menu-co">')
    rep('<span class="says"><b>Docked at the I.S.S.</b><small>Port, yards and armory are open.</small></span>',
        '<span class="says"><b>Trading at the I.S.S.</b><small>Your turn at berth 7.</small></span>')
    rep('No session</span>', '</span>')
    rep('</svg>\n\n  <!-- bottom left: you', '</svg>\n  <i class="world-dim"></i>\n\n  <!-- bottom left: you')
    # a close button on the sheet's head (the phone closes from a tab below the sheet)
    rep('<small>Port of Trade · ', '<small>Port of Trade · ')
    head_end = desk.index('</div>', desk.index('<div class="head">'))
    desk = desk[:head_end] + '<a class="xclose" title="Close"><svg class="ic" viewBox="0 0 24 24" style="stroke-width:3"><path d="M6 6l12 12M18 6 6 18"/></svg></a>' + desk[head_end:]
    desk = desk.replace('<title>', '<title>Trade: ', 1)
    return still, desk

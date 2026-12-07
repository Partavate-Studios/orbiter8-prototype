"""The HUD as a window with Minerva's console (docs/mockups/shine/README.md): the desktop mock's parts,
re-laid. Run by build.py, which passes the built desktop page and its substitutions."""
import re

GEAR = None  # set by build.py from the game's gear icon

CSS = '''
/* ── the HUD as a window: a lit frame, clear glass, controls on its bottom edge, Minerva's console ── */
.pane { position: absolute; inset: 14px 14px 56px 14px; border-radius: 32px; pointer-events: none; border: 2px solid #b9a0ff88;
  box-shadow: 0 0 0 9px #241b4a, 0 0 0 10.5px #7d6fc0, 0 0 0 200vmax #130d27, inset 0 0 10px #8b5cf633;
  background: linear-gradient(112deg, transparent 16%, #ffffff08 16.2% 22%, transparent 22.2% 25%, #ffffff05 25.2% 27%, transparent 27.2%); }
.sill { position: absolute; left: 0; right: 0; bottom: 0; height: 40px; border-top: 1.5px solid #6a5cab; pointer-events: none;
  background: radial-gradient(50% 160% at 50% 0, #b9a0ff30, transparent 70%), linear-gradient(#1c1440, #0a0716); }
/* displays on the glass: pushed up clear of the edge, with faint scan lines */
.desk .mapb, .desk .acts, .desk .attach, .desk .pcard { translate: 0 -96px; }
.desk .acts { height: auto; padding-bottom: 12px; }
.desk .bodies { top: 30px; right: 32px; }
.desk .mapb { left: 32px; } .desk .pcard { right: 32px; } .desk .acts { right: 324px; } .desk .attach { right: 276px; }
.desk .bodies::before, .desk .mapb::before, .desk .acts::before { content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; z-index: 2;
  background: repeating-linear-gradient(#ffffff08 0 1px, transparent 1px 3px); border: 0; -webkit-mask: none; mask: none; }
/* on the edge, left of the console: you, and your hand of ships */
.desk .plate { left: 70px; top: auto; bottom: 26px; width: 350px; box-shadow: 0 6px 14px #000a, 0 0 14px #8b5cf655; }
.plate .who small { display: flex; align-items: center; gap: 4px; }
.hand { position: absolute; left: 318px; bottom: 82px; width: 104px; height: 60px; }
.hand a { position: absolute; bottom: 0; width: 38px; height: 54px; border-radius: 6px; border: 1.5px solid #b9a0ffcc; background: linear-gradient(#3a2478, #150f2b); box-shadow: 0 4px 10px #000a; display: grid; place-items: center; transform-origin: 50% 120%; }
.hand a img { width: 26px; transform: rotate(-35deg); }
.hand a:nth-child(1) { left: 2px; transform: rotate(-13deg); }
.hand a:nth-child(2) { left: 32px; transform: translateY(-5px); }
.hand a:nth-child(3) { left: 62px; transform: rotate(13deg); }
.hand a.on { border-color: #ccff00; box-shadow: 0 0 12px #ccff0088, 0 4px 10px #000a; z-index: 1; }
.hand a.back { background: repeating-linear-gradient(60deg, #b9a0ff1c 0 2px, transparent 2px 9px), repeating-linear-gradient(-60deg, #b9a0ff1c 0 2px, transparent 2px 9px), radial-gradient(circle, #3a2478, #150f2b 78%); }
.hand a.back img { width: 22px; transform: none; filter: drop-shadow(0 0 3px #b9a0ffcc); }
/* on the edge, right of the console: the tools */
.desk .tools { left: 1010px; top: auto; bottom: 14px; width: 380px; padding: 0; justify-content: space-between; }
.desk .tools .med { width: 44px; height: 44px; box-shadow: 0 6px 14px #000a, 0 0 14px #8b5cf655; }
.desk .tools a { width: 58px; }
/* Minerva's console */
.console { position: absolute; left: 50%; bottom: 0; width: 520px; height: 112px; margin-left: -260px; }
.console .stand { position: absolute; left: 110px; right: 110px; top: 70px; bottom: 0; clip-path: polygon(8% 0, 92% 0, 100% 100%, 0 100%); background: linear-gradient(90deg, #3a2f6a, #17112e 9%, #120c26 50%, #17112e 91%, #3a2f6a); }
.console .top { position: absolute; left: 0; right: 0; top: 0; height: 78px; border-radius: 16px 16px 10px 10px; display: flex; align-items: center; gap: 12px; padding: 0 14px 4px 12px;
  border: 1.5px solid #8b7bd0; border-bottom-width: 5px; border-bottom-color: #17112e; background: linear-gradient(#3a2f6a, #221a48 55%, #17112e);
  box-shadow: inset 0 1.5px 0 #cdbfff, 0 10px 26px #000c, 0 0 30px #8b5cf655; }
.console .screen { flex: 1; height: 54px; border-radius: 10px; display: flex; align-items: center; gap: 10px; padding: 0 12px 0 6px; border: 1px solid #0b0818; background: linear-gradient(#0b0818, #150f2b); box-shadow: inset 0 0 14px #8b5cf655, inset 0 2px 5px #000; }
.console .her { flex: none; width: 42px; height: 42px; display: grid; place-items: center; }
.console .her img { width: 38px; height: 38px; filter: drop-shadow(0 0 5px #b9a0ffcc); }
.console .txt { flex: 1; line-height: 1.2; }
.console .txt b { display: block; font-size: 15px; font-weight: 500; text-shadow: 0 0 8px #b9a0ff99; }
.console .txt small { color: var(--text2); font-size: 12px; }
.console .keyb { flex: none; height: 46px; padding: 0 14px; border-radius: 23px; display: flex; align-items: center; gap: 8px; font-size: 12.5px; color: var(--text);
  border: 2px solid #0b0818; background: radial-gradient(circle at 35% 30%, #8f7be0, #5a3cc0 55%, #2f1a78); box-shadow: 0 4px 0 #17112e, 0 0 14px #8b5cf6; }
.console .keyb svg { width: 18px; height: 18px; }
/* what's at the port, on the actions display */
.acts .turn { margin: 8px 0 0; padding: 7px 10px; border-radius: 10px; border: 1px solid #ccff0066; background: #ccff0012; font-size: 12px; line-height: 1.35; }
.acts .turn b { display: block; color: var(--yellow2); font-size: 13px; font-weight: 500; }
.acts .hd small { color: var(--text2); }
.bodies .q { position: absolute; margin: -9px 0 0 12px; min-width: 15px; height: 15px; border-radius: 8px; background: #b9a0ff; color: #150f2b; font-size: 10px; font-weight: 700; line-height: 15px; text-align: center; }
'''


def build(desk, subs):
    def rep(a, b, count=1):
        nonlocal desk
        assert desk.count(a) >= 1, a[:60]
        desk = desk.replace(a, b, count)

    rep('</style>', CSS + '</style>')
    rep('<title>', '<title>HUD: ')
    desk = re.sub(r'<div class="intro">.*?</div>', '''<div class="intro">
  <h1>Orbiter 8, the HUD as a window</h1>
  <p>A mock, not the game. The world is behind clear glass with a lit frame; you, your ships and the tools sit on the frame's bottom edge; Minerva has a console; the card, the map and the strip are displays on the glass.</p>
</div>''', desk, count=1, flags=re.S)
    # the frame goes over the world, under everything else
    i = desk.index('<!-- top left: you')
    desk = desk[:i] + '<i class="pane"></i><i class="sill"></i>\n  ' + desk[i:]
    # Minerva's bar becomes her console
    i = desk.index('<div class="fr co">')
    j = desk.index('<div class="fr acts">')
    desk = desk[:i] + desk[j:]
    # the plate: which ship you're flying
    rep('<span class="who"><b>Trader1</b><small>Hauler</small></span>', '<span class="who"><b>Trader1</b><small>Hauler · 1 of 2</small></span>')
    # the settings gear is the game's
    desk = re.sub(r'<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 3v3[^"]*"/></svg>(?=</span>Settings)',
                  lambda m: GEAR, desk, count=1)
    # the port's line
    rep("<small><i></i>You're docked here</small>", '<small>12 berths · 3 ships waiting</small>')
    rep('<div class="stack">', '<div class="turn"><b>Your turn at berth 7</b>One trade, then the next ship docks. 3:40 left.</div><div class="stack">')
    # the prices are in the trade display, not here
    desk = re.sub(r'<div class="well"><span class="cap" style="--c:#9fd0ff">Port prices</span>.*?</div></div>', '', desk, count=1, flags=re.S)
    rep('<span class="subs"><i class="st on"></i><i></i></span>', '<span class="subs"><i class="st on"></i><i></i></span><b class="q" title="Ships waiting at its port">3</b>')
    extra = '''
  <!-- your hand of ships: the one you're flying is lit; an empty berth for the next is face down -->
  <div class="hand"><a title="Mule, at Mars"><img src="@@SHIP@@" alt=""></a><a class="on" title="Hauler, the ship you're flying"><img src="@@SHIP@@" alt=""></a><a class="back" title="Room for another ship"><img src="@@MINERVA@@" alt=""></a></div>
  <div class="console">
    <i class="stand"></i>
    <div class="top">
      <span class="screen"><span class="her"><img src="@@MINERVA@@" alt=""></span>
        <span class="txt"><b>Your berth is ready at the I.S.S.</b><small>One trade. Three ships are waiting behind you.</small></span></span>
      <span class="keyb"><svg class="ic" viewBox="0 0 24 24"><circle cx="7" cy="12" r="3.5"/><path d="M10.5 12H21M17 12v3.5"/></svg>No session</span>
    </div>
  </div>
'''
    for key in ('@@SHIP@@', '@@MINERVA@@'):
        extra = extra.replace(key, subs[key])
    i = desk.index('</div></div>', desk.index('class="fr pcard"'))
    # the card's own closing tags come first; put the extras before the stage closes
    k = desk.index('<script>')
    close = desk.rfind('</div></div>', 0, k)
    desk = desk[:close] + extra + desk[close:]
    return desk

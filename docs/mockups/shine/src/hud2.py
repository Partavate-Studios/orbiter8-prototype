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
.desk .bodies { top: 30px; right: 32px; width: 470px; height: 60px; padding: 11px 16px 0; }
.desk .bodies .row { margin-top: 0; padding: 0; }
.desk .bodies .bd { width: 42px; gap: 5px; } .desk .bodies .subs { gap: 3px; } .desk .bodies .subs i { width: 6px; height: 6px; }
.desk .mapb { left: 32px; } .desk .pcard { right: 32px; } .desk .acts { right: 324px; } .desk .attach { right: 276px; }
.desk .bodies::before, .desk .mapb::before, .desk .acts::before { content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; z-index: 2;
  background: repeating-linear-gradient(#ffffff08 0 1px, transparent 1px 3px); border: 0; -webkit-mask: none; mask: none; }
/* top left: you, and your ships hanging from the plate like the tabs behind the card */
.desk .plate { left: 32px; top: 30px; bottom: auto; width: 350px; z-index: 3; box-shadow: 0 6px 14px #000a, 0 0 14px #8b5cf655; }
.plate .who small { display: flex; align-items: center; gap: 4px; }
.hand { position: absolute; left: 46px; top: 84px; display: flex; gap: 7px; z-index: 2; }
.hand a { position: relative; width: 66px; height: 84px; margin-top: -12px; padding-top: 16px; border-radius: 0 0 10px 10px; border: 1.5px solid #8f7fd0; border-top: 0; background: linear-gradient(#2c1c60, #150f2b); box-shadow: 0 5px 12px #000a; display: flex; flex-direction: column; align-items: center; cursor: pointer; transition: transform 0.2s; }
.hand a:hover { transform: translateY(4px); }
.hand a img { width: 38px; height: 30px; margin-top: 3px; transform: rotate(-35deg); opacity: 0.8; }
.hand a b { margin-top: 5px; font-size: 11.5px; font-weight: 500; line-height: 1.1; }
.hand a small { font-size: 9.5px; color: var(--text2); }
.hand a.on { height: 96px; padding-top: 22px; border-color: #ccff00; background: linear-gradient(#3a2478, #1c1340); box-shadow: 0 0 14px #ccff0077, 0 5px 12px #000a; }
.hand a.on img { opacity: 1; filter: drop-shadow(0 0 4px #ccff0099); } .hand a.on small { color: var(--yellow2); }
.hand a.back { border-style: dashed; border-color: #8f7fd088; justify-content: center; padding-top: 12px;
  background: repeating-linear-gradient(60deg, #b9a0ff1c 0 2px, transparent 2px 9px), repeating-linear-gradient(-60deg, #b9a0ff1c 0 2px, transparent 2px 9px), radial-gradient(circle, #3a2478, #150f2b 78%); }
.hand a.back img { width: 30px; height: 30px; margin: 0; transform: none; filter: drop-shadow(0 0 3px #b9a0ffcc); }
/* on the edge, either side of the console: the world's tools on the left, yours on the right */
.desk .tools { left: 1016px; top: auto; bottom: 14px; width: 240px; padding: 0; justify-content: space-between; }
.desk .tools.lt { left: 184px; }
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
    # the strip is only the bodies: the map already says where you are, and the list of objects is a tool
    desk = re.sub(r'<div class="top">.*?</a></div>', '', desk, count=1, flags=re.S)
    # the tools split round the console: the world on the left (objects, sieges, ranks), yours on the right
    m = re.search(r'<div class="tools">(.*?)</div>', desk, re.S)
    t = dict(zip(('settings', 'chat', 'ranks', 'sieges', 'help'), re.findall(r'<a>.*?</a>', m.group(1), re.S)))
    objects = ('<a><span class="med"><i class="wash"></i><svg class="ic" viewBox="0 0 24 24"><path d="M5 4v16M5 6h5M5 12h5M5 18h5M14 6h6M14 12h6M14 18h6"/></svg></span>'
               '<b class="count">55</b>Objects</a>')
    desk = (desk[:m.start()] + '<div class="tools lt">' + objects + t['sieges'] + t['ranks'] + '</div>'
            + '<div class="tools">' + t['chat'] + t['help'] + t['settings'] + '</div>' + desk[m.end():])
    rep('<span class="who"><b>Trader1</b><small>Hauler · 1 of 2</small></span>', '<span class="who"><b>Trader1</b><small>Flying Hauler</small></span>')
    rep('<span class="subs"><i class="st on"></i><i></i></span>', '<span class="subs"><i class="st on"></i><i></i></span><b class="q" title="Ships waiting at its port">3</b>')
    extra = '''
  <!-- your ships hang from your plate: the one you're flying is lit and drawn out; room for the next is face down -->
  <div class="hand"><a class="on" title="The ship you're flying"><img src="@@SHIP@@" alt=""><b>Hauler</b><small>Flying</small></a><a title="Switch to Mule (a transaction)"><img src="@@SHIP@@" alt=""><b>Mule</b><small>At Mars</small></a><a class="back" title="Room for another ship"><img src="@@MINERVA@@" alt=""></a></div>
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

#!/usr/bin/env python3
"""Builds index.html, the UI inventory: every part of the game's interface on one page, now and abandoned.

The pictures are taken from the running game by orbiter-client/dev/harness/specimens.mjs (see README.md)
into img/now/ (the current branch) and img/release/ (the testnet-2026-11-19 release), as 2x WebP. This
file says what each picture is and how they're grouped; run it again after retaking them:

    python3 docs/mockups/ui-inventory/build.py
"""
import html
import json
import os

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))

# Each group: (title, note, [(picture id, label, where it lives, note), ...]).
# A picture id may name frames (an animation): "h-sheet-on@40,140,240,360,560".
NOW = [
    ("Buttons: the big ones", "The one main action of a screen.", [
        ("t-main", "Main pill (title)", "title/title-deck.vue button.main", "Sheen, jewels at its ends"),
        ("t-main-hover", "Main pill, hover", "title/title-deck.vue", ""),
        ("h-act-main", "Ring action, main", "hud/ring-menu.vue .act.main", "Numbered key on the right"),
        ("h-act", "Ring action", "hud/ring-menu.vue .act", ""),
        ("h-act-hover", "Ring action, hover", "hud/ring-menu.vue .act", ""),
        ("t-console", "Minerva's console and power key", "title/title-deck.vue button.console", "The title's only control at first"),
    ]),
    ("Buttons: gems", "Round lit buttons that open things.", [
        ("t-tools", "Title gems: Ranks (gold), Settings, Network", "title/title-deck.vue .tools", "Title's own CSS"),
        ("t-gem-hover", "Title gem, hover", "title/title-deck.vue .tools", ""),
        ("h-more", "More gem, closed", "hud/more-gem.vue + rim-button.vue", "The gem is a rim-button"),
        ("h-more-open", "More gem, open: its fan", "hud/more-gem.vue", "The fan's buttons are rim-buttons (the release's style), beside glass gems"),
        ("h-lists", "Lists gem, open upward", "hud/more-gem.vue .up", ""),
    ]),
    ("Buttons: inside menus (the kit)", "hud/kit.css, the k-* classes every menu shares.", [
        ("k-tabs", "Tabs, one on (a choice: squares)", "hud/kit.css .k-tabs .k-tab", ""),
        ("k-tab-hover", "Tab, hover", "hud/kit.css .k-tab", ""),
        ("k-quiet", "Quiet buttons (Back to title, Cheat)", "hud/kit.css .k-quiet", "Pills"),
        ("m-close", "Close tab under a menu", "hud/menu-sheet.vue .close", "Replaced the X"),
    ]),
    ("Plates and bars", "The HUD's fixed parts, lit glass (hud/glass.css .g-fr).", [
        ("h-pilot", "Pilot plate", "hud/pilot-plate.vue", "Yellow credits gem"),
        ("h-minerva", "Minerva plate", "hud/minerva-plate.vue", ""),
        ("h-bar", "Compass bar: steps, info, Menu toggle", "hud/ring-menu.vue .bar", "Thin frame (g-thin)"),
        ("h-strip", "System strip", "hud/system-strip.vue", ""),
        ("h-cornermap", "Corner map, closed", "hud/corner-map.vue", ""),
        ("h-map-open", "Corner map, open", "hud/corner-map.vue .open", ""),
        ("t-pillbar", "Network pill (title)", "title/title-deck.vue .pillbar", "Title's own .fr"),
    ]),
    ("Cards and the title's display", "", [
        ("t-pcard", "Ship card (title), with the 3D portrait", "title/title-deck.vue .pcard", "The shine card"),
        ("t-cback", "Card back: Minerva's seal", "title/title-deck.vue .cback", "Koda: keep it"),
        ("t-who", "Pilot panel", "title/title-deck.vue .who2", "Yellow tile = credits"),
        ("t-who-new", "Pilot panel, nobody yet", "title/title-deck.vue .who2", ""),
    ]),
    ("Windows: in-game menus", "All in the menu sheet (hud/menu-sheet.vue): the title display's frame since 2026-12-21.", [
        ("m-settings", "Settings", "hud/panels/settings-panel.vue", "Square tabs; Low/Medium/Full"),
        ("m-objects2", "Lists (everything here)", "hud/objects/objects-panel.vue", ""),
        ("m-ranks", "Ranks", "hud/panels/ranks-panel.vue", ""),
        ("m-trade", "Trade", "hud/trade/trade-panel.vue", "Its own sliders and big pill"),
        ("m-yard", "Shipyard", "hud/yards/", ""),
        ("m-armory", "Armory", "hud/armory/armory-panel.vue", ""),
        ("m-loadout", "Loadout", "hud/panels/ship-panel.vue", ""),
        ("m-info", "Info: card and details", "hud/info/info-panel.vue", "The old themed card inside"),
        ("m-profile", "Your profile", "hud/profile/profile-panel.vue", ""),
        ("m-minerva", "Minerva", "hud/panels/minerva-panel.vue", ""),
        ("m-help", "Help", "hud/panels/help-panel.vue", ""),
        ("m-chat", "Chat", "hud/panels/chat-panel.vue", ""),
        ("m-feed", "Sieges feed", "hud/panels/feed-panel.vue", ""),
    ]),
    ("Windows: on the title's display", "The title's own panels, kept from the release (with scan lines), and Ranks.", [
        ("t-settings", "Settings (title)", "title/settings-panel.vue", "Round pills; 1/2/3; Moderate"),
        ("t-network", "Network (title)", "title/network-panel.vue", ""),
        ("t-ranks", "Ranks (title)", "title/title-ranks.vue", "The HUD's panel on the title's ground"),
    ]),
    ("Rows", "", [
        ("k-rows", "List row", "hud/objects/objects-panel.vue .row", ""),
        ("k-row-on", "List row, selected", "hud/objects/objects-panel.vue .row.on", ""),
    ]),
    ("Motion", "Paused at set times. Both switch on like an old television.", [
        ("h-sheet-on@40,120,200,280,380,550", "A menu switching on (ms)", "hud/menu-sheet.vue tv-on", ""),
        ("t-display-on@60,180,300,450,700", "The title's display switching on (ms)", "title/title-deck.vue", ""),
    ]),
]

RELEASE = [
    ("Buttons", "o8-button and the release's action list.", [
        ("r-main", "Main pill (title)", "title/title-screen.vue .o8-button.main", "Flat purple, no light"),
        ("r-main-hover", "Main pill, hover", "", ""),
        ("r-secondary", "Secondary pills (title)", ".o8-button", ""),
        ("r-quiet", "Small quiet link", ".o8-button.small.quiet", ""),
        ("r-action", "Card action: icon well and words", "hud/selection-panel.vue .action.pictured", "Now the ring's actions"),
        ("r-action-hover", "Card action, hover", "", ""),
        ("r-tab", "Drawer tab", "hud/selection-panel.vue .tab", ""),
        ("r-close", "Menu close: square X", "hud/menu-sheet.vue .close", "Now a tab under the window"),
        ("r-zoom", "Zoom rail, beside the minimap", "hud/zoom-rail.vue", "Still used, inside the corner map"),
    ]),
    ("Gems: rim-buttons in a dock", "The rim-button itself survives, in the More and Lists fans.", [
        ("r-dock", "Dock: Help, Sieges, Ranks, Chat, Settings", "hud/hud-overlay.vue nav.dock", "Now the More gem's fan"),
        ("r-dock-hover", "Dock gem, hover", "hud/rim-button.vue", ""),
        ("r-here", "Planets, Ports, Ships, Jump", "hud/system-block.vue .here", "Now the Lists gem"),
    ]),
    ("Plates and bars", "Gradient frames, before the lit glass.", [
        ("r-pilot", "Pilot plate", "hud/pilot-plate.vue", "Striped purple frame"),
        ("r-sysblock", "System block: name, zoom, minimap, gems", "hud/system-block.vue", "Now the corner map"),
        ("r-strip", "System strip", "hud/system-strip.vue", "Now in glass, bottom right"),
        ("r-status", "Network pill (title)", "title/title-screen.vue .status-pill", ""),
    ]),
    ("The card in hand", "The selection card with its drawer of actions, bottom left.", [
        ("r-hand", "Ship card and its drawer", "hud/selection-panel.vue .hand", "Replaced by the ring menu"),
        ("r-station-hand", "Station card and its drawer", "hud/selection-panel.vue", ""),
    ]),
    ("Windows", "Every menu in one modal: a grey bevel frame, the menus drawn in SVG inside (star-map/hud/menus/).", [
        ("r-settings", "Settings", "star-map/hud/menus/*.svg.vue", "Radio dots; grey bars"),
        ("r-planets", "Planets", "", ""),
        ("r-ranks", "Ranks", "", ""),
        ("r-trade", "Trade", "hud/trade/", ""),
        ("r-yard", "Shipyard", "", ""),
        ("r-loadout", "Loadout", "", ""),
        ("r-help", "Help", "", ""),
        ("r-chat", "Chat", "", ""),
        ("r-tsettings", "Settings (title side panel)", "title/settings-panel.vue", "Survives on the title's display"),
        ("r-band", "The title band", "title/title-screen.vue", "Now the observation deck"),
    ]),
    ("Rows", "", [
        ("r-trade-row", "Trade row", "hud/trade/", ""),
        ("r-slider", "Trade slider", "hud/trade/trade-slider", "Survives, restyled"),
    ]),
    ("Motion", "Menus slid up from below the screen into the grey modal (hud/menu-sheet.vue, a CSS transition); not pictured.", []),
]

# One design language, first round (2026-12-22, plan.md): (before in img/now, after in img/after) by role.
AFTER = [
    ("The one main action", "Everywhere the lit purple pill, white words, a sheen now and then. Before, each menu's main took the menu's color with dark words. (After pictures marked “enabled” have the button switched on by hand, to show it lit.)", [
        ("t-main", "t-main", "Title: Launch", "Unchanged; now drawn by glass.css"),
        ("m-trade", "m-trade-on", "Trade: Make Trade", "Enabled"),
        ("m-yard", "m-yard-on", "Shipyards: Fit holds", "Enabled; its picture in a well"),
        ("m-armory", "m-armory-on", "Armory", "The Yards link is now a lavender outline"),
        ("m-chat", "m-chat-on", "Chat: Send", "Was teal (the chat's color)"),
    ]),
    ("Choosing one of a few", "The kit's square tabs, one set of words. The title's Settings is the game's own panel.", [
        ("t-settings", "t-settings", "Title: Settings", "Was round pills, 1/2/3, Moderate"),
        ("m-settings", "m-settings", "Game: Settings", "The same panel"),
        ("t-ranks", "t-ranks", "Title: Ranks", "On the menus' ground; galaxy choice as tabs"),
        ("k-quiet", "k-quiet", "A second action", "A lavender outline, not the menu's color"),
    ]),
    ("Gems", "One glass gem, colored by what it opens.", [
        ("h-more-open", "h-more-open", "The More fan", "Was colored rims drawn in the icons"),
        ("t-tools", "d-tools", "Title gems", "Unchanged; now drawn by glass.css"),
    ]),
]
PHONES = [
    ("t-settings-phone", "Title: Settings"), ("m-settings-phone", "Game: Settings"), ("m-trade-on-phone", "Trade (enabled)"),
    ("m-yard-on-phone", "Shipyards (enabled)"), ("m-chat-on-phone", "Chat (enabled)"), ("t-ranks-phone", "Title: Ranks"),
    ("p-tabs", "The phone's tabs"), ("p-more", "The phone's More"),
]


def pairs():
    out = []
    for title, note, items in AFTER:
        rows = []
        for before, after, label, n in items:
            b = figure("now", before, "Before", "", "")
            a = figure("after", after, "After", "", "")
            rows.append(f"<div class='pair'><h4>{html.escape(label)}<small>{html.escape(n)}</small></h4><div class='grid'>{b}{a}</div></div>")
        out.append(f"<section class='group'><h3>{html.escape(title)}</h3><p class='gnote'>{html.escape(note)}</p>{''.join(rows)}</section>")
    phones = "".join(figure("after", pid, label, "", "") for pid, label in PHONES)
    out.append(f"<section class='group'><h3>On a phone (390 × 844)</h3><div class='grid'>{phones}</div></section>")
    return "".join(out)


OBSERVATIONS = [
    "<b>Two Settings, two languages.</b> In the game: square tabs reading Low, Medium, Full and graphics "
    "\"Normal\". On the title: round pills reading 1, 2, 3 and \"Moderate\". The same settings.",
    "<b>Three button families side by side.</b> Lit glass gems (HUD and title, written twice), the "
    "release's rim-buttons (still the fans of the More and Lists gems), and the kit's squares and pills "
    "inside menus. The main action is a pill on the title, a numbered pill on the ring, a big pill in Trade.",
    "<b>The lit frame is written three times:</b> <code>hud/glass.css</code> <code>.g-fr</code>, the "
    "title's <code>.fr</code> in <code>title-deck.vue</code>, and the menu sheet's copy of the title's. "
    "They look alike and drift apart.",
    "<b>Windows have two grounds:</b> the menus' dark lit glass, and the title's panels' flat purple "
    "(<code>#280b4b</code>) with scan lines.",
    "<b>No type scale or radius scale.</b> Font sizes in half-pixel steps (11, 11.5, 12, 12.5, 13, 13.5…); "
    "corners at 2, 4, 6, 9, 10, 11, 12, 14, 16, 18px…",
    "<b>Color is mostly local.</b> Under half of the most-used colors are palette tokens "
    "(<code>libs/palette.js</code>, unchanged since the release); the rest are written in place.",
]


def size(path):
    with Image.open(path) as im:
        return im.size[0] // 2, im.size[1] // 2


def figure(folder, pid, label, where, note):
    e = html.escape
    if "@" in pid:
        base, times = pid.split("@")
        frames = []
        for t in times.split(","):
            f = f"img/{folder}/{base}-{t}.webp"
            if not os.path.exists(os.path.join(HERE, f)):
                continue
            w, h = size(os.path.join(HERE, f))
            frames.append(f'<div class="fr"><img src="{f}" width="{w}" height="{h}" loading="lazy" alt=""><span>{t}</span></div>')
        if not frames:
            return ""
        body = f'<div class="frames">{"".join(frames)}</div>'
        wide = " wide"
    else:
        f = f"img/{folder}/{pid}.webp"
        if not os.path.exists(os.path.join(HERE, f)):
            return f'<figure class="missing"><div class="pic">not captured</div><figcaption><b>{e(label)}</b></figcaption></figure>'
        w, h = size(os.path.join(HERE, f))
        body = f'<div class="pic"><img src="{f}" width="{w}" height="{h}" loading="lazy" alt="{e(label)}"></div>'
        wide = " wide" if w > 600 else ""
    meta = f'<code>{e(where)}</code>' if where else ""
    nb = f'<i>{e(note)}</i>' if note else ""
    return f'<figure class="sp{wide}">{body}<figcaption><b>{e(label)}</b>{nb}{meta}</figcaption></figure>'


def section(folder, groups):
    out = []
    for title, note, items in groups:
        figs = "".join(figure(folder, *it) for it in items)
        n = f"<p class='gnote'>{html.escape(note)}</p>" if note else ""
        out.append(f"<section class='group'><h3>{html.escape(title)}</h3>{n}<div class='grid'>{figs}</div></section>")
    return "".join(out)


def swatches(rows):
    cells = []
    for hexv, n, token in rows:
        cls = "tok" if token else ""
        cells.append(f'<div class="sw {cls}"><span style="background:{hexv}"></span><code>{hexv}</code><small>{n}×</small></div>')
    return "".join(cells)


def main():
    colors = json.load(open(os.path.join(HERE, "colors.json")))
    stats = json.load(open(os.path.join(HERE, "stats.json")))
    stat_rows = "".join(
        f"<tr><th>{html.escape(k)}</th><td>{stats['release'][k]}</td><td>{stats['now'][k]}</td></tr>" for k in stats["now"]
    )
    page = TEMPLATE.format(
        observations="".join(f"<li>{o}</li>" for o in OBSERVATIONS),
        stats=stat_rows,
        after=pairs(),
        now=section("now", NOW),
        release=section("release", RELEASE),
        colors_now=swatches(colors["cur"]),
        colors_rel=swatches(colors["rel"]),
        radii=", ".join(f"{r} <small>({n})</small>" for r, n in colors["radii"]),
        fonts=", ".join(f"{r} <small>({n})</small>" for r, n in colors["fonts"]),
    )
    open(os.path.join(HERE, "index.html"), "w").write(page)
    print("wrote index.html")


TEMPLATE = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Orbiter 8 UI inventory</title>
<meta name="claude:search" content="An inventory of a space trading game's interface: every kind of button, window, plate, card and list row, photographed from the running game and laid out on one dark page. A second section shows the styles the last release used that have since been abandoned. It reads like a component catalogue or UI audit, with notes on where the styles disagree.">
<style>
:root {{ --bg:#0b0916; --panel:#130e24; --line:#3f3566; --text:#f1eefa; --text2:#bdb5d4; --text3:#9088aa; --lav:#b9a0ff; }}
* {{ box-sizing:border-box; }}
body {{ margin:0; background:var(--bg); color:var(--text); font:15px/1.5 Ubuntu, system-ui, sans-serif; }}
header, main {{ max-width:1500px; margin:0 auto; padding:0 28px; }}
header {{ padding-top:36px; }}
h1 {{ font-weight:500; font-size:30px; margin:0 0 6px; }}
h2 {{ font-weight:500; font-size:24px; margin:56px 0 4px; padding-top:20px; border-top:1px solid var(--line); }}
h3 {{ font-weight:500; font-size:17px; margin:34px 0 2px; color:var(--lav); }}
p, li {{ color:var(--text2); max-width:80ch; }}
code {{ font:12px 'Ubuntu Mono', ui-monospace, monospace; color:var(--text3); }}
nav.jump a {{ color:var(--lav); margin-right:18px; }}
.lede {{ font-size:16px; }}
.obs li {{ margin:6px 0; }}
.obs b {{ color:var(--text); font-weight:500; }}
table {{ border-collapse:collapse; margin:8px 0; }}
th, td {{ padding:4px 16px 4px 0; text-align:left; font-weight:400; color:var(--text2); }}
td {{ color:var(--text); font-variant-numeric:tabular-nums; }}
thead th {{ color:var(--text3); font-size:13px; }}
.gnote {{ margin:0 0 12px; font-size:14px; }}
.grid {{ display:flex; flex-wrap:wrap; gap:22px; align-items:flex-start; }}
figure {{ margin:0; max-width:100%; }}
.pic {{ background:var(--panel); border:1px solid #ffffff12; border-radius:10px; padding:14px; display:inline-block; max-width:100%; }}
.pic img {{ display:block; max-width:100%; height:auto; }}
figure.wide .pic {{ padding:10px; }}
figcaption {{ display:flex; flex-direction:column; margin-top:6px; max-width:420px; }}
figcaption b {{ font-weight:500; font-size:14px; color:var(--text); }}
figcaption i {{ font-style:normal; font-size:13px; color:var(--text2); }}
.missing .pic {{ color:var(--text3); font-size:13px; }}
.frames {{ display:flex; gap:14px; align-items:center; flex-wrap:wrap; background:var(--panel); border:1px solid #ffffff12; border-radius:10px; padding:14px; }}
.frames .fr {{ display:flex; flex-direction:column; align-items:center; gap:4px; }}
.frames img {{ max-width:260px; height:auto; }}
.frames span {{ font:12px 'Ubuntu Mono', monospace; color:var(--text3); }}
.sws {{ display:flex; flex-wrap:wrap; gap:8px; }}
.sw {{ display:flex; flex-direction:column; align-items:center; width:74px; }}
.sw span {{ width:52px; height:36px; border-radius:6px; border:1px solid #ffffff22; }}
.sw.tok span {{ outline:2px solid var(--lav); outline-offset:2px; }}
.sw small {{ color:var(--text3); font-size:11px; }}
.abandoned h3 {{ color:#ff6fb0; }}
.pair {{ margin:18px 0 26px; }}
.pair h4 {{ margin:0 0 8px; font-weight:500; font-size:15px; display:flex; gap:12px; align-items:baseline; }}
.pair h4 small {{ color:var(--text3); font-weight:400; font-size:13px; }}
</style>
</head>
<body>
<header>
<h1>Orbiter 8: the UI inventory</h1>
<p class="lede">Every kind of button, window and widget in the game, side by side, to see whether they speak one
design language. Pictures are taken from the running game, not redrawn. <b>Now</b> is branch
<code>polkadot</code> (2026-12-22); <b>Abandoned</b> is what the last release (<code>testnet-2026-11-19</code>) had
that the game no longer uses. Not exhaustive: the intro, Minerva's console pages and the star map's art are left out.</p>
<nav class="jump"><a href="#after">Before → after</a><a href="#notes">What stands out</a><a href="#now">Now</a><a href="#color">Color and type</a><a href="#abandoned">Abandoned</a></nav>
</header>
<main>
<h2 id="after">Before → after: one design language, first round (2026-12-22)</h2>
<p>Fable's review of this page, turned into rules (<code>plan.md</code>, checked by Fable before building). The rest of the page is the inventory as it was taken before the change.</p>
{after}

<h2 id="notes">What stands out (before the change)</h2>
<ul class="obs">{observations}</ul>
<table><thead><tr><th>Distinct values in the components' CSS</th><th>Release</th><th>Now</th></tr></thead><tbody>{stats}</tbody></table>

<h2 id="now">Now</h2>
{now}

<h2 id="color">Color and type, now</h2>
<h3>The 48 most-used colors in the components</h3>
<p class="gnote">Ringed: a token in <code>libs/palette.js</code>. The count is how often it's written.</p>
<div class="sws">{colors_now}</div>
<h3>Corners (border-radius), most used</h3><p>{radii}</p>
<h3>Font sizes, most used</h3><p>{fonts}</p>

<div class="abandoned">
<h2 id="abandoned">Abandoned since the release</h2>
<p>The release's interface: the card in hand with its action drawer, a dock of gems, a system block, and one grey modal for every menu.</p>
{release}
<h3>The 48 most-used colors in the release's components</h3>
<div class="sws">{colors_rel}</div>
</div>
<p style="margin:60px 0 40px"><code>docs/mockups/ui-inventory/</code>: retake and rebuild as its README says.</p>
</main>
</body>
</html>
"""

if __name__ == "__main__":
    main()

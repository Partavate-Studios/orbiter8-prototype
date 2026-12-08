#!/usr/bin/env python3
"""Builds the "shine" mock: one standalone HTML page with the game's own art inlined."""
import base64, random, sys, pathlib

repo = pathlib.Path(sys.argv[1])
out = pathlib.Path(sys.argv[2])
art = repo / 'orbiter-client/src/assets'


def uri(path):
    return 'data:image/svg+xml;base64,' + base64.b64encode((art / path).read_bytes()).decode()


def stars(seed, n, w=390, h=844):  # noqa
    r = random.Random(seed)
    s = ''
    for _ in range(n):
        x, y = r.uniform(0, w), r.uniform(0, h)
        size = r.choice([0.5, 0.6, 0.7, 0.9, 1.2])
        color = r.choice(['#ffffff', '#ffffff', '#d9ccff', '#b9a0ff', '#9db4ff'])
        s += f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{size}" fill="{color}" opacity="{r.uniform(0.25, 0.9):.2f}"/>'
    return s


GLINT = 'M0 -1 L0.16 -0.16 L1 0 L0.16 0.16 L0 1 L-0.16 0.16 L-1 0 L-0.16 -0.16 Z'


def glints(points):
    s = ''
    for i, (x, y, size, color) in enumerate(points):
        s += (f'<g transform="translate({x} {y})"><g class="tw t{i % 4}">'
              f'<circle r="{size * 0.9}" fill="{color}" opacity="0.18"/>'
              f'<path d="{GLINT}" transform="scale({size})" fill="#ffffff"/></g></g>')
    return s


html = (pathlib.Path(__file__).parent / 'template.html').read_text()
subs = {
    '@@MINERVA@@': uri('art/minerva-face.svg'),
    '@@SHIP@@': uri('Base_Ship.svg'),
    '@@STATION@@': uri('art/station-port.svg'),
    '@@STARS_A@@': stars(8, 110),
    '@@STARS_B@@': stars(21, 110),
    '@@GLINTS_A@@': glints([(46, 262, 5, '#b9a0ff'), (352, 420, 4, '#9db4ff'), (282, 268, 3, '#ffffff'),
                            (120, 455, 3.5, '#d9ccff'), (330, 330, 2.5, '#ffffff')]),
    '@@GLINT@@': GLINT,
}
for key, value in subs.items():
    html = html.replace(key, value)
out.write_text(html)
print('wrote', out, len(html), 'bytes')

# the desktop layout shares the phone screens' styles
here = pathlib.Path(__file__).parent
style = (here / 'template.html').read_text().split('<style>')[1].split('</style>')[0]
desk = (here / 'template-desktop.html').read_text()
desk_subs = dict(subs)
desk_subs.update({
    '@@STYLE@@': style,
    '@@STARS_D@@': stars(5, 330, 1440, 900),
    '@@GLINTS_D@@': glints([(250, 300, 6, '#b9a0ff'), (980, 250, 5, '#9db4ff'), (620, 180, 3.5, '#ffffff'),
                            (400, 640, 4, '#d9ccff'), (1180, 420, 3, '#ffffff'), (860, 720, 4.5, '#b9a0ff')]),
    '@@G@@': f'<svg viewBox="-1 -1 2 2"><path d="{GLINT}" fill="#fff"/></svg>',
})
for key in sorted(desk_subs, key=len, reverse=True):
    desk = desk.replace(key, desk_subs[key])
(out.parent / 'desktop.html').write_text(desk)
print('wrote desktop.html', len(desk), 'bytes')

# the HUD as a window with Minerva's console: the desktop's parts, re-laid (hud2.py)
import re as _re, importlib.util as _ilu
_spec = _ilu.spec_from_file_location('hud2', here / 'hud2.py'); hud2 = _ilu.module_from_spec(_spec); _spec.loader.exec_module(hud2)
_gear = (repo / 'orbiter-client/src/components/star-map/hud/icons/gear-icon.svg.vue').read_text()
hud2.GEAR = ('<svg viewBox="-17 -17 34 34"><g transform="scale(0.03) translate(-448 -512)"><path fill="#fff" d="'
             + _re.search(r'\bd="([^"]+)"', _gear).group(1) + '"/></g></svg>')
(out.parent / 'hud2.html').write_text(hud2.build(desk, desk_subs))
print('wrote hud2.html')


# the desktop's third layout, and a menu open in it (desk3.py)
_spec = _ilu.spec_from_file_location('desk3', here / 'desk3.py'); desk3 = _ilu.module_from_spec(_spec); _spec.loader.exec_module(desk3)
_still, _trade = desk3.build(desk, html)
(out.parent / 'desk3.html').write_text(_still)
(out.parent / 'desk3-trade.html').write_text(_trade)
print('wrote desk3.html, desk3-trade.html')


# the title screen shares the desktop's styles, and uses the game's own logo
import re, math
logo_vue = (repo / 'orbiter-client/src/components/assets/Orbiter8Logo.svg.vue').read_text()
logo_svg = re.search(r'<svg.*?</svg>', logo_vue, re.S).group(0)
logo_uri = 'data:image/svg+xml;base64,' + base64.b64encode(logo_svg.encode()).decode()
desk_tpl = (here / 'template-desktop.html').read_text()
dstyle = desk_tpl.split('<style>')[1].split('</style>')[0].replace('@@STYLE@@', style)
rnd = random.Random(11)
city = ''
for _ in range(70):
    a, d = rnd.uniform(0, 6.283), rnd.uniform(0, 250) ** 1.0
    x, y = d * math.cos(a), d * math.sin(a) * 0.9 + 30
    city += f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{rnd.choice([0.8, 1, 1.3])}" opacity="{rnd.uniform(0.25, 0.8):.2f}"/>'
rays = ''.join(f'<ellipse rx="300" ry="6" transform="rotate({i * 40})"/>' for i in range(9))
rays2 = ''.join(f'<ellipse rx="{190 + (i % 4) * 34}" ry="5" transform="rotate({i * 40})"/>' for i in range(9))
def tool(icon, label):
    return f'<a><span class="med"><i class="wash"></i>{icon}</span>{label}</a>'
I = dict(
    settings='<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/></svg>',
    network='<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="5" r="2.2"/><circle cx="5" cy="18" r="2.2"/><circle cx="19" cy="18" r="2.2"/><path d="M11 7 6 16M13 7l5 9M7.5 18h9"/></svg>',
    person='<svg class="ic" viewBox="0 0 24 24"><circle cx="12" cy="7" r="3.2" fill="#fff"/><path d="M6 21v-6a6 6 0 0 1 12 0v6z" fill="#fff"/></svg>',
    gem='<svg viewBox="0 0 24 24"><path d="M12 2 20 8 12 22 4 8z" fill="#ebff99"/><path d="M12 2 20 8H4z" fill="#fff" opacity="0.85"/><path d="M12 22 8 8h8z" fill="#ccff00" opacity="0.9"/></svg>',
    key='<svg class="ic" viewBox="0 0 24 24"><circle cx="7" cy="12" r="3.5"/><path d="M10.5 12H21M17 12v3.5"/></svg>',
)
title = (here / 'template-title.html').read_text()
title_subs = dict(desk_subs)
title_subs.update({
    '@@DSTYLE@@': dstyle, '@@LOGO@@': logo_uri, '@@CITY@@': city, '@@RAYS@@': rays, '@@RAYS2@@': rays2,
    '@@STARS_T@@': stars(17, 300, 1100, 470), '@@I_SETTINGS@@': I['settings'], '@@I_NETWORK@@': I['network'],
    '@@CLOUDS@@': ''.join(f'<ellipse cx="{rnd.uniform(0, 1100):.0f}" cy="{rnd.uniform(475, 620):.0f}" rx="{rnd.uniform(60, 190):.0f}" ry="{rnd.uniform(3, 9):.1f}"/>' for _ in range(26)),
    '@@GLINTS_T@@': glints([(640, 90, 5, '#b9a0ff'), (420, 330, 4, '#9db4ff'), (1010, 110, 3.5, '#ffffff'), (760, 400, 3, '#ffffff')]),
    '@@TOOL_SETTINGS@@': tool(I['settings'], 'Settings'), '@@TOOL_NETWORK@@': tool(I['network'], 'Network'),
    '@@I_PERSON@@': I['person'], '@@I_GEM@@': I['gem'], '@@I_KEY@@': I['key'],
})
for key in sorted(title_subs, key=len, reverse=True):
    title = title.replace(key, title_subs[key])
(out.parent / 'title.html').write_text(title)
print('wrote title.html', len(title), 'bytes')

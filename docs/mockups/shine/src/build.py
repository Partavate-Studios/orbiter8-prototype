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

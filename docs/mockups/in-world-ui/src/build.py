#!/usr/bin/env python3
"""Builds the three in-world UI mock pages: each one standalone, with the game's art inlined.
From the repo's root: python3 docs/mockups/in-world-ui/src/build.py"""
import base64, pathlib, re

here = pathlib.Path(__file__).parent
out = here.parent
art = here.parents[3] / 'orbiter-client/src/assets'
uri = lambda p: 'data:image/svg+xml;base64,' + base64.b64encode((art / p).read_bytes()).decode()
ports = re.search(r'-->\s*(.*)\s*</svg>', (art / 'art/station-port.svg').read_text(), re.S).group(1).strip()
css = (here / 'shine-base.css').read_text() + (here / 'style.css').read_text()
js = (here / 'app.js').read_text().replace('@@SHIP@@', uri('Base_Ship.svg')).replace('@@MINERVA@@', uri('art/minerva-face.svg')).replace('@@PORTS@@', ports)
PAGES = {'a': ('a-ring-menu', 'A: the ring is the menu'), 'b': ('b-beside-it', 'B: the card beside it'), 'c': ('c-stops', 'C: stops')}
for v, (name, title) in PAGES.items():
    html = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Orbiter 8 in-world UI, {title}</title>
<!-- A mock, not game code. Built by src/build.py from src/style.css and src/app.js; see README.md. -->
<style>
{css}
</style>
</head>
<body data-v="{v}">
<div id="screen"><svg id="world" aria-hidden="true"></svg><svg id="ov"></svg><div id="m"></div><div id="corners"></div></div>
<script>
{js}
</script>
</body>
</html>
'''
    (out / f'{name}.html').write_text(html)
    print('wrote', name, len(html))

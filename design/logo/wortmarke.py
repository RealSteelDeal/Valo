# Erzeugt die Wortmarke „VALO“ als Pfade (R6, Entscheidung Name 6. 12. 2026): Barlow Condensed 700, versal,
# Laufweite 0,02 em, mit der Unterschneidung der Schrift (VA), wie sie ein Browser setzt.
#
#   python3 -I design/logo/wortmarke.py <BarlowCondensed-Bold.ttf>
#
# Die Schrift (SIL OFL 1.1, The Barlow Project Authors) kommt nicht ins Repo und nicht ins Bundle; laden von
#   https://raw.githubusercontent.com/google/fonts/4662aa00aa3cbe69de11428b65ead922c2ab9683/ofl/barlowcondensed/BarlowCondensed-Bold.ttf
# Braucht fontTools (nur für dieses Werkzeug, keine Abhängigkeit der App). Schreibt wortmarke-text.svg,
# wortmarke-a.svg und den Pfad in web/src/lib/Wordmark.svelte.
import hashlib
import math
import os
import re
import sys

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

FONT_SHA256 = 'e476562ec9c1e16cf16475895b511f08c804f438cc9a9f80a44ea50a0eeb5b65'
WORD = 'VALO'
NAME = 'Valo'
TRACKING = 20  # 0,02 em bei 1000 Einheiten
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))

# Bildmarke A wie in a-farbig.svg (1024er Raster)
MARK = ('<g fill="#e67100"><rect x="168" y="412" width="56" height="200" rx="22"/><rect x="232" y="352" width="88" '
        'height="320" rx="28"/><rect x="704" y="352" width="88" height="320" rx="28"/><rect x="800" y="412" width="56" '
        'height="200" rx="22"/></g><path d="M320 512H404L452 400L528 640L580 512H704" fill="none" stroke="currentColor" '
        'stroke-width="56" stroke-linecap="round" stroke-linejoin="round"/>')


def kerning(font, a, b):
    gpos = font['GPOS'].table
    for rec in gpos.FeatureList.FeatureRecord:
        if rec.FeatureTag != 'kern':
            continue
        for index in rec.Feature.LookupListIndex:
            lookup = gpos.LookupList.Lookup[index]
            for sub in lookup.SubTable:
                if lookup.LookupType == 9:
                    sub = sub.ExtSubTable
                if not hasattr(sub, 'Coverage') or a not in sub.Coverage.glyphs:
                    continue
                if sub.Format == 1:
                    for pair in sub.PairSet[sub.Coverage.glyphs.index(a)].PairValueRecord:
                        if pair.SecondGlyph == b:
                            return getattr(pair.Value1, 'XAdvance', 0) or 0
                elif sub.Format == 2:
                    value = sub.Class1Record[sub.ClassDef1.classDefs.get(a, 0)].Class2Record[sub.ClassDef2.classDefs.get(b, 0)].Value1
                    x = getattr(value, 'XAdvance', 0) if value else 0
                    if x:
                        return x
        return 0
    return 0


def word_path(font):
    glyphs, cmap, metrics = font.getGlyphSet(), font.getBestCmap(), font['hmtx']
    names = [cmap[ord(c)] for c in WORD]
    x, d = 0, ''
    for i, name in enumerate(names):
        pen = SVGPathPen(glyphs)
        glyphs[name].draw(TransformPen(pen, (1, 0, 0, -1, x, 0)))
        d += pen.getCommands()
        x += metrics[name][0]
        if i < len(names) - 1:
            x += TRACKING + kerning(font, name, names[i + 1])
    return d, x


def main():
    data = open(sys.argv[1], 'rb').read()
    if hashlib.sha256(data).hexdigest() != FONT_SHA256:
        sys.exit('Schriftdatei passt nicht zur erwarteten Prüfsumme')
    font = TTFont(sys.argv[1])
    d, width = word_path(font)
    label = f'role="img" aria-label="{NAME}"><title>{NAME}</title>'
    with open(os.path.join(HERE, 'wortmarke-text.svg'), 'w') as f:
        f.write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -700 {width} 700" {label}<path d="{d}" fill="currentColor"/></svg>')
    # Lockup wie bisher: Zeichen auf 0,4 skaliert (128 hoch), Wortmarke 96 hoch (Versalhöhe 700 × 0,137…)
    scale = 96 / 700
    lock_w = math.ceil(324 + width * scale)
    with open(os.path.join(HERE, 'wortmarke-a.svg'), 'w') as f:
        f.write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {lock_w} 160" {label}'
                f'<g transform="translate(-60.8 -124.8) scale(0.4)">{MARK}</g>'
                f'<path transform="translate(324 128) scale({scale})" d="{d}" fill="currentColor"/></svg>')
    svelte = os.path.join(ROOT, 'web', 'src', 'lib', 'Wordmark.svelte')
    src = open(svelte).read()
    src, n = re.subn(r"const WIDTH = \d+;\n\tconst D = '[^']*';", f"const WIDTH = {width};\n\tconst D = '{d}';", src)
    if n != 1:
        sys.exit('Wordmark.svelte: Pfad nicht gefunden')
    open(svelte, 'w').write(src)
    print(f'{WORD}: Breite {width}')


main()

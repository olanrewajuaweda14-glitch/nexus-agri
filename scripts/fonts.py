"""
Builds the app's two font files from Merriweather (Sorkin Type, SIL OFL 1.1).

    pip install fonttools brotli
    python3 scripts/fonts.py

Why this exists: Google Fonts serves Merriweather at about 300 KB once a page
shows the naira sign (its latin and latin-ext files), because the full
variable font carries kerning for every weight and optical size. The app
needs two weights, the letters of English, Pidgin, Hausa, Yorùbá and Igbo,
and the naira sign. So it ships:

  public/fonts/nexus-serif-v1.woff2    text: weights 400–500, optical sizes 18–144,
                                       every letter the app needs, no kerning
  public/fonts/nexus-display-v1.woff2  titles: weight 400 at optical size 72, kerned,
                                       English letters (others come from the text face)

Merriweather's licence reserves its name, and a subset is a modified copy, so
the files are renamed "Nexus Serif" and "Nexus Display". The copyright and
licence travel with them (public/fonts/OFL.txt).
"""

import hashlib
import os
import sys
import urllib.request

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

COMMIT = 'ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9'  # google/fonts, 21 Dec 2026
BASE = f'https://raw.githubusercontent.com/google/fonts/{COMMIT}/ofl/merriweather/'
SOURCE = 'Merriweather%5Bopsz%2Cwdth%2Cwght%5D.ttf'
SHA256 = 'd0ed0e359e396af7ad05e73dffd11a3a4c326ea0d0283c56bd9361cb2cc86a96'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'fonts')
CACHE = os.path.join(ROOT, 'node_modules', '.cache', 'fonts')


def span(a, b):
    return list(range(a, b + 1))


# English, Pidgin and the punctuation and signs the app prints.
LATIN = span(0x20, 0x7E) + span(0xA0, 0xFF) + span(0x100, 0x17F)
SIGNS = [
    0x2009, 0x200A, 0x2010, 0x2011, 0x2012, 0x2013, 0x2014, 0x2018, 0x2019, 0x201A, 0x201C, 0x201D,
    0x201E, 0x2020, 0x2021, 0x2022, 0x2026, 0x202F, 0x2032, 0x2033, 0x2039, 0x203A, 0x2044,
    0x2070, 0x2074, 0x2075, 0x2076, 0x2077, 0x2078, 0x2079, 0x2080, 0x2081, 0x2082, 0x2083, 0x2084,
    0x20A6,  # ₦
    0x20AC, 0x2113, 0x2116, 0x2122, 0x2153, 0x2154, 0x215B, 0x215C, 0x215D, 0x215E,
    0x2190, 0x2191, 0x2192, 0x2193, 0x2212, 0x2215, 0x2219, 0x221E, 0x2248, 0x2260, 0x2264, 0x2265, 0x25CC,
]
# Hausa (ɓ ɗ ƙ ƴ ʼ), Yorùbá (ẹ ọ ṣ, ń ǹ ḿ and tone marks) and Igbo (ị ụ ṅ), as single
# letters and as base letter plus combining mark, which is how tone marks over ẹ and ọ are typed.
NIGERIAN = [
    0x181, 0x18A, 0x198, 0x199, 0x1B3, 0x1B4, 0x253, 0x257, 0x2BC, 0x2BB,
    0x186, 0x190, 0x18E, 0x1DD, 0x254, 0x25B, 0x1F8, 0x1F9, 0x2C6, 0x2C7, 0x2DA, 0x2DC,
    0x1E0C, 0x1E0D, 0x1E24, 0x1E25, 0x1E3E, 0x1E3F, 0x1E44, 0x1E45, 0x1E46, 0x1E47, 0x1E62, 0x1E63,
    0x1E92, 0x1E93, 0x1EA0, 0x1EA1, 0x1EB8, 0x1EB9, 0x1EBC, 0x1EBD, 0x1ECA, 0x1ECB, 0x1ECC, 0x1ECD,
    0x1EE4, 0x1EE5,
] + span(0x300, 0x304) + [0x306, 0x307, 0x308, 0x30C, 0x323, 0x324, 0x327, 0x328, 0x331]

TEXT = dict(
    out='nexus-serif-v1.woff2', family='Nexus Serif',
    axes={'wght': (400, 500), 'opsz': (18, 144), 'wdth': 100},
    unicodes=LATIN + SIGNS + NIGERIAN,
    # Kerning is left out of the text face: with every weight and optical size it is
    # three quarters of the file, and at reading sizes the spacing holds without it.
    features=['ccmp', 'locl', 'mark', 'mkmk', 'liga', 'calt', 'tnum', 'lnum', 'pnum'],
)
DISPLAY = dict(
    out='nexus-display-v1.woff2', family='Nexus Display',
    axes={'wght': 400, 'opsz': 72, 'wdth': 100},
    # English letters only: kerning grows with every letter added, and a title with a
    # Hausa, Yorùbá or Igbo letter takes that letter from the text face, the same design.
    unicodes=span(0x20, 0x7E) + span(0xA0, 0xFF) + SIGNS,
    features=['ccmp', 'locl', 'mark', 'mkmk', 'kern', 'liga', 'calt', 'tnum', 'lnum', 'pnum'],
)


def source():
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, 'Merriweather-' + COMMIT[:8] + '.ttf')
    if not os.path.exists(path):
        print('downloading', BASE + SOURCE)
        with urllib.request.urlopen(BASE + SOURCE, timeout=120) as r:
            data = r.read()
        open(path, 'wb').write(data)
    digest = hashlib.sha256(open(path, 'rb').read()).hexdigest()
    if digest != SHA256:
        sys.exit(f'checksum mismatch for {path}: {digest}')
    return path


def build(src, spec):
    font = TTFont(src, lazy=False)
    opts = subset.Options()
    opts.flavor = 'woff2'
    opts.layout_features = spec['features']
    opts.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14, 16, 17]
    opts.notdef_outline = True
    opts.hinting = False
    sub = subset.Subsetter(opts)
    sub.populate(unicodes=spec['unicodes'])
    sub.subset(font)
    font = instancer.instantiateVariableFont(font, spec['axes'], updateFontNames=False)
    # OFL Reserved Font Name: the modified copy must not carry "Merriweather".
    for rec in font['name'].names:
        if rec.nameID in (1, 3, 4, 6, 16, 17):
            text = rec.toUnicode()
            name = spec['family'].replace(' ', '') if rec.nameID in (3, 6) else spec['family']
            rec.string = text.replace('Merriweather', name)
    font.flavor = 'woff2'
    out = os.path.join(OUT, spec['out'])
    font.save(out)
    missing = [hex(u) for u in spec['unicodes'] if u not in font.getBestCmap()]
    print(f"{spec['out']}: {os.path.getsize(out) / 1024:.1f} KB, {len(font.getGlyphOrder())} glyphs, missing {missing or 'none'}")


def licence():
    with urllib.request.urlopen(BASE + 'OFL.txt', timeout=60) as r:
        text = r.read().decode('utf-8')
    note = (
        'Nexus Serif and Nexus Display are subsets of Merriweather by Sorkin Type,\n'
        'renamed as the licence below requires for modified copies.\n'
        'Source: github.com/google/fonts at ' + COMMIT + ', built by scripts/fonts.py.\n\n'
    )
    open(os.path.join(OUT, 'OFL.txt'), 'w').write(note + text)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    src = source()
    for spec in (TEXT, DISPLAY):
        build(src, spec)
    licence()

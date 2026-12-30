"""Makes the two fonts of the PDF bill from IBM Plex Sans Thai Looped, the font of the app.

    pip install fonttools uharfbuzz
    python scripts/make-bill-fonts.py <folder with IBMPlexSansThaiLooped-Regular.ttf and -SemiBold.ttf> public/fonts

The originals: https://github.com/google/fonts/tree/main/ofl/ibmplexsansthailooped (licence:
public/fonts/OFL.txt, which keeps the name "Plex" for the originals, so these have their own).

A PDF made in the browser puts every letter where the font says and never moves the Thai vowels
and tone marks, so ที่ or ป้าย come out with marks on top of each other. Here every pair of a
consonant and its marks is laid out once by HarfBuzz, as a browser would, and kept as one ready
glyph with a private code. lib/bill/thai.ts swaps the marks in a text for those codes.
"""
import sys
import uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphComponent

src, out = sys.argv[1], sys.argv[2]

# Must match lib/bill/thai.ts: one consonant for each place its marks can go, and the marks
PLACES = ['ก', 'ธ', 'ช', 'น', 'ป']
UPPER, TONES, LOWER = 'ัิีึื็ํ', '่้๊๋์', 'ฺุู'
MARKS = [*UPPER, *TONES, *(u + t for u in UPPER for t in TONES), *LOWER]
FIRST, STEP = 0xE000, 0x40
# Room between a mark and a ไ, ใ or โ after it, which reaches up to the same height
GAPS = {0xE210: 40, 0xE211: 130}
CUT = {'ญ': 0xE200, 'ฐ': 0xE201}   # without the part below the line, before a vowel under it

KEEP = [*range(0x20, 0x7F), *range(0xA0, 0x100), *range(0xE01, 0xE3B), *range(0xE3F, 0xE5C), 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2026]

for weight, name in (('Regular', 'bill-regular'), ('SemiBold', 'bill-semibold')):
    path = f'{src}/IBMPlexSansThaiLooped-{weight}.ttf'
    shaper = hb.Font(hb.Face(hb.Blob.from_file_path(path)))
    font = TTFont(path)
    order, glyf, hmtx = font.getGlyphOrder(), font['glyf'], font['hmtx']

    def shape(text):
        buffer = hb.Buffer()
        buffer.add_str(text)
        buffer.guess_segment_properties()
        hb.shape(shaper, buffer)
        return [(order[i.codepoint], p.x_offset, p.y_offset) for i, p in zip(buffer.glyph_infos, buffer.glyph_positions)]

    codes = {}
    for c, base in enumerate(PLACES):
        for m, marks in enumerate(MARKS):
            glyph = Glyph()
            glyph.numberOfContours = -1
            glyph.components = []
            for part, x, y in shape(base + marks)[1:]:
                piece = GlyphComponent()
                piece.glyphName, piece.x, piece.y, piece.flags = part, x, y, 0x4   # round to the grid
                glyph.components.append(piece)
            new = f'th{c}.{m}'
            glyf[new] = glyph
            glyph.recalcBounds(glyf)
            hmtx[new] = (0, glyph.xMin)
            codes[FIRST + c * STEP + m] = new
    for letter, code in CUT.items():
        codes[code] = shape(letter + 'ุ')[0][0]

    for code, width in GAPS.items():
        blank = Glyph()
        blank.numberOfContours = 0
        glyf[f'gap{width}'], hmtx[f'gap{width}'], codes[code] = blank, (width, 0), f'gap{width}'

    for table in font['cmap'].tables:
        if table.isUnicode():
            table.cmap.update(codes)

    # No room for layout rules in here: the PDF would not read them
    options = subset.Options(layout_features=[], hinting=False, name_IDs=[0, 1, 2, 3, 4, 5, 6, 13, 14], notdef_outline=True, drop_tables=['GSUB', 'GPOS', 'GDEF', 'DSIG', 'STAT', 'kern', 'meta'])
    worker = subset.Subsetter(options)
    worker.populate(unicodes=[*KEEP, *codes])
    worker.subset(font)

    # The licence keeps the name "Plex" for the originals
    style = 'SemiBold' if weight == 'SemiBold' else 'Regular'
    for record in font['name'].names:
        text = {1: 'Bill Thai Looped ' + style, 3: 'BillThaiLooped-' + style, 4: 'Bill Thai Looped ' + style, 6: 'BillThaiLooped-' + style}.get(record.nameID)
        if text:
            record.string = text
    font.save(f'{out}/{name}.ttf')
    print(name, len(font.getGlyphOrder()), 'glyphs')

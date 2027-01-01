"""Builds the two font subsets the renderer needs: fonts.py <inter> <lucide> <outdir>

Inter ships private-use glyphs and Lucide ships empty letters, so both hide parts of each
other when merged. Inter is reduced to Latin, Lucide to its icons, which are also lowered
to sit on the text's optical centre.
"""
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.ttLib.tables._g_l_y_f import GlyphCoordinates


def cut(src, codes, dst):
    opts = subset.Options(layout_features=[], name_IDs=[1, 2], notdef_outline=True)
    font = TTFont(src)
    for tag in ("GSUB", "GPOS"):  # Ligatures are not used, and Lucide's table does not parse.
        if tag in font:
            del font[tag]
    s = subset.Subsetter(opts)
    s.populate(unicodes=codes)
    s.subset(font)
    if "glyf" in font:
        shift = round(font["head"].unitsPerEm * 0.33)
        for g in font["glyf"].glyphs.values():
            if getattr(g, "numberOfContours", 0) > 0:
                g.coordinates = GlyphCoordinates([(x, y - shift) for x, y in g.coordinates])
                g.recalcBounds(font["glyf"])
    font.save(dst)


inter, lucide, out = sys.argv[1:]
Path(out).mkdir(parents=True, exist_ok=True)
cut(inter, list(range(0x20, 0x180)) + [0x2013, 0x2014, 0x2022], f"{out}/inter.otf")
cut(lucide, range(0xE000, 0xE900), f"{out}/icons.ttf")

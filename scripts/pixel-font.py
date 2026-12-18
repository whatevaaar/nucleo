"""Build Núcleo's original 5x7 display face. Requires fonttools."""
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from pathlib import Path
rows = """
0E11111F111111 1E11111E11111E 0F10101010100F 1E11111111111E 1F10101E10101F 1F10101E101010
0F10101711110F 1111111F111111 07020202020207 0701010101110E 11121418141211 1010101010101F
111B1515111111 11191513111111 0E11111111110E 1E11111E101010 0E11111115120D 1E11111E141211
0F10100E01011E 1F040404040404 1111111111110E 111111110A0A04 1111111515150A 11110A040A1111
11110A04040404 1F01020408101F
0E11131519110E 040C040404040E 0E11010204081F 1E01010E01011E 02060A121F0202 1F10101E01011E
0E10101E11110E 1F010204080808 0E11110E11110E 0E11110F01010E
00000000000000 0000000E000000 00040000040000 00000000000400 00000004000000 01010204081010
0004041F040400 04040404040004 0E110102040004 0400040810110E 04000404040404
"""
chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 -: .·/+!?¿¡'.replace(': ',':')
tiles=dict(zip(chars,[list(bytes.fromhex(r)) for r in rows.split()],strict=True))
for c,base in zip('ÁÉÍÓÚÑ','AEIOUN'):
    tiles[c]=([10,5] if c=='Ñ' else [2,4])+tiles[base]
glyphs={}; metrics={}; cmap={}
for c,rows in [('.notdef',[]),*tiles.items()]:
    key=c if len(c)>1 else 'uni%04X'%ord(c)
    if len(c)==1:cmap[ord(c)]=key
    pen=TTGlyphPen(None)
    edges=set()
    for j,row in enumerate(reversed(rows)):
        for x in range(5):
            if row & (16>>x):
                a,b=x*100,j*100
                points=[(a,b),(a,b+100),(a+100,b+100),(a+100,b),(a,b)]
                for start,end in zip(points,points[1:]):
                    if (end,start) in edges: edges.remove((end,start))
                    else: edges.add((start,end))
    # Trace only the outside edges to avoid subpixel seams inside a stroke.
    while edges:
        start,point=min(edges)
        pen.moveTo(start)
        edges.remove((start,point))
        while point!=start:
            pen.lineTo(point)
            edge=min(pair for pair in edges if pair[0]==point)
            edges.remove(edge)
            point=edge[1]
        pen.closePath()
    glyphs[key]=pen.glyph()
    metrics[key]=(400 if c in ' IÍ' else 600,0)
font=FontBuilder(1000,isTTF=True)
font.setupGlyphOrder(list(glyphs));font.setupCharacterMap(cmap);font.setupGlyf(glyphs)
font.setupHorizontalMetrics(metrics);font.setupHorizontalHeader(ascent=900, descent=-100)
font.setupNameTable(dict(familyName='Nucleo',styleName='Regular',fullName='Nucleo Regular',psName='Nucleo-Regular'))
font.setupOS2(sTypoAscender=900,sTypoDescender=-100,usWinAscent=900,usWinDescent=100)
font.setupPost()
font.font.flavor='woff'
font.save(Path(__file__).resolve().parents[1]/'src/app/nucleo.woff')

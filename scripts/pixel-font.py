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
# Lowercase has a five-pixel x-height and real descenders.
lower = """
00000e010f110f 10101e1111111e 00000f1010100f 01010f1111110f 00000e111f100e
0304040e040404 00000f11110f010e 10101e11111111 04000c0404040e 020006020202120c
10101214181412 0c04040404040e 00001a15151515 00001e11111111 00000e1111110e
00001e11111e1010 00000f11110f0101 00001619101010 00000f100e011e 04040e04040403
0000111111110f 00001111110a04 0000111115150a 0000110a040a11 00001111110f010e 00001f0204081f
"""
for c,r in zip('abcdefghijklmnopqrstuvwxyz',lower.split(),strict=True):
    tiles[c]=list(bytes.fromhex(r))
for c,base in zip('áéíóúñòü','aeiounou'):
    accent={'ñ':[10,5], 'ò':[8,4], 'ü':[10,0]}.get(c,[2,4])
    tiles[c]=accent+tiles[base][2:]
tiles['Ü']=[10,0]+tiles['U']
symbols = {
    ',':'0000000000060408', ';':'0004000000060408', "'":'04040800000000',
    '"':'0a0a0000000000', '(': '02040808080402', ')':'08040202020408',
    '[':'0e08080808080e', ']':'0e02020202020e', '=':'00001f001f0000',
    '<':'01020408040201', '>':'10080402040810', '%':'19190204081313',
    '&':'0c12140815120d', '#':'0a0a1f0a1f0a0a', '*':'00150e1f0e1500',
    '^':'040a1100000000', '_':'0000000000001f', '~':'00000915020000',
    '|':'04040404040404', '@':'0e11171517100f', '$':'040f140e051e04',
    '{':'03040408040403','}':'18040402040418','\\':'10100804020101','`':'08040000000000',
    '…':'00000000000015','×':'00110a040a1100','½':'111102040b1103',
    '≤':'0204080402001f','≥':'0804020408001f','→':'0004021f020400',
    '↓':'04040404150e04','↔':'00000a1f0a0000','↗':'001f0305091100',
    '↻':'0e11170110110e','⇒':'00041e011e0400','±':'00040e0400000e',
    '≈':'00091502091502','«':'00050912090500','»':'00141209121400',
    'º':'0e0a0e00000000','ª':'0e0e0f00000000','˘':'110e0000000000',
    'ϟ':'03060c1f060c08','ᴗ':'0000000011110e','っ':'00000e11010600',
    '⊙':'000e1115110e00','⌁':'00000815020000','▂':'00000000001f1f',
    '▄':'0000001f1f1f1f','▇':'1f1f1f1f1f1f1f','▰':'00000f1f1e0000',
    '▱':'00000f121e0000','▲':'0000040e1f0000','▶':'10181c1e1c1810',
    '▸':'00080c0e0c0800','▾':'00001f0e040000','◀':'0103070f070301',
    '◆':'00040e1f0e0400','◎':'0e1115110e0000','●':'000e1f1f1f0e00',
    '★':'04041f0e0e1100','♪':'06050404041c1c','⚙':'0004151b150400',
    '⚠':'04040e1b1f1b1f','✓':'000102120a0400','✦':'0004041f040400',
}
for c,r in symbols.items():
    tiles[c]=list(bytes.fromhex(r))
for c in '−–—':
    tiles[c]=tiles['-']
tiles['　']=tiles[' ']
glyphs={}; metrics={}; cmap={}
for c,rows in [('.notdef',[]),*tiles.items()]:
    key=c if len(c)>1 else 'uni%04X'%ord(c)
    if len(c)==1:cmap[ord(c)]=key
    pen=TTGlyphPen(None)
    edges=set()
    for j,row in enumerate(reversed(rows)):
        for x in range(5):
            if row & (16>>x):
                a,b=x*100,(j-int(c in 'gjpqy,;'))*100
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
    metrics[key]=(400 if c in ' IÍilí' else 600,0)
font=FontBuilder(1000,isTTF=True)
font.setupGlyphOrder(list(glyphs));font.setupCharacterMap(cmap);font.setupGlyf(glyphs)
font.setupHorizontalMetrics(metrics);font.setupHorizontalHeader(ascent=900, descent=-100)
font.setupNameTable(dict(familyName='Nucleo',styleName='Regular',fullName='Nucleo Regular',psName='Nucleo-Regular'))
font.setupOS2(sTypoAscender=900,sTypoDescender=-100,usWinAscent=900,usWinDescent=100)
font.setupPost()
font.font.flavor='woff'
font.save(Path(__file__).resolve().parents[1]/'src/app/nucleo.woff')

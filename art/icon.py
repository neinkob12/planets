"""Draws the tab icon and the home screen icon (Dr. Babsi in 16 by 16 pixels). Run: python3 art/icon.py"""
import base64, io, re
from PIL import Image
C = {'.': '#123a4c', 'o': '#1c5a68', 'h': '#e8bc50', 'H': '#fce8a0', 'd': '#a87420', 'f': '#fcd4b8', 'F': '#e4a484', 'g': '#14141c', 'w': '#ffffff', 'b': '#28507c', 'r': '#b82030', 'c': '#f4f2ea', 'p': '#e04058'}
ART = '''
.....oooooo.....
...oohhhhhhoo...
..ohHHhhhhhhho..
.ohHHhhhhhhhhdo.
.ohHhhhffhhhhdo.
ohhhhffffffhhhdo
ohhggggffgggghdo
ohhgwbggggbwghdo
ohhgwwgffgwwghdo
ohhfggfffFggfhdo
ohhpfrffffrFphdo
.ohhffrrrrfFhdo.
.ohhhffffFFhhdo.
..odccfFFFccdo..
..cccccrrccccc..
.cccccccccccccc.
'''.split()
small = Image.new('RGB', (16, 16)); small.putdata([tuple(int(C[ch][i:i + 2], 16) for i in (1, 3, 5)) for row in ART for ch in row])
def png(size, name=None):
    b = io.BytesIO(); small.resize((size, size), Image.NEAREST).save(b, 'PNG', optimize=True)
    if name: open(name, 'wb').write(b.getvalue())
    return b.getvalue()
png(192, 'worker/icons/icon.png')
tag = '<link rel="icon" type="image/png" href="data:image/png;base64,' + base64.b64encode(png(32)).decode() + '">\n<link rel="apple-touch-icon" href="/icon.png">'
page = open('index.html').read(); page = re.sub(r'<link rel="icon".*?>\n(<link rel="apple-touch-icon".*?>\n)?', '', page)
open('index.html', 'w').write(page.replace('</title>\n', '</title>\n' + tag + '\n', 1))

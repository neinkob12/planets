"""Draws the tab icon and the home screen icon (Saturn from the start screen in 16 by 16 pixels). Run: python3 art/icon.py"""
import base64, io, re
from PIL import Image
C = {'.': '#0a0a18', 's': '#ffffff', 'b': '#7078a0', 'l': '#f0b078', 'o': '#d07c3c', 'd': '#9c5024', 'D': '#5a2c14', 'r': '#f4e0a8', 'R': '#b89c64'}
ART = '''
..s.........b...
................
.....llooo......
RR..lllooood...s
rrRllllooooodd..
r.rrlllooooodd..
rr.llooooooddD..
.rrlooooooodDD..
..rrrooooodddDrR
b..Rrrroooddd.rr
....dRrrrrdDD.rr
.....dDRrrrrrrrr
......dDDRRrrrR.
..s.............
............s...
.....b..........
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

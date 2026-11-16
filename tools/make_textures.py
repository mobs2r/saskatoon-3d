"""Make low-res PSX textures from our CC0 photo packs (copies; sources untouched)."""
import zipfile, io, math, random, glob
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance, ImageOps
A = '/home/box/assets/cc0'; OUT = 'web/tex/'
rnd = random.Random(7)
def zimg(z, pat):
    zf = zipfile.ZipFile(z)
    n = [n for n in zf.namelist() if pat in n][0]
    return Image.open(io.BytesIO(zf.read(n))).convert('RGB')
def tile(im, s): return im.resize((s, s), Image.LANCZOS)
def tint(im, rgb, k=1.0):
    a = np.asarray(im).astype(np.float32) / 255; g = a.mean(-1, keepdims=True)
    t = np.array(rgb, np.float32)[None, None] / 255
    o = (g / max(g.mean(), 1e-3)) * t * k
    return Image.fromarray(np.clip(o * 255, 0, 255).astype(np.uint8))
def save(im, name): im.save(OUT + name); return im
asphalt = zimg(f'{A}/cgbookcase/asphalt-01/Asphalt01_MR_2K.zip', 'BaseColor')
asph2 = zimg(f'{A}/ambientcg/Asphalt026C/Asphalt026C_2K-JPG.zip', 'Color')
concrete = zimg(f'{A}/ambientcg/Concrete034/Concrete034_2K-JPG.zip', 'Color')
ground = zimg(f'{A}/ambientcg/Ground054/Ground054_2K-JPG.zip', 'Color')
plaster = zimg(f'{A}/ambientcg/Plaster003/Plaster003_2K-JPG.zip', 'Color')
bricks = zimg(f'{A}/ambientcg/Bricks059/Bricks059_2K-JPG.zip', 'Color')
dirt = zimg(f'{A}/cgbookcase/dirt-01/Dirt01_MR_2K.zip', 'BaseColor')
shingle_wood = zimg(f'{A}/cgbookcase/old-wooden-wall-01/OldWoodenWall01_MR_2K.zip', 'BaseColor')
brick2 = Image.open(f'{A}/polyhaven/brick_wall_001/brick_wall_001_diffuse_2k.jpg').convert('RGB')
cwall = zimg(f'{A}/cgbookcase/concrete-wall-01/ConcreteWall01_MR_2K.zip', 'BaseColor')
rock = zimg(f'{A}/ambientcg/Rock030/Rock030_2K-JPG.zip', 'Color')
metal = zimg(f'{A}/ambientcg/Metal032/Metal032_2K-JPG.zip', 'Color')

# --- ground set (128px) ---
save(ImageEnhance.Brightness(tile(asphalt, 128)).enhance(0.62), 'asphalt.png')     # wet, darker
save(ImageEnhance.Brightness(tile(asph2, 128)).enhance(0.9), 'asphalt_old.png')
save(tile(concrete, 128), 'concrete.png')
save(tint(tile(ground, 128), (150, 140, 95)), 'grass_dormant.png')                   # November lawn: khaki
save(tint(tile(dirt, 128), (120, 105, 85)), 'dirt.png')
sn = tint(tile(plaster, 128), (236, 240, 248)); save(sn, 'snow.png')
save(tint(tile(rock, 128), (128, 124, 116)), 'rock.png')
# leaf litter: photo ground + stamped leaf blobs (yellow/brown)
ll = tint(tile(ground, 128), (120, 95, 60)); d = ImageDraw.Draw(ll)
for _ in range(420):
    x, y = rnd.randrange(128), rnd.randrange(128); r = rnd.choice([1, 1, 2, 2, 3])
    c = rnd.choice([(196, 150, 40), (170, 110, 30), (140, 80, 30), (210, 180, 70), (120, 70, 35)])
    d.ellipse([x - r, y - r // 2 - 1, x + r, y + r // 2 + 1], fill=c)
save(ll, 'leaves.png')
# water + ice
w = tint(tile(plaster, 128), (42, 52, 54)); save(w, 'water.png')
save(tint(tile(plaster, 128), (205, 215, 222)), 'ice.png')

# --- facade atlas: 4x4 cells of 64px; each cell = one storey bay (≈3.2 m wide x 3 m tall) ---
C = 64
def siding(col):
    base = tint(tile(plaster, C), col)
    a = np.asarray(base).astype(np.float32)
    for y in range(C):
        if y % 6 == 5: a[y] *= 0.72
        elif y % 6 == 0: a[y] *= 1.08
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
def stucco(col): return tint(tile(plaster.crop((0, 0, 700, 700)), C), col)
def brick(img, col=None): b = tile(img.crop((0, 0, 900, 900)), C); return tint(b, col) if col else b
def window(cell, kind='house', w=22, h=26, y0=18, trim=(235, 232, 225)):
    d = ImageDraw.Draw(cell); x0 = (C - w) // 2
    if kind == 'garage':
        d.rectangle([8, 22, 55, 63], fill=(205, 200, 190)); [d.line([8, y, 55, y], fill=(160, 155, 148)) for y in range(28, 63, 8)]; return cell
    if kind == 'grid':
        for i in range(2):
            for j in range(1):
                xx = 6 + i * 30; d.rectangle([xx, 14, xx + 22, 50], fill=(60, 72, 84)); d.rectangle([xx, 14, xx + 22, 22], fill=(120, 138, 150))
        return cell
    if kind == 'glass':
        d.rectangle([0, 0, C, C], fill=(70, 88, 100)); d.rectangle([0, 0, C, 6], fill=(150, 156, 160))
        for x in range(0, C, 16): d.line([x, 0, x, C], fill=(150, 156, 160))
        for y in range(0, C, 16): d.polygon([(0, y + 8), (C, y), (C, y + 3), (0, y + 11)], fill=(98, 118, 130))
        return cell
    if kind == 'store':
        d.rectangle([4, 10, 59, 58], fill=(50, 60, 66)); d.rectangle([4, 10, 59, 14], fill=(120, 40, 34)); d.rectangle([24, 30, 38, 63], fill=(70, 50, 40)); return cell
    d.rectangle([x0 - 3, y0 - 3, x0 + w + 3, y0 + h + 4], fill=trim)
    d.rectangle([x0, y0, x0 + w, y0 + h], fill=(48, 58, 66))
    d.polygon([(x0, y0 + h * 0.65), (x0 + w, y0 + h * 0.2), (x0 + w, y0 + h * 0.45), (x0, y0 + h * 0.9)], fill=(92, 106, 116))
    d.line([x0 + w // 2, y0, x0 + w // 2, y0 + h], fill=trim, width=2); d.line([x0, y0 + h // 2, x0 + w, y0 + h // 2], fill=trim, width=2)
    return cell
cells = [
 window(siding((236, 233, 222))), window(siding((214, 196, 160))), window(siding((170, 186, 196))), window(siding((168, 168, 160))),
 window(siding((224, 206, 140))), window(siding((150, 166, 136)), trim=(245, 245, 240)), window(stucco((222, 212, 186))), window(stucco((186, 182, 172))),
 window(brick(bricks)), window(brick(brick2)), window(tint(tile(shingle_wood, C), (150, 130, 110))), window(siding((190, 120, 100)), trim=(240, 236, 226)),
 window(brick(bricks), 'store'), window(tint(tile(cwall, C), (190, 186, 178)), 'grid'), window(Image.new('RGB', (C, C)), 'glass'), window(siding((200, 196, 186)), 'garage'),
]
atlas = Image.new('RGB', (C * 4, C * 4))
for i, c in enumerate(cells): atlas.paste(c, ((i % 4) * C, (i // 4) * C))
save(atlas, 'facades.png')
# --- roofs atlas 2x2 of 64: asphalt shingles dark grey, brown, black-green ; flat gravel ---
def shingles(col):
    b = tint(tile(asph2, C), col); a = np.asarray(b).astype(np.float32)
    for y in range(C):
        row = y // 8; off = (row % 2) * 6
        if y % 8 == 7: a[y] *= 0.55
        for x in range(C):
            if (x + off) % 12 == 0 and y % 8 < 7: a[y, x] *= 0.7
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
roofs = [shingles((80, 80, 82)), shingles((96, 78, 64)), shingles((60, 66, 64)), tint(tile(dirt, C), (110, 108, 104))]
ra = Image.new('RGB', (C * 2, C * 2))
for i, c in enumerate(roofs): ra.paste(c, ((i % 2) * C, (i // 2) * C))
save(ra, 'roofs.png')
save(tint(tile(metal, 64), (96, 150, 120)), 'copper.png')
save(tint(tile(metal, 64), (150, 158, 160)), 'steel.png')
save(tint(tile(cwall, 64), (170, 168, 162)), 'bridge_concrete.png')

# --- trees: bare-branch cards (RGBA 128) per species, with sparse late leaves ---
def branch(d, x, y, ang, ln, wd, depth, spread, shrink, leafc, leafp, bark):
    if depth == 0 or ln < 2:
        if rnd.random() < leafp:
            r = rnd.uniform(1.0, 2.2); d.ellipse([x - r, y - r, x + r, y + r], fill=rnd.choice(leafc))
        return
    x2 = x + math.cos(ang) * ln; y2 = y - math.sin(ang) * ln
    d.line([x, y, x2, y2], fill=bark, width=max(1, int(wd)))
    n = 2 if rnd.random() < .7 else 3
    for k in range(n):
        a2 = ang + rnd.uniform(-spread, spread) + (k - (n - 1) / 2) * spread * 0.6
        branch(d, x2, y2, a2, ln * rnd.uniform(shrink - .08, shrink + .05), wd * .68, depth - 1, spread, shrink, leafc, leafp, bark)
gold = [(214, 170, 40, 255), (190, 140, 30, 255), (226, 196, 80, 255), (160, 110, 40, 255)]
def card(name, trunk_len, spread, shrink, depth, leafp, ang0=math.pi / 2, n_main=1, bark=(58, 50, 44, 255), size=128):
    im = Image.new('RGBA', (size, size), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for m in range(n_main):
        a = ang0 + (m - (n_main - 1) / 2) * 0.32
        branch(d, size / 2, size - 1, a, trunk_len, 5 * size / 128, depth, spread, shrink, gold, leafp, bark)
    im.save(OUT + f'tree_{name}.png')
card('elm', 66, 0.42, 0.78, 9, 0.05, n_main=3, bark=(92, 84, 76, 255), size=256)     # vase: several leaders splaying out
card('ash', 60, 0.55, 0.74, 9, 0.025, n_main=2, bark=(98, 92, 84, 255), size=256)
card('poplar', 60, 0.25, 0.80, 9, 0.12, n_main=2, bark=(132, 128, 116, 255), size=256)   # cottonwood/aspen, pale bark, more gold left
card('shrub', 22, 0.6, 0.72, 6, 0.08, n_main=3, bark=(128, 108, 88, 255), size=256)
# spruce: dark green tiers with snow on top edges
im = Image.new('RGBA', (128, 128), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
for i in range(14):
    y = 8 + i * 8; wdt = 6 + i * 4
    d.polygon([(64, y - 6), (64 - wdt, y + 8), (64 + wdt, y + 8)], fill=(30 + rnd.randint(0, 12), 52 + rnd.randint(0, 14), 36, 255))
    d.line([(64 - wdt * .7, y + 4), (64, y - 4), (64 + wdt * .6, y + 5)], fill=(230, 236, 240, 255) if i % 3 == 0 else (44, 66, 46, 255), width=1)
d.rectangle([61, 118, 67, 127], fill=(60, 44, 34, 255)); im.save(OUT + 'tree_spruce.png')
bark = Image.open('assets_src/qnature/glTF/Bark_NormalTree.png').convert('RGB'); save(tint(tile(bark, 32), (78, 70, 62)), 'bark.png')

# --- props ---
im = Image.new('RGB', (64, 32), (230, 230, 230)); d = ImageDraw.Draw(im)
for x in range(-32, 64, 12): d.polygon([(x, 32), (x + 6, 32), (x + 22, 0), (x + 16, 0)], fill=(230, 100, 20))
save(im, 'sawhorse.png')
im = Image.new('RGB', (64, 32), (240, 240, 236)); d = ImageDraw.Draw(im); d.rectangle([1, 1, 62, 30], outline=(20, 20, 20))
d.text((7, 4), 'ROAD', fill=(10, 10, 10)); d.text((7, 16), 'CLOSED', fill=(10, 10, 10)); save(im, 'sign_closed.png')
im = Image.new('RGB', (128, 16), (250, 210, 0)); d = ImageDraw.Draw(im)
for x in range(0, 128, 64): d.text((x + 6, 2), 'CAUTION', fill=(10, 10, 10))
save(im, 'caution.png')
save(tile(concrete, 64), 'jersey.png')
# character texture downsample
ch = Image.open('assets_src/ubc/Universal Base Characters[Standard]/Base Characters/Godot - UE/T_Superhero_Male_Dark.png').convert('RGB')
save(ch.resize((128, 128), Image.LANCZOS), 'char.png')
# sky: overcast November from Poly Haven kloppenheim_02 (RGBE decode) -> LDR 512x256, desaturated
def read_hdr(p):
    b = open(p, 'rb').read(); i = b.index(b'\n\n') + 2; j = b.index(b'\n', i); hdr = b[i:j].split(); h, w = int(hdr[1]), int(hdr[3]); pos = j + 1
    out = np.zeros((h, w, 4), np.uint8)
    for y in range(h):
        pos += 4; row = np.zeros((4, w), np.uint8)
        for c in range(4):
            x = 0
            while x < w:
                n = b[pos]; pos += 1
                if n > 128: n -= 128; row[c, x:x + n] = b[pos]; pos += 1
                else: row[c, x:x + n] = np.frombuffer(b[pos:pos + n], np.uint8); pos += n
                x += n
        out[y] = row.T
    e = out[..., 3].astype(np.float32); f = np.where(e > 0, np.ldexp(1.0, (e - 136).astype(int)), 0)
    return out[..., :3].astype(np.float32) * f[..., None]
hdr = read_hdr(f'{A}/polyhaven/kloppenheim_02/kloppenheim_02_2k.hdr')
ldr = hdr / (1 + hdr); ldr = ldr / np.percentile(ldr, 99.5); g = ldr.mean(-1, keepdims=True)
ldr = g * 0.75 + ldr * 0.25; ldr = np.clip(ldr * np.array([0.92, 0.95, 1.02]) ** 1, 0, 1) ** 0.9
sky = Image.fromarray((ldr * 255).astype(np.uint8)).resize((512, 256), Image.LANCZOS); save(sky, 'sky.png')
print('textures ok')

# --- clothing atlas for the player (2x2 of 64): parka, denim, boots, toque ---
fab = zimg(f'{A}/ambientcg/Fabric026/Fabric026_2K-JPG.zip', 'Color')
lea = zimg(f'{A}/ambientcg/Leather037/Leather037_2K-JPG.zip', 'Color')
den = Image.open(glob.glob('/workspace/codcity-assets3/polyhaven/denim_fabric/*diff*')[0]).convert('RGB')
parka = tint(tile(fab, 64), (52, 64, 58)); a = np.asarray(parka).astype(np.float32)
for y in range(64):
    if y % 11 == 0: a[y] *= 0.6
    elif y % 11 in (4, 5, 6): a[y] *= 1.12
parka = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
denim = ImageEnhance.Brightness(tile(den, 64)).enhance(0.85)
boots = tint(tile(lea, 64), (70, 52, 38))
toque = tint(tile(fab, 64), (150, 36, 34)); dt = ImageDraw.Draw(toque); dt.rectangle([0, 40, 64, 48], fill=(228, 220, 205))
cl = Image.new('RGB', (128, 128))
for i, c in enumerate([parka, denim, boots, toque]): cl.paste(c, ((i % 2) * 64, (i // 2) * 64))
save(cl, 'clothes.png'); print('clothes ok')

# --- player detail + skateboard + bench planks ---
f = tile(fab, 64).convert('L'); fa = np.asarray(f).astype(np.float32); fa = 0.82 + (fa - fa.mean()) / (fa.std() + 1e-3) * 0.07
Image.fromarray(np.clip(fa * 255, 0, 255).astype(np.uint8)).convert('RGB').save(OUT + 'fabric.png')
bd = Image.new('RGB', (32, 128), (30, 30, 32)); d = ImageDraw.Draw(bd)
for y in range(0, 128, 4): d.line([0, y, 31, y], fill=(36, 36, 38))
d.rectangle([4, 30, 27, 98], fill=(170, 40, 30)); d.text((7, 56), 'YXE', fill=(240, 220, 120)); bd.save(OUT + 'board.png')
planks = zimg(f'{A}/ambientcg/Planks037B/Planks037B_2K-JPG.zip', 'Color'); save(tile(planks, 64), 'planks.png')
print('extra ok')

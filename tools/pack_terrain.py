"""שכבות קרקע טבעית ל-tex/pbr (צבע יחסי סביב 1, נורמל ב-RG וחספוס ב-B), באותו פורמט כמו pack_pbr.py.
soil/crack/gravel = Poly Haven (CC0): gravelly_sand, dry_ground_rocks, rocky_trail. straw/needle = נוצרים כאן (גבעול-גבעול, עם מפת גובה).
הרצה: python tools/pack_terrain.py <תיקיית מקורות עם tx/> tex/pbr"""
import numpy as np, sys, os
from PIL import Image, ImageDraw
SRC, O = sys.argv[1], sys.argv[2]; N = 1024
def save(n, c, nx, ny, r, q=(80, 82)):
    Image.fromarray((np.clip(c * .5, 0, 1) ** (1 / 2.2) * 255).astype('uint8')).save(f'{O}/{n}_c.webp', quality=q[0], method=6)
    Image.fromarray(np.dstack([nx, ny, r]).clip(0, 255).astype('uint8')).save(f'{O}/{n}_n.webp', quality=q[1], method=6)
    print(n, os.path.getsize(f'{O}/{n}_c.webp') // 1000, os.path.getsize(f'{O}/{n}_n.webp') // 1000)
def flatten(c, k=.85):  # מוריד כתמים גדולים, שחוזרים על עצמם בכל אריח
    y = c.mean(2); F = np.fft.fft2(y); f = np.fft.fftfreq(N) * N; g = np.exp(-(f[:, None] ** 2 + f[None, :] ** 2) / (2 * 3.2 ** 2)); lo = np.real(np.fft.ifft2(F * g))
    return c / (1 + k * (lo[..., None] / lo.mean() - 1))
for n, s, con, sat in [('soil', 'gravelly_sand', 1.25, .7), ('crack', 'dry_ground_rocks', 1.05, .75), ('gravel', 'rocky_trail', 1.1, .7)]:
    op = lambda k, m='RGB': np.asarray(Image.open(f'{SRC}/tx/{s}_{k}.jpg').convert(m).resize((N, N), Image.LANCZOS), float)
    c = (op('c') / 255) ** 2.2 * (.35 + .65 * op('a', 'L')[..., None] / 255); c = flatten(c / c.mean((0, 1)))
    y = (c * [.3, .59, .11]).sum(2, keepdims=True); c = np.maximum(y + (c - y) * sat, .001) ** con; c /= c.mean((0, 1))
    nn = op('n'); r = op('r', 'L'); save(n, c, nn[..., 0], nn[..., 1], r / r.mean() * 128)
def strands(seed, cnt, ln, wd, dark, bend, hue, under):
    """מצייר גבעולים מלמטה למעלה, כל אחד עם גובה משלו; חוזר (גובה, צבע) בלי תפרים"""
    R = np.random.default_rng(seed); SS = 2; M = N * SS; H = Image.new('F', (M, M), 0.); C = Image.new('RGB', (M, M), under); dh, dc = ImageDraw.Draw(H), ImageDraw.Draw(C)
    for i in range(cnt):
        f = i / cnt; x, y = R.random(2) * M; a = R.random() * 6.283; L = ln * SS * (.4 + R.random() * .9); w = max(1, int(round(wd * SS * (.6 + R.random() * .8)))); b = (R.random() - .5) * bend
        P = [(x + np.cos(a + b * t) * L * t, y + np.sin(a + b * t) * L * t) for t in (0, .25, .5, .75, 1)]; l = dark + (1 - dark) * f ** .8 * (.7 + .5 * R.random()); hh = hue[R.integers(len(hue))]; col = tuple(int(min(255, q * l)) for q in hh); z = .15 + f * .85
        for ox in (-M, 0, M):
            if not -L < x + ox < M + L: continue
            for oy in (-M, 0, M):
                if not -L < y + oy < M + L: continue
                Q = [(p + ox, q + oy) for p, q in P]; dh.line(Q, fill=z, width=w); dc.line(Q, fill=col, width=w)
    h = np.asarray(H.resize((N, N), Image.BOX), float); c = np.asarray(C.resize((N, N), Image.BOX), float) / 255
    return h, c
for n, a in [('straw', (3, 21000, 60, 2.3, .3, 1.1, [(236, 205, 138), (214, 180, 112), (244, 222, 170), (196, 158, 98), (170, 140, 92)], (58, 42, 26))), ('needle', (8, 26000, 34, 1.6, .5, .7, [(170, 116, 70), (142, 92, 56), (190, 140, 92), (112, 78, 52), (150, 122, 84), (96, 92, 58)], (96, 68, 44)))]:
    h, c = strands(*a); R = np.random.default_rng(5)
    if n == 'needle':  # כמה עלים וקליפות בין המחטים
        im = Image.fromarray((c * 255).astype('uint8')); hi = Image.fromarray(h.astype('float32')); d, e = ImageDraw.Draw(im), ImageDraw.Draw(hi)
        for i in range(420):
            x, y = R.random(2) * N; r = 4 + R.random() * 9; q = .35 + R.random() * .4; an = R.random() * 6.283; t = np.linspace(0, 6.283, 14); px, py = np.cos(t) * r, np.sin(t) * r * q; X = x + px * np.cos(an) - py * np.sin(an); Y = y + px * np.sin(an) + py * np.cos(an); k = .55 + R.random() * .6; col = tuple(int(v * k) for v in [(176, 122, 70), (128, 98, 70), (150, 80, 48), (120, 112, 66)][R.integers(4)])
            for ox in (-N, 0, N):
                for oy in (-N, 0, N):
                    if -20 < x + ox < N + 20 and -20 < y + oy < N + 20: P = list(zip(X + ox, Y + oy)); d.polygon(P, fill=col); e.polygon(P, fill=1.)
        c = np.asarray(im, float) / 255; h = np.asarray(hi, float)
    c = c ** 2.2; bl = (np.roll(h, 1, 0) + np.roll(h, -1, 0) + np.roll(h, 1, 1) + np.roll(h, -1, 1) + h) / 5; ao = np.clip(.45 + .75 * bl, .4, 1.1); c = c * ao[..., None]; c = flatten(c / c.mean((0, 1)), .9); c /= c.mean((0, 1))
    k = 1.5; dx = (np.roll(bl, -1, 1) - np.roll(bl, 1, 1)) * k; dy = (np.roll(bl, -1, 0) - np.roll(bl, 1, 0)) * k; l = np.sqrt(dx * dx + dy * dy + 1); save(n, c, 127.5 - dx / l * 127.5, 127.5 + dy / l * 127.5, 122 + 14 * (1 - bl))

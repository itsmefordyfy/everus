"""The EverUs app icon (owner's request, 2026-11-22: "Update the app's icon"), drawn from the traced mark
(logo-vector.py) so every size is crisp: the interlocked-hearts mark in soft blush on the brand burgundy, flat (the
design brief avoids gradients; iOS 26 adds its own glass).

Writes:
  assets/images/icon.png                     1024 px, opaque (iOS and the store)
  assets/images/android-icon-foreground.png  1024 px, transparent, the mark inside the adaptive safe zone
  assets/images/android-icon-background.png  1024 px, burgundy
  assets/images/android-icon-monochrome.png  1024 px, the mark in white (Android 13 themed icons)
  assets/images/favicon.png                  48 px (web)

usage: python3 -I scripts/evy/app-icon.py assets/brand/everus-mark-source.png   (needs pillow, numpy, scipy, potracer)
"""
import importlib.util, os, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '../..')
spec = importlib.util.spec_from_file_location('logo_vector', os.path.join(HERE, 'logo-vector.py'))
lv = importlib.util.module_from_spec(spec)
sys.argv = [sys.argv[0], sys.argv[1]]
spec.loader.exec_module(lv)

BURGUNDY = (113, 59, 76)
BLUSH = (247, 233, 238)
SIZE = 1024


def mark(width, color):
    mask = lv.mark_mask()
    paths = lv.trace(mask)
    import numpy as np
    ys, xs = np.nonzero(mask)
    bbox = (xs.min(), ys.min(), xs.max(), ys.max())
    return lv.render(paths, bbox, width, color)


def place(canvas, art, nudge_up=0.02):
    x = (canvas.width - art.width) // 2
    y = (canvas.height - art.height) // 2 - int(canvas.height * nudge_up)
    canvas.alpha_composite(art, (x, y))
    return canvas


def main():
    out = lambda name: os.path.join(ROOT, 'assets/images', name)
    # iOS: the mark at 58% of the width, a touch above centre (a heart reads low otherwise).
    icon = place(Image.new('RGBA', (SIZE, SIZE), BURGUNDY + (255,)), mark(int(SIZE * 0.58), BLUSH))
    icon.convert('RGB').save(out('icon.png'))
    # Android adaptive: 108 dp with a 66 dp safe circle; the mark fits in 44% of the width.
    place(Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0)), mark(int(SIZE * 0.44), BLUSH)).save(out('android-icon-foreground.png'))
    Image.new('RGB', (SIZE, SIZE), BURGUNDY).save(out('android-icon-background.png'))
    place(Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0)), mark(int(SIZE * 0.44), (255, 255, 255))).save(out('android-icon-monochrome.png'))
    icon.convert('RGB').resize((48, 48), Image.LANCZOS).save(out('favicon.png'))
    print('icons written')


if __name__ == '__main__':
    main()

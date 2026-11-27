"""Traces the EverUs mark (two interlocked heart loops) into vector curves and draws every size of it from them.

Source (2026-11-23, owner: "The everus icon is pixelated, please recreate the icon and the splashscreen using gemini"):
assets/brand/everus-mark-source.png, the same mark redrawn cleanly by Gemini (gemini-3.1-flash-image, 2048 px, black on
white, from the old mark as reference). The first version (2026-11-22) was traced from an 87 px crop of the owner's
sheet, which left the curves lumpy and the icon looking pixelated.

Steps: ink = darkness against the paper, lightly blurred and thresholded; only the largest shape kept; made exactly
symmetric (the left half mirrored about the mark's own axis); traced with potrace (Bezier curves); written as
assets/brand/everus-mark.svg and src/components/logo-mark-path.ts (the in-app LogoMark), then rasterised with 4x
supersampling (even-odd fill, so the loops' insides stay open) into:
  assets/images/logo-splash.png          burgundy mark, 1024 px wide (the splash)
  assets/images/logo-splash-dark.png     dark-theme rose mark, 1024 px wide (the dark splash)
  assets/images/evy/logo-mark.png        white mark, 512 px wide (tinted in the app)

usage: python3 -I scripts/evy/logo-vector.py assets/brand/everus-mark-source.png   (needs pillow, numpy, scipy, potracer)
"""
import os, sys
import numpy as np
import potrace
from PIL import Image, ImageChops, ImageDraw
from scipy import ndimage as ndi

SHEET = sys.argv[1]
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..')
UP = 1
BURGUNDY = (113, 59, 76)
DARK_ROSE = (214, 154, 169)  # dark theme primary, for the dark splash on #19171C


def symmetric(mask):
    """The mark is symmetric by design; the drawing is a pixel or two off. Find the axis that matches best, then mirror
    the left half onto the right."""
    ys, xs = np.nonzero(mask)
    centre = (xs.min() + xs.max()) / 2
    best, best_axis = None, centre
    for axis in np.arange(centre - 6, centre + 6.5, 0.5):
        flipped = np.zeros_like(mask)
        mx = np.round(2 * axis - xs).astype(int)
        ok = (mx >= 0) & (mx < mask.shape[1])
        flipped[ys[ok], mx[ok]] = True
        score = (flipped ^ mask).sum()
        if best is None or score < best:
            best, best_axis = score, axis
    out = mask.copy()
    cols = np.arange(mask.shape[1])
    right = cols > best_axis
    src = np.round(2 * best_axis - cols[right]).astype(int)
    keep = (src >= 0) & (src < mask.shape[1])
    out[:, cols[right][keep]] = mask[:, src[keep]]
    out[:, cols[right][~keep]] = False
    return out


def mark_mask():
    ink = 255 - np.array(Image.open(SHEET).convert('L')).astype(np.float32)
    a = ndi.gaussian_filter(ink / 255, 1.5)
    mask = a > 0.5
    labels, n = ndi.label(mask)
    if n > 1:  # specks from the JPEG: keep the mark itself
        sizes = ndi.sum(np.ones_like(labels), labels, range(1, n + 1))
        mask = labels == (int(np.argmax(sizes)) + 1)
    return symmetric(mask)


def trace(mask):
    # potracer treats False as ink, so the mark goes in inverted.
    return potrace.Bitmap(~mask).trace(turdsize=200, alphamax=1.1, opticurve=True, opttolerance=0.4)


def xy(point):
    return (point.x, point.y)


def flatten(curve, steps=24):
    points = [xy(curve.start_point)]
    for seg in curve.segments:
        if seg.is_corner:
            points += [xy(seg.c), xy(seg.end_point)]
        else:
            p0, (c1, c2, p3) = points[-1], (xy(seg.c1), xy(seg.c2), xy(seg.end_point))
            for i in range(1, steps + 1):
                t = i / steps
                u = 1 - t
                points.append((u**3 * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t**3 * p3[0],
                               u**3 * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t**3 * p3[1]))
    return [(float(x), float(y)) for x, y in points]


def svg(paths, w, h):
    d = []
    for curve in paths:
        s0 = curve.start_point
        parts = [f'M{s0.x:.2f},{s0.y:.2f}']
        for seg in curve.segments:
            e = seg.end_point
            if seg.is_corner:
                parts.append(f'L{seg.c.x:.2f},{seg.c.y:.2f}L{e.x:.2f},{e.y:.2f}')
            else:
                parts.append(f'C{seg.c1.x:.2f},{seg.c1.y:.2f} {seg.c2.x:.2f},{seg.c2.y:.2f} {e.x:.2f},{e.y:.2f}')
        d.append(''.join(parts) + 'Z')
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}">'
            f'<path fill="#713B4C" fill-rule="evenodd" d="{" ".join(d)}"/></svg>\n')


def render(paths, bbox, width, color):
    x0, y0, x1, y1 = bbox
    scale = width / (x1 - x0)
    height = round((y1 - y0) * scale)
    ss = 4
    canvas = Image.new('L', (width * ss, height * ss), 0)
    for curve in paths:
        layer = Image.new('L', canvas.size, 0)
        ImageDraw.Draw(layer).polygon([((x - x0) * scale * ss, (y - y0) * scale * ss) for x, y in flatten(curve)], fill=255)
        canvas = ImageChops.logical_xor(canvas.convert('1'), layer.convert('1')).convert('L')
    alpha = canvas.resize((width, height), Image.LANCZOS)
    out = Image.new('RGBA', (width, height), color + (0,))
    out.putalpha(alpha)
    return out


def main():
    mask = mark_mask()
    paths = trace(mask)
    ys, xs = np.nonzero(mask)
    pad = 40
    bbox = (xs.min() - pad, ys.min() - pad, xs.max() + pad, ys.max() + pad)
    w, h = bbox[2] - bbox[0], bbox[3] - bbox[1]
    shifted = svg(paths, mask.shape[1], mask.shape[0]).replace('viewBox="0 0', f'viewBox="{bbox[0]} {bbox[1]}').replace(f' {mask.shape[1]} {mask.shape[0]}"', f' {w} {h}"')
    open(os.path.join(ROOT, 'assets/brand/everus-mark.svg'), 'w').write(shifted)
    d = shifted.split(' d="')[1].split('"')[0]
    open(os.path.join(ROOT, 'src/components/logo-mark-path.ts'), 'w').write(
        "/**\n * The EverUs mark (two interlocked hearts) as vector curves, traced by scripts/evy/logo-vector.py from Gemini's clean\n"
        " * redraw (assets/brand/everus-mark-source.png; assets/brand/everus-mark.svg is the same drawing). Drawn with\n"
        " * react-native-svg, so it is sharp at any size. Filled with the even-odd rule so the loops stay open. Generated: don't\n"
        " * edit by hand, re-run the script.\n */\n"
        f"export const LOGO_VIEWBOX = '{bbox[0]} {bbox[1]} {w} {h}';\n"
        f"export const LOGO_ASPECT = {w} / {h};\n"
        f"export const LOGO_PATH =\n  '{d}';\n")
    render(paths, bbox, 1024, BURGUNDY).save(os.path.join(ROOT, 'assets/images/logo-splash.png'))
    render(paths, bbox, 1024, DARK_ROSE).save(os.path.join(ROOT, 'assets/images/logo-splash-dark.png'))
    render(paths, bbox, 512, (255, 255, 255)).save(os.path.join(ROOT, 'assets/images/evy/logo-mark.png'))
    print('curves', len(paths), 'bbox', bbox)


if __name__ == '__main__':
    main()

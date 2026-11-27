"""SUPERSEDED for poses (2026-11-23): Evy's look is now assets/brand/evy-official.jpg, drawn by generate-poses.mjs and cut
by evy-cut.py. Running this would put the old poses back.

Cut Evy's poses, the round avatar and the EverUs logo mark out of the owner's mascot sheet.

Sheet: assets/brand/evy-sheet.png (the owner's second, sharper sheet, 2026-11-22, 1536 x 1024: the winking hero, a
profile portrait, 7 expressions, 10 "in action" poses and 3 variations). It's opaque and Evy's cream fur sits on a
cream background, so each pose is lifted with Apple Vision (`lift.swift`, the "Lift subject" model, on this Mac), then
made smooth at the edge (owner, 2026-11-22: "make the corner smooth not rougher edges"):
  1. loose specks from a neighbour are dropped (alpha components under 3% of the largest);
  2. colour decontamination: every edge pixel takes the colour of the nearest solid pixel, so no pale or dark rim
     from the old background shows on any page colour;
  3. enlarged (the sheet gives a small pose ~125 px): colour with Lanczos plus a light unsharp mask; the alpha on its
     own, softened by a small blur, then firmed with a smoothstep curve, which gives a clean anti-aliased outline
     instead of a stair-stepped or blurry one;
  4. trimmed with a transparent margin and saved as lossless WebP in assets/images/evy/.
The round avatar is the profile portrait on the brand blush, cut to a supersampled circle. The logo mark's alpha is
how much darker than the paper a pixel is, saved white so the app can tint it.

usage: python3 -I scripts/evy/evy-poses.py <sheet.png> [<out-dir>]   (needs pillow, numpy, scipy; macOS for Vision)
"""
import os, subprocess, sys, tempfile
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as ndi

SHEET = sys.argv[1]
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), '../../assets/images/evy')
HERE = os.path.dirname(os.path.abspath(__file__))

# name: ((left, top, right, bottom) on the 1536 x 1024 sheet, Vision mode, scale). 'largest' keeps only the bunny.
POSES = {
    'hero': ((0, 15, 600, 725), 'largest', 2),
    'profile': ((918, 30, 1200, 310), 'largest', 2),
    'happy': ((598, 390, 725, 508), 'all', 4),
    'excited': ((738, 390, 865, 508), 'all', 4),
    'in-love': ((872, 382, 995, 508), 'all', 4),
    'cheerful': ((986, 390, 1122, 508), 'all', 4),
    'surprised': ((1132, 390, 1258, 508), 'all', 4),
    'thinking': ((1262, 390, 1392, 508), 'all', 4),
    'sleepy': ((1388, 390, 1522, 508), 'all', 4),
    'question': ((608, 588, 808, 738), 'all', 4),
    'milestone': ((810, 588, 978, 738), 'all', 4),
    'memories': ((982, 588, 1152, 738), 'all', 4),
    'date-plans': ((1155, 588, 1328, 738), 'all', 4),
    'love-notes': ((1335, 588, 1508, 738), 'all', 4),
    'anniversary': ((608, 788, 808, 955), 'all', 4),
    'bucket-list': ((810, 782, 978, 955), 'all', 4),
    'time-capsule': ((982, 788, 1152, 955), 'all', 4),
    'challenges': ((1155, 782, 1328, 955), 'all', 4),
    'reminders': ((1335, 788, 1508, 955), 'all', 4),
    'default': ((28, 775, 205, 955), 'all', 4),
    'standing': ((212, 765, 392, 955), 'all', 4),
    'flying': ((395, 765, 572, 955), 'all', 4),
}
LOGO = (118, 18, 205, 82)
# Vision needs the whole pose clear of the crop's edge: tight crops tore ears and left holes in them (seen
# 2026-11-22), so each box grows by this margin (less at the bottom, where the pose's label sits) before lifting.
MARGIN, MARGIN_BOTTOM = 18, 4
TIGHT_LEFT = {'cheerful', 'sleepy'}
PAD = 12
BLUSH = (247, 233, 238)  # backgroundSecondary, light


def keep_main(rgba):
    a = np.array(rgba)[..., 3]
    labels, n = ndi.label(a > 24, structure=np.ones((3, 3), bool))
    if n <= 1:
        return rgba
    sizes = ndi.sum(np.ones_like(a), labels, range(1, n + 1))
    keep = [i + 1 for i, s in enumerate(sizes) if s >= 0.03 * sizes.max()]
    mask = ndi.binary_dilation(np.isin(labels, keep), iterations=2)
    arr = np.array(rgba)
    arr[..., 3] = np.where(mask, arr[..., 3], 0)
    return Image.fromarray(arr)


def fill_holes(rgba, max_share=0.04):
    """Closes small holes fully inside the pose (the model sometimes drops the inside of an ear)."""
    arr = np.array(rgba)
    solid = arr[..., 3] > 127
    holes = ndi.binary_fill_holes(solid) & ~solid
    labels, n = ndi.label(holes)
    if n:
        sizes = ndi.sum(np.ones_like(labels), labels, range(1, n + 1))
        small = [i + 1 for i, size in enumerate(sizes) if size <= max_share * solid.sum()]
        arr[..., 3] = np.where(np.isin(labels, small), 255, arr[..., 3])
    return Image.fromarray(arr)


def disk(radius):
    y, x = np.ogrid[-radius:radius + 1, -radius:radius + 1]
    return x * x + y * y <= radius * radius


def refine_silhouette(rgba, open_r=2, close_r=6):
    """
    The model's edge can carry thin slivers of a neighbour and notches where the sheet's sparkle marks touched an ear
    (seen 2026-11-22), and a fur edge it isn't sure of reads as rough. The silhouette is cleaned instead of trusted:
    an opening drops slivers, a closing fills notches, enclosed holes are filled, only the largest shape stays, and a
    slightly blurred copy of that shape becomes the alpha: a smooth, even edge. Colours come from the model's own solid
    pixels (the nearest one for every pixel outside them), so a filled notch takes the fur colour beside it.
    """
    arr = np.array(rgba).astype(np.float32)
    solid = arr[..., 3] >= 250
    pad = close_r + 2
    mask = np.pad(arr[..., 3] > 127, pad)
    mask = ndi.binary_opening(mask, structure=disk(open_r))
    mask = ndi.binary_closing(mask, structure=disk(close_r))
    mask = ndi.binary_fill_holes(mask)[pad:-pad, pad:-pad]
    labels, n = ndi.label(mask)
    if n > 1:
        sizes = ndi.sum(np.ones_like(labels), labels, range(1, n + 1))
        mask = labels == (int(np.argmax(sizes)) + 1)
    if solid.any():
        _, (iy, ix) = ndi.distance_transform_edt(~solid, return_indices=True)
        arr[..., :3] = arr[iy, ix, :3]
    arr[..., 3] = np.clip(ndi.gaussian_filter(mask.astype(np.float32), 0.8) * 255, 0, 255)
    return Image.fromarray(arr.astype(np.uint8))


def smoothstep(x, lo, hi):
    t = np.clip((x - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def enlarge(rgba, scale, upscaler=None, workdir=None, name='pose'):
    """Colour: Apple's super-resolution model when `upscaler` is given (it redraws fine detail; plain interpolation
    only blurs), else Lanczos + a light unsharp mask. Alpha: always blurred and smoothstepped (a clean outline)."""
    w, h = rgba.size
    size = (w * scale, h * scale)
    rgb = None
    if upscaler:
        src, dst = os.path.join(workdir, f'{name}-rgb.png'), os.path.join(workdir, f'{name}-rgb-x4.png')
        rgba.convert('RGB').save(src)
        try:
            # The model enlarges by 4 (2 isn't offered); a smaller target is that result scaled down, which keeps the
            # redrawn detail and smooths it.
            subprocess.run([upscaler, src, dst, '4'], check=True, stdout=subprocess.DEVNULL)
            rgb = Image.open(dst).convert('RGB')
            if rgb.size != size:
                rgb = rgb.resize(size, Image.LANCZOS)
        except subprocess.CalledProcessError:
            print(f'  (super resolution failed for {name}: using plain enlargement)')
    if rgb is None:
        rgb = rgba.convert('RGB').resize(size, Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=2, percent=55, threshold=2))
    # The silhouette comes from a ~125 px pose, so its outline has pixel-sized ripples (owner, 2026-11-23: "the
    # mascot edges is not smooth"). A blur about one source pixel wide irons them out, and a tight smoothstep then
    # makes the edge crisp again, one anti-aliased curve instead of a ripple.
    alpha = rgba.getchannel('A').resize(size, Image.BICUBIC).filter(ImageFilter.GaussianBlur(radius=1.05 * scale))
    a = np.array(alpha).astype(np.float32) / 255
    a = smoothstep(a, 0.30, 0.62)
    out = rgb.convert('RGBA')
    out.putalpha(Image.fromarray((a * 255).astype(np.uint8)))
    return out


def trim(rgba):
    box = rgba.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox()
    rgba = rgba.crop(box)
    out = Image.new('RGBA', (rgba.width + 2 * PAD, rgba.height + 2 * PAD), (0, 0, 0, 0))
    out.paste(rgba, (PAD, PAD))
    return out


def circle_mask(side, factor=4):
    big = Image.new('L', (side * factor, side * factor), 0)
    ImageDraw.Draw(big).ellipse((0, 0, side * factor - 1, side * factor - 1), fill=255)
    return big.resize((side, side), Image.LANCZOS)


def main():
    os.makedirs(OUT, exist_ok=True)
    sheet = Image.open(SHEET).convert('RGB')
    tmp = tempfile.mkdtemp()
    lift = os.path.join(tmp, 'lift')
    subprocess.run(['swiftc', '-O', os.path.join(HERE, 'lift.swift'), '-o', lift], check=True)
    # Apple's super-resolution model (macOS 26+); without it the poses are enlarged by interpolation.
    upscaler = os.path.join(tmp, 'upscale')
    if subprocess.run(['swiftc', '-O', os.path.join(HERE, 'upscale.swift'), '-o', upscaler]).returncode != 0:
        upscaler = None
    made = {}
    for name, (box, mode, scale) in POSES.items():
        src, dst = os.path.join(tmp, f'{name}.png'), os.path.join(tmp, f'{name}-lifted.png')
        l, t, r, b = box
        # Cheerful and Sleepy sit right after a pose whose heart/marks reach their left edge: no margin on that side.
        left_margin = 2 if name in TIGHT_LEFT else MARGIN
        wide = (max(0, l - left_margin), max(0, t - MARGIN), min(sheet.width, r + MARGIN), min(sheet.height, b + MARGIN_BOTTOM))
        sheet.crop(wide).save(src)
        # 'largest': the margin can bring in a neighbour's ear or label; only Evy herself is kept.
        subprocess.run([lift, src, dst, 'largest'], check=True, stdout=subprocess.DEVNULL)
        im = refine_silhouette(keep_main(Image.open(dst).convert("RGBA")))
        im = trim(enlarge(im, scale, upscaler, tmp, name))
        im.save(os.path.join(OUT, f'{name}.webp'), lossless=True)
        made[name] = im
        print(name, im.size)

    # Round avatar: the profile portrait on the brand blush, in a smooth circle.
    side = 512
    portrait = made['profile'].copy()
    portrait.thumbnail((int(side * 0.92), int(side * 0.92)), Image.LANCZOS)
    disc = Image.new('RGBA', (side, side), BLUSH + (255,))
    disc.alpha_composite(portrait, ((side - portrait.width) // 2, side - portrait.height + int(side * 0.04)))
    disc.putalpha(circle_mask(side))
    disc.save(os.path.join(OUT, 'avatar.webp'), lossless=True)
    print('avatar', disc.size)

    # Logo mark: ink = darkness against the paper, saved white for tinting, smooth at 4x.
    ink = np.array(sheet.crop(LOGO).convert('L')).astype(np.float32)
    paper = np.percentile(ink, 90)
    alpha = np.clip((paper - ink) / max(paper - ink.min(), 1) * 1.4, 0, 1)
    alpha[alpha < 0.08] = 0
    mark = Image.fromarray((alpha * 255).astype(np.uint8)).resize((ink.shape[1] * 4, ink.shape[0] * 4), Image.LANCZOS)
    mark = mark.filter(ImageFilter.GaussianBlur(radius=1.4))
    a = smoothstep(np.array(mark).astype(np.float32) / 255, 0.2, 0.8)
    logo = Image.new('RGBA', mark.size, (255, 255, 255, 0))
    logo.putalpha(Image.fromarray((a * 255).astype(np.uint8)))
    logo = keep_main(trim(logo))
    logo.save(os.path.join(OUT, 'logo-mark.png'))
    r, g, b, a = logo.split()
    Image.merge('RGBA', (r.point(lambda v: 113), g.point(lambda v: 59), b.point(lambda v: 76), a)).save(os.path.join(OUT, '../logo-splash.png'))
    print('logo-mark', logo.size)


if __name__ == '__main__':
    main()

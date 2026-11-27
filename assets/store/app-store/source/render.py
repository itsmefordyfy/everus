#!/usr/bin/env python3
"""
Renders the EverUs store screenshots from the HTML layouts with headless Chrome, at each export's exact pixel size,
then saves an opaque PNG (App Store Connect rejects alpha channels) and checks its size. Run from anywhere:

    python3 assets/store/app-store/source/render.py               # everything
    python3 assets/store/app-store/source/render.py iphone ipad   # some groups: iphone, ipad, duo, watch, watch-raw, header, search, subscription, guides

Needs Google Chrome (macOS path below) and Pillow. The fonts are the app's own (assets/fonts), so no network is needed.
"""
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image

CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
SOURCE = Path(__file__).resolve().parent
ROOT = SOURCE.parent
LAYOUTS = SOURCE / 'layouts'

# 2026-11-25 (owner: "make 10 screenshots"): ten slides again.
SHOTS = [
    ('01', 'days-together'),
    ('02', 'our-story'),
    ('03', 'heart-lamp'),
    ('04', 'love-notes'),
    ('05', 'ask-evy'),
    ('06', 'date-plans'),
    ('07', 'connect'),
    ('08', 'milestones'),
    ('09', 'connect-with-qr'),
    ('10', 'private-journal'),
]
# iPhone with Dynamic Island: 1206 × 2622 or 1179 × 2556 (medium display, required; upload one size), 1320 × 2868 (large).
IPHONE_SIZES = [(1206, 2622), (1179, 2556), (1320, 2868)]
# iPad 13-inch: 2048 × 2732 (accepted) and 2064 × 2752 (iPad Pro M5 native); upload one size.
IPAD_SIZES = [(2048, 2732), (2064, 2752)]
# iPhone Duo, inner display, held landscape 2853 × 2007 like Ulamin's set (Apple also accepts 2007 × 2853).
DUO_SIZE = (2853, 2007)
WATCH_SHOTS = [('01', 'days-together'), ('02', 'thinking-of-you'), ('03', 'send-a-little-love'), ('04', 'whats-next'), ('05', 'todays-question'), ('06', 'never-miss-the-day')]
# The Apple Watch slot: raw Series 12 (46 mm) captures, 416 × 496, copied as opaque PNGs.
HEADERS = [('header-21x9', 'everus-header-21x9', (3840, 1646)), ('universal-16x9', 'everus-header-universal-16x9', (5244, 2950))]
SEARCH_MESSAGES = ['story', 'question', 'notes', 'evy']
SEARCH_SIZES = [('16x9', (5244, 2950)), ('3x2', (3840, 2560)), ('3x2', (1920, 1280))]
# 2026-11-25 (v3): all five retaken in one session (one clock), the lit heart lamp first.
WATCH_RAW = [(f'v3-{n}', n) for n in ['01-heart-lamp', '02-coming-up', '03-today', '04-send-a-note', '05-note-sent']]


def render(page: str, query: str, size: tuple[int, int], out: Path) -> None:
    width, height = size
    with tempfile.TemporaryDirectory() as profile:
        shot = Path(profile) / 'shot.png'
        subprocess.run(
            [
                CHROME,
                '--headless=new',
                '--disable-gpu',
                '--hide-scrollbars',
                '--no-first-run',
                '--allow-file-access-from-files',
                f'--user-data-dir={profile}',
                f'--window-size={width},{height}',
                '--force-device-scale-factor=1',
                '--virtual-time-budget=20000',
                f'--screenshot={shot}',
                f'{(LAYOUTS / page).as_uri()}?{query}',
            ],
            # Chrome's shutdown watchdog can fail with exit code 2 after the screenshot is written.
            check=False,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        if not shot.exists() or shot.stat().st_size == 0:
            raise SystemExit(f'{out.name}: Chrome wrote no screenshot')
        image = Image.open(shot)
        if image.size != size:
            raise SystemExit(f'{out.name}: rendered {image.size}, expected {size}')
        out.parent.mkdir(parents=True, exist_ok=True)
        # Opaque RGB: App Store Connect refuses images with an alpha channel.
        image.convert('RGB').save(out, optimize=True)
    print(f'{out.relative_to(ROOT)}  {width} × {height}')


def main() -> None:
    if not Path(CHROME).exists() or shutil.which('python3') is None:
        raise SystemExit('Google Chrome is needed at ' + CHROME)
    # 'watch' (the Watch in a drawn case with a headline) is not part of the set: the owner wants the Watch screenshots as the
    # watch's screen only (2026-11-24), which is 'watch-raw'. Run 'watch' by name only if framed art is wanted again.
    groups = set(sys.argv[1:]) or {'iphone', 'ipad', 'duo', 'watch-raw', 'header', 'search', 'subscription'}
    if 'header' in groups:
        for layout, name, size in HEADERS:
            render('promo.html', f'id={layout}', size, ROOT / 'header' / f'{name}-{size[0]}x{size[1]}.png')
    if 'search' in groups:
        for index, message in enumerate(SEARCH_MESSAGES, start=1):
            for ratio, size in SEARCH_SIZES:
                render('promo.html', f'id=search-{ratio}&message={message}', size, ROOT / 'search-results' / f'{index:02d}-{message}-{ratio}-{size[0]}x{size[1]}.png')
    if 'subscription' in groups:
        # App Store Connect's subscription image: 1024 × 1024, opaque RGB.
        for plan in ['monthly', 'yearly']:
            render('promo.html', f'id=subscription&plan={plan}', (1024, 1024), ROOT / 'subscription' / f'everus-pro-{plan}-1024.png')
    if 'guides' in groups:
        # Checking copies with the Art Safe Area outlined (not for upload).
        for query, size, name in [('id=header-21x9', (3840, 1646), 'header-21x9'), ('id=universal-16x9', (5244, 2950), 'universal-16x9'), ('id=search-3x2&message=story', (3840, 2560), 'search-3x2-story'), ('id=search-16x9&message=story', (5244, 2950), 'search-16x9-story')]:
            render('promo.html', f'{query}&guide=1', size, ROOT / 'previews' / 'safe-area' / f'{name}.png')
    if 'iphone' in groups:
        for width, height in IPHONE_SIZES:
            for shot_id, name in SHOTS:
                render('screenshots.html', f'set=iphone&id={shot_id}', (width, height), ROOT / 'screenshots' / f'iphone-{width}x{height}' / f'{shot_id}-{name}.png')
    if 'ipad' in groups:
        for width, height in IPAD_SIZES:
            for shot_id, name in SHOTS:
                render('screenshots.html', f'set=ipad&id={shot_id}', (width, height), ROOT / 'screenshots' / f'ipad-13-{width}x{height}' / f'{shot_id}-{name}.png')
    if 'duo' in groups:
        width, height = DUO_SIZE
        for shot_id, name in SHOTS:
            render('screenshots.html', f'set=duo&id={shot_id}', DUO_SIZE, ROOT / 'screenshots' / f'duo-inner-{width}x{height}' / f'{shot_id}-{name}.png')
    if 'watch' in groups:
        for width, height in IPHONE_SIZES:
            for shot_id, name in WATCH_SHOTS:
                render('screenshots-watch.html', f'id={shot_id}', (width, height), ROOT / 'screenshots' / f'apple-watch-framed-{width}x{height}' / f'{shot_id}-{name}.png')
    if 'watch-raw' in groups:
        folder = ROOT / 'screenshots' / 'apple-watch-series12-416x496'
        folder.mkdir(parents=True, exist_ok=True)
        for capture, name in WATCH_RAW:
            image = Image.open(SOURCE / 'captures' / 'watch' / f'{capture}.png')
            if image.size != (416, 496):
                raise SystemExit(f'{capture}: {image.size}, expected 416 × 496')
            out = folder / f'{name}.png'
            image.convert('RGB').save(out, optimize=True)
            print(f'{out.relative_to(ROOT)}  416 × 496')


if __name__ == '__main__':
    main()

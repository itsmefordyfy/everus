#!/usr/bin/env python3
"""
Builds the EverUs App Preview video (iPhone, 886 × 1920 portrait, 30 fps, H.264 High, stereo AAC with the original music of music.py) from real
screen recordings of the app (captures/preview/*.mp4, iPhone 18 Pro Max simulator, 1320 × 2868) and title cards drawn
by layouts/preview-card.html (the screenshots' look: ivory paper, the hearts mark, the slide's headline).

    python3 assets/store/app-store/source/preview.py [path/to/ffmpeg]

Needs Google Chrome, Pillow and numpy (render.py, music.py) and an ffmpeg with libx264; with no argument it uses `ffmpeg` on PATH, else
the binary of the `imageio-ffmpeg` package if that is installed. App Review (2.3.4) allows only screen captures of the
app plus text overlays: the clips are full-screen app footage, the cards are text.
"""
import shutil
import subprocess
import sys
from pathlib import Path

from music import make as make_music
from render import ROOT, SOURCE, render

W, H, FPS, FADE = 886, 1920, 30, 0.3
CARD = 1.3
# (card id, clip, start in the recording, seconds). Starts skip the recorder's still frames before the scroll or typing.
SEGMENTS = [
    ('01', 'home', 0.0, 3.4),
    ('02', 'story', 1.2, 3.0),
    ('03', 'lamp', 1.0, 3.2),
    ('04', 'letter', 1.6, 2.4),
    ('05', 'evy', 1.1, 2.7),
    ('06', 'plans', 1.3, 3.0),
    ('07', 'milestones', 1.0, 2.4),
]
END = 1.8
OUT = ROOT / 'app-preview' / 'everus-app-preview-886x1920.mp4'


def ffmpeg_path() -> str:
    if len(sys.argv) > 1:
        return sys.argv[1]
    found = shutil.which('ffmpeg')
    if found:
        return found
    try:
        import imageio_ffmpeg  # noqa: PLC0415

        return imageio_ffmpeg.get_ffmpeg_exe()
    except ImportError:
        raise SystemExit('ffmpeg is needed: pass its path, install it, or pip install imageio-ffmpeg') from None


def main() -> None:
    ffmpeg = ffmpeg_path()
    # The cards stay next to the video (not for upload), so they can be looked at.
    cards = ROOT / 'app-preview' / 'cards'
    for card_id in [s[0] for s in SEGMENTS] + ['end']:
        render('preview-card.html', f'id={card_id}', (W, H), cards / f'{card_id}.png')

    parts: list[tuple[str, float]] = []  # (filter label, duration)
    filters: list[str] = []
    input_paths: list[list[str]] = []

    def input_count() -> int:
        return len(input_paths) - 1

    for card_id, clip, start, seconds in SEGMENTS:
        input_paths.append(['-loop', '1', '-framerate', str(FPS), '-t', f'{CARD}', '-i', str(cards / f'{card_id}.png')])
        label = f'v{len(parts)}'
        filters.append(f'[{input_count()}:v]scale={W}:{H},setsar=1,fps={FPS},format=yuv420p[{label}]')
        parts.append((label, CARD))

        input_paths.append(['-i', str(SOURCE / 'captures' / 'preview' / f'{clip}.mp4')])
        label = f'v{len(parts)}'
        # The simulator records a variable frame rate and drops nothing but stills, so: constant 30 fps first, then cut,
        # scale 1320 × 2868 to 886 wide (1925 tall) and take the middle 1920, and hold the last frame if the cut runs past it.
        filters.append(
            f'[{input_count()}:v]fps={FPS},trim=start={start}:duration={seconds},setpts=PTS-STARTPTS,'
            f'scale={W}:-2:flags=lanczos,crop={W}:{H}:0:2,tpad=stop_mode=clone:stop_duration={seconds},'
            f'trim=duration={seconds},setpts=PTS-STARTPTS,setsar=1,format=yuv420p[{label}]'
        )
        parts.append((label, seconds))

    input_paths.append(['-loop', '1', '-framerate', str(FPS), '-t', f'{END}', '-i', str(cards / 'end.png')])
    label = f'v{len(parts)}'
    filters.append(f'[{input_count()}:v]scale={W}:{H},setsar=1,fps={FPS},format=yuv420p[{label}]')
    parts.append((label, END))

    # Cross-fade every part into the next.
    current, elapsed = parts[0]
    for index, (label, seconds) in enumerate(parts[1:], start=1):
        out = f'x{index}'
        offset = elapsed - FADE
        filters.append(f'[{current}][{label}]xfade=transition=fade:duration={FADE}:offset={offset:.3f}[{out}]')
        current, elapsed = out, offset + seconds
    total = elapsed
    if not 15 <= total <= 30:
        raise SystemExit(f'App Previews must run 15 to 30 seconds; this one is {total:.2f}')

    audio = len(input_paths)
    command = [ffmpeg, '-v', 'error', '-y']
    for args in input_paths:
        command += args
    # The original background music (music.py), made to the video's length.
    command += ['-i', str(make_music(total))]
    command += [
        '-filter_complex', ';'.join(filters),
        '-map', f'[{current}]', '-map', f'{audio}:a',
        '-c:v', 'libx264', '-profile:v', 'high', '-level', '4.0', '-pix_fmt', 'yuv420p', '-r', str(FPS),
        '-b:v', '10M', '-maxrate', '12M', '-bufsize', '24M', '-preset', 'slow',
        '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-ac', '2',
        '-t', f'{total:.3f}', '-movflags', '+faststart', str(OUT),
    ]
    OUT.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(command, check=True)
    print(f'{OUT.relative_to(ROOT)}  {W} × {H}, {total:.2f} s')


if __name__ == '__main__':
    main()

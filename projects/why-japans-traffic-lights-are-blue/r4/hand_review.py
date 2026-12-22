"""Manual hand comparison sheets made from the delivered MP4, never the source stills."""
import hashlib
import json
import math
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw


def signature():
    # Match hand-pass.mjs, including file names and their order.
    src = sorted(p.as_posix() for p in Path('src').rglob('*')
                 if p.is_file() and p.suffix in ('.js', '.mjs'))
    # r4 project fix: hand-pass.mjs also hashes every file under assets/world (GWYN 3.2 worlds);
    # without them a photoreal project always reads as stale.
    world = sorted('assets/world/' + p.relative_to('assets/world').as_posix()
                   for p in Path('assets/world').rglob('*') if p.is_file()) if Path('assets/world').is_dir() else []
    h = hashlib.sha256()
    for name in ['assets/timing.json', 'index.html', 'render.mjs', 'hand-pass.mjs', *world, *src]:
        h.update(name.encode())
        h.update(Path(name).read_bytes())
    return h.hexdigest()


def vector(v, n):
    return isinstance(v, list) and len(v) == n and all(
        type(x) in (int, float) and math.isfinite(x) for x in v)


def selections(plan):
    zones = [z for z in plan.get('review', []) if 'gesture' in z]
    if not zones:
        return None
    source = Path('review/preflight/hands.json')
    if not source.is_file():
        raise ValueError('Missing review/preflight/hands.json. Run full preflight.')
    data = json.loads(source.read_text())
    if (data.get('frames') != plan['durationInFrames'] or data.get('failures') != 0
            or json.loads(Path('assets/timing.json').read_text()) != plan
            or data.get('signature') != signature()):
        raise ValueError('Failed or stale hand evidence. Run full preflight again.')
    rows = {}
    for s in data['samples']:
        key = (s['id'], s['start'], s['f'])
        if (key in rows or type(s['f']) is not int or type(s['start']) is not int
                or not vector(s['tip'], 2) or not s['points']
                or not all(vector(p, 2) for p in s['points'])
                or not isinstance(s['style'], str) or not s['style']
                or (s['target'] is not None and not vector(s['target'], 3))):
            raise ValueError('Invalid or duplicate hand sample: ' + str(key))
        rows[key] = s
    groups = []
    for zone in zones:
        g, a, b = zone['gesture'], zone['start'], zone['end']
        lo, hi = g.get('active') or [a, b]
        if not 0 <= a <= lo < hi <= b <= data['frames']:
            raise ValueError('Invalid active interval')
        chosen = (a, (lo + hi) // 2, b - 1)
        rows_for_sheet = {}
        for f in range(a, b):
            row = rows.pop((g['id'], a, f), None)
            if row is None:
                raise ValueError(f"Missing hand sample for {g['id']} at {f}")
            if f in chosen:
                rows_for_sheet[f] = row
        groups.append((zone, [rows_for_sheet[f] for f in chosen]))
    if rows:
        raise ValueError('Unexpected hand samples')
    return data['signature'], groups


def decode(movie, indices):
    # Select in presentation order. Crop from decoded images at the plan's aspect ratio.
    expr = '+'.join('eq(n\\,%d)' % f for f in indices)
    cmd = ['ffmpeg', '-v', 'error', '-xerror', '-threads', '2', '-i', str(movie),
           '-map', '0:v:0', '-vf', 'select=' + expr + ',scale=540:960',
           '-vsync', '0', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-']
    images = {}
    with subprocess.Popen(cmd, stdout=subprocess.PIPE) as proc:
        for frame in indices:
            raw = proc.stdout.read(540 * 960 * 3)
            if len(raw) != 540 * 960 * 3:
                raise ValueError(f'Missing decoded gesture at frame {frame}')
            images[frame] = Image.frombytes('RGB', (540, 960), raw)
        if proc.stdout.read(1) or proc.wait():
            raise ValueError('Gesture frame decode failed')
    return images


def crop(im, xy):
    x = min(360, max(0, round(xy[0]) - 90))
    y = min(780, max(0, round(xy[1]) - 90))
    box = [x, y, x + 180, y + 180]
    return im.crop(box).resize((360, 360), Image.Resampling.LANCZOS), box


def sheets(movie, dest, selection, digest):
    if selection is None:
        return None
    sig, groups = selection
    images = decode(movie, sorted({s['f'] for _, rows in groups for s in rows}))
    entries = []
    for i, (z, rows) in enumerate(groups, 1):
        path = dest / f'gesture-{i:03d}.jpg'
        sheet = Image.new('RGB', (952, 1176), '#111923')
        draw = ImageDraw.Draw(sheet)
        entry = dict(file=path.name, zone=z, samples=[])
        for j, (phase, row) in enumerate(zip(('Start', 'Active midpoint', 'Last'), rows)):
            im = images[row['f']]
            y = j * 392
            label = f"{phase}    f{row['f']}    {row['id']}".encode('ascii', 'replace').decode()
            draw.text((6, y + 6), label[:35], fill='white')
            sheet.paste(im.resize((203, 360), Image.Resampling.LANCZOS), (6, y + 24))
            sample = dict(frame=row['f'], phase=phase, tip=row['tip'], target=row['target'],
                          style=row['style'])
            wrist = row['points'][-2] if len(row['points']) >= 2 else row['tip']
            middle = [(a + b) / 2 for a, b in zip(wrist, row['tip'])]
            for x, role, centre in [(216, 'Hand', middle), (584, 'Target', row['target'])]:
                if centre is None:
                    draw.text((x, y + 6), 'No target in this frame', fill='white')
                    continue
                enlarged, box = crop(im, centre)
                draw.text((x, y + 6), role + '  2x', fill='#ffc45c')
                sheet.paste(enlarged, (x, y + 24))
                sample[role.lower() + 'Box'] = box
            entry['samples'].append(sample)
        sheet.save(path, quality=94, subsampling=0)
        entries.append(entry)
    index = dest / 'gestures.json'
    index.write_text(json.dumps(dict(movie=movie.name, sha256=digest, signature=sig,
        coordinates=[540, 960], zoom=2, sheets=entries,
        manual='Compare shape, wrist, target and matching appearance across shots and inserts.'),
        indent=2))
    return dict(index=index.name, sheets=len(entries), state='pending')

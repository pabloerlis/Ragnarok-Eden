#!/usr/bin/env python3
"""Offline contract tests: stricter validation of the WebView shell v1 package.

No network or Android SDK is required. Does not replace a native/emulator test.
"""
import copy
import hashlib
import json
import re
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1] / 'web'
FILE_LIMIT = 8 * 1024 * 1024
TOTAL_LIMIT = 32 * 1024 * 1024
REQUIRED = {'index.html', 'app.js', 'styles.css', 'quests.json'}
BOARD_KIND = {'Todas': None, '1–39': 'plate', '40–69': 'plate', '70–99': 'plate',
              '100–110': 'plate', '120–140': 'plate', '130+': 'plate',
              'Especiais': 'special', 'Entrega': 'delivery', 'SJM': 'sjm', 'Diárias': 'daily', 'Semanais': 'weekly'}


def valid_path(path):
    return (isinstance(path, str) and 0 < len(path) <= 180 and '..' not in path and
            not path.startswith('/') and re.fullmatch(r'[A-Za-z0-9_./-]+', path) and
            re.fullmatch(r'.*\.(html|js|css|json|png|webp|jpg|jpeg|gif|svg|ico|woff|woff2|txt)', path) and
            all(p not in {'', '.', '..'} for p in path.split('/')))


def verify_package(manifest, files):
    assert type(manifest['schema']) is int and manifest['schema'] == 1, 'manifest schema'
    assert type(manifest.get('minShell', 1)) is int and manifest.get('minShell', 1) == 1, 'shell compatibility'
    assert len(manifest['files']) <= 300, 'exceeds max file count'
    seen, total = set(), 0
    for entry in manifest['files']:
        path, size, digest = entry['path'], entry['size'], entry['sha256']
        assert valid_path(path) and path != 'manifest.json' and path not in seen, f'invalid/duplicate path: {path}'
        assert type(size) is int and 0 <= size <= FILE_LIMIT, f'invalid size: {path}'
        total += size
        assert total <= TOTAL_LIMIT, 'exceeds max total size'
        assert re.fullmatch(r'[a-f0-9]{64}', digest), f'invalid digest: {path}'
        blob = files[path]
        assert len(blob) == size and hashlib.sha256(blob).hexdigest() == digest, f'corrupted file: {path}'
        seen.add(path)
    assert REQUIRED <= seen, 'missing required assets'
    assert seen == set(files), 'unmanifested assets'
    catalog = json.loads(files['quests.json'])
    assert catalog['schema'] == 1 and isinstance(catalog['quests'], list) and catalog['quests'], 'invalid catalogue'
    assert manifest['catalogVersion'] == catalog['version'], 'manifest/catalog version mismatch'
    return catalog


def verify_catalog(catalog):
    sources, quests = catalog['sources'], catalog['quests']
    for name, url in sources.items():
        u = urlsplit(url)
        assert u.scheme == 'https' and u.hostname and u.username is None and u.password is None, f'insecure source: {name}'
    seen = set()
    for q in quests:
        i = q['id']
        assert re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', i) and i not in seen, f'invalid/duplicate id: {i}'
        seen.add(i)
        assert isinstance(q['name'], str) and q['name'].strip() and isinstance(q['group'], str) and q['group'].strip(), i
        assert q['board'] in BOARD_KIND and BOARD_KIND[q['board']] == q['kind'], f'board/kind mismatch: {i}'
        assert type(q['level']) is int and 1 <= q['level'] <= 300, i
        assert all(type(q[k]) is int and 0 <= q[k] <= 10**15 for k in ('xpBase', 'xpJob', 'coins')), f'invalid reward: {i}'
        for field in ['objectives'] + (['legacyObjectives'] if 'legacyObjectives' in q else []):
            assert isinstance(q[field], list) and q[field], i
            for objective in q[field]:
                assert isinstance(objective['action'], str) and objective['action'].strip(), i
                assert isinstance(objective['target'], str) and objective['target'].strip(), i
                assert objective['count'] is None or type(objective['count']) is int and 0 < objective['count'] < 10**9, i
        assert isinstance(q['maps'], list) and len(set(q['maps'])) == len(q['maps']), i
        if not q['maps']:
            assert q['mapEvidence'] == 'suggested' and (q.get('mapNote') or q.get('reviewNote') or q.get('access', {}).get('note')), f'unexplained absent map: {i}'
        assert all(re.fullmatch(r'[A-Za-z0-9_]+', m) for m in q['maps']), f'invalid map code: {i}'
        assert q['access']['type'] in {'normal','quest','npc','item','unknown'}, i
        assert isinstance(q['access']['note'], str) and q['access']['note'].strip(), i
        for code in (q.get('npcCoord'), q['access'].get('navi')):
            assert not code or re.fullmatch(r'[A-Za-z0-9_]+(?: \d+(?: |/)\d+)?', code), f'invalid /navi: {i} {code}'
        assert q['mapEvidence'] in {'source', 'suggested'}, i
        assert q['sources'] and len(set(q['sources'])) == len(q['sources']) and all(s in sources for s in q['sources']), i
    for m, label in catalog.get('mapLabels', {}).items():
        assert re.fullmatch(r'[A-Za-z0-9_]+', m) and isinstance(label, str) and label.strip(), m


def verify_palette(css):
    """Check semantic text/background token combinations, not full WCAG conformance."""
    text=css.decode('utf-8')
    light_marker=':root[data-theme=light]{'
    palettes=[text.split(light_marker,1)[0],text] if light_marker in text else [text]
    token_sets=[dict(re.findall(r'--([A-Za-z0-9-]+):\s*(#[0-9A-Fa-f]{6})\b', part)) for part in palettes]
    foregrounds = ('text', 'muted', 'gold', 'gold-2', 'green', 'warning', 'danger')
    backgrounds = ('bg', 'surface', 'surface-raised', 'surface-inset')

    def luminance(color):
        rgb = [int(color[i:i+2], 16)/255 for i in (1, 3, 5)]
        linear = [x/12.92 if x <= 0.04045 else ((x+0.055)/1.055)**2.4 for x in rgb]
        return sum(x*c for x, c in zip(linear, (0.2126, 0.7152, 0.0722)))

    ratios = []
    for tokens in token_sets:
        for fg in foregrounds:
            for bg in backgrounds:
                a,b=sorted((luminance(tokens[fg]), luminance(tokens[bg])))
                ratio=(b+0.05)/(a+0.05)
                assert ratio >= 4.5, f'contrast below 4.5:1 for {fg}/{bg}: {ratio:.2f}'
                ratios.append(ratio)
    # The appended semantic palette has its own dark and light blocks.
    semantic=text[text.index("/* 1.28 — semantic color system"):]
    dark_block=semantic.split(":root[data-theme=light]",1)[0]
    light_block=semantic.split(":root[data-theme=light]",1)[1].split("}",1)[0]
    for block in (dark_block,light_block):
        colors=dict(re.findall(r'--([A-Za-z0-9-]+):\s*(#[0-9A-Fa-f]{6})\b',block))
        for fg,bg in (("tone-current","op-current-bg"),("tone-next","op-next-bg"),("tone-guide","op-other-bg")):
            a,b=sorted((luminance(colors[fg]),luminance(colors[bg])))
            ratio=(b+0.05)/(a+0.05)
            assert ratio>=4.5,f"semantic contrast below 4.5:1: {fg}/{bg}: {ratio:.2f}"
            ratios.append(ratio)
    return min(ratios)


def rejects(action, reason):
    try:
        action()
    except (AssertionError, KeyError, ValueError, UnicodeError):
        return
    raise AssertionError(f'Negative test accepted {reason}')


def main():
    manifest = json.loads((ROOT / 'manifest.json').read_bytes())
    blobs = {p.relative_to(ROOT).as_posix(): p.read_bytes() for p in ROOT.rglob('*')
             if p.is_file() and p.name != 'manifest.json'}
    catalog = verify_package(manifest, blobs)
    verify_catalog(catalog)
    contrast=verify_palette(blobs['styles.css'])
    # Model failure cases: a stale HTTP asset, truncated download, invalid digest,
    # unsafe path, duplicate path, absent critical file, incompatible shell, bad JSON.
    for reason, transform in [
        ('truncated asset', lambda f: f.update({'app.js': f['app.js'][:-1]})),
        ('modified asset', lambda f: f.update({'app.js': bytes([f['app.js'][0] ^ 1]) + f['app.js'][1:]})),
        ('missing asset', lambda f: f.pop('styles.css')),
        ('unmanifested asset', lambda f: f.update({'unexpected.js': b''})),
    ]:
        changed = blobs.copy()
        transform(changed)
        rejects(lambda: verify_package(manifest, changed), reason)
    for reason, transform in [
        ('shell newer than APK', lambda m: m.update(minShell=2)),
        ('unsafe path', lambda m: m['files'][0].update(path='../app.js')),
        ('duplicate path', lambda m: m['files'].append(m['files'][0].copy())),
        ('missing critical asset', lambda m: m.update(files=[f for f in m['files'] if f['path'] != 'app.js'])),
        ('invalid SHA-256', lambda m: m['files'][0].update(sha256='abc')),
        ('oversized asset', lambda m: m['files'][0].update(size=FILE_LIMIT+1)),
        ('bad manifest schema', lambda m: m.update(schema=2)),
        ('version mismatch', lambda m: m.update(catalogVersion='0.0.0')),
    ]:
        changed = copy.deepcopy(manifest)
        transform(changed)
        rejects(lambda: verify_package(changed, blobs), reason)
    for reason, transform in [
        ('duplicate quest id', lambda c: c['quests'].append(c['quests'][0])),
        ('invalid map command', lambda c: c['quests'][0].update(maps=['../wrong'])),
        ('negative count', lambda c: c['quests'][0]['objectives'][0].update(count=-1)),
        ('untrusted source scheme', lambda c: c['sources'].update(eden='javascript:alert(1)')),
        ('invalid reward', lambda c: c['quests'][0].update(xpBase=-1)),
    ]:
        changed = copy.deepcopy(catalog)
        transform(changed)
        rejects(lambda: verify_catalog(changed), reason)
    print(f"OK: {len(catalog['quests'])} missões, {len(blobs)} arquivos, 17 cenários de pacote/catálogo inválido; contraste mínimo dos tokens: {contrast:.2f}:1.")


if __name__ == '__main__':
    main()

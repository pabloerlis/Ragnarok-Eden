#!/usr/bin/env python3
"""Real index/asset roundtrip using only a tiny synthetic test PNG."""
import json,hashlib,runpy,tempfile,shutil
from pathlib import Path
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
generate=runpy.run_path(str(ROOT/'scripts/prepare-git-visuals.py'))['generate']
with tempfile.TemporaryDirectory() as d:
    repo=Path(d)
    for f in ('web','scripts','docs'):
        shutil.copytree(ROOT/f,repo/f,ignore=shutil.ignore_patterns('__pycache__'))
    (repo/'visuals').mkdir()
    q=json.loads((repo/'web/quests.json').read_text())
    npc=next(iter(q['npcReferences'].values()))
    key=f"npc-{npc['id']}"
    path=repo/'visuals'/(key+'.png')
    Image.new('RGBA',(7,7),(7,19,31,255)).save(path)
    record={'key':key,'source':npc['url'],'credit':'Synthetic local test'}
    registry=repo/'docs/git-visual-sources.json'
    registry.write_text(json.dumps({'schema':1,'images':[record]}))
    output=generate(repo)['images'][0]
    assert output['path']==f'git-visuals/{key}.png'
    assert output['sha256']==hashlib.sha256(path.read_bytes()).hexdigest()
    assert output['size']==path.stat().st_size
    registry.write_text(json.dumps({'schema':1,'images':[]}))
    try:generate(repo)
    except ValueError:pass
    else:raise AssertionError('Unregistered image accepted')
print('OK: índice Git, ID real, bytes e hash; arquivo não registrado rejeitado.')

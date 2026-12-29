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
    map_code=next(m for quest in q['quests'] for m in quest['maps'] if not (ROOT/'web/assets/maps'/(m+'.webp')).exists() and not (ROOT/'visuals/packed/assets/maps'/(m+'.webp')).exists())
    map_key='map-'+map_code
    map_path=repo/'visuals'/(map_key+'.png')
    Image.new('RGBA',(7,7),(7,19,31,255)).save(map_path)
    registry.write_text(json.dumps({'schema':1,'images':[record,{'key':map_key,'source':'Synthetic fixture','credit':'Synthetic local test'}]}))
    (repo/'web/git-visuals.json').write_text(json.dumps(generate(repo)))
    inventory=runpy.run_path(str(repo/'scripts/visual-pipeline.py'))['inventory']
    def map_status():
        plan,_=inventory(repo)
        return {e['status'] for missions in plan['missionsByBoard'].values() for mission in missions for e in mission['entities'] if e['key']=='map:'+map_code}
    assert map_status()=={'image'}, 'Indexed map missing from coverage'
    map_path.write_bytes(b'corrupted fixture')
    assert map_status()=={'pending'}, 'Invalid map hash counted as coverage'
    registry.write_text(json.dumps({'schema':1,'images':[]}))
    try:generate(repo)
    except ValueError:pass
    else:raise AssertionError('Unregistered image accepted')
print('OK: índice Git, ID real, bytes e hash; mapa indexado contabilizado, hash inválido e arquivo não registrado rejeitados.')

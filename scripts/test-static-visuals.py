#!/usr/bin/env python3
"""Regression for preserving existing raster files and deterministic shards."""
import base64, hashlib, json, runpy, tempfile
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
helper=runpy.run_path(str(ROOT/"scripts/pack-static-visuals.py"))
helper["sync"](ROOT,check=True)
receipt=json.loads((ROOT/"docs/visual-lote-01-reuso-1.26.9.json").read_text())
for row in receipt["images"]:
    raw=helper["asset_file"](ROOT,row["path"]).read_bytes()
    assert hashlib.sha256(raw).hexdigest()==row["sha256"],row["path"]
# All alias identities resolve to identical existing bytes; do not duplicate the PNG.
alias_receipt=json.loads((ROOT/"docs/visual-reuso-sprites-1.27.1.json").read_text())
catalog=json.loads((ROOT/"web/quests.json").read_text())
reuse=runpy.run_path(str(ROOT/"scripts/reuse-npc-sprites.py"))
assert reuse["apply"](catalog,alias_receipt["aliases"])==alias_receipt["aliases"]
for row in alias_receipt["aliases"]:
    coord=f"{row['map']} {row['x']}/{row['y']}"
    image=catalog["npcReferences"][coord]["image"]
    assert image["sharedSpriteFromNpc"]==row["donor"] and image["path"]==row["path"]
    assert hashlib.sha256(helper["asset_file"](ROOT,row["path"]).read_bytes()).hexdigest()==row["sha256"]
    assert not helper["asset_file"](ROOT,f"assets/npcs/{row['id']}.png").exists()
# Original PNG bytes are still independently retrievable; no changes to pixels.
archive=ROOT/"visuals/packed/assets/npcs"
assert len(list(archive.glob("*.png")))>=68
sample=next(archive.glob("*.png")).read_bytes()
def reject(fn):
    try: fn()
    except ValueError: return
    raise AssertionError("Invalid package accepted")
with tempfile.TemporaryDirectory() as d:
    repo=Path(d);web=repo/"web";web.mkdir()
    (web/"index.html").write_text('<html>\n  <script src="app.js" defer></script>\n</html>\n')
    dest=repo/"visuals/packed/assets/npcs";dest.mkdir(parents=True)
    # Force sharding using a small size budget and several existing samples.
    helper["generate"].__globals__["LIMIT"]=len(base64.b64encode(sample))+500
    for ident in range(1,5):(dest/f"{ident}.png").write_bytes(sample)
    shards=helper["sync"](repo);assert len(shards)==4
    assert shards==helper["sync"](repo,check=True)
    (web/next(iter(shards))).write_text("corrupted")
    reject(lambda:helper["sync"](repo,check=True))
    helper["sync"](repo)
    (web/"assets/npcs").mkdir(parents=True);(web/"assets/npcs/1.png").write_bytes(sample)
    reject(lambda:helper["sync"](repo))
print("OK: SHA-256 dos 84 arquivos anteriores, agrupamento determinístico, divisão, corrupção e duplicidade.")

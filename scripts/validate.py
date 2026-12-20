#!/usr/bin/env python3
import hashlib, json, re
from pathlib import Path
root = Path(__file__).resolve().parents[1] / "web"
data = json.loads((root / "quests.json").read_text(encoding="utf-8"))
assert data["schema"] == 1
quests = data["quests"]
assert len({q["id"] for q in quests}) == len(quests)
for q in quests:
    assert 1 <= q["level"] <= 300 and q["name"]
    assert q["objectives"] and all(o["target"] and (o["count"] is None or o["count"] > 0) for o in q["objectives"])
    assert q["maps"] and all(re.fullmatch(r"[A-Za-z0-9_]+", m) for m in q["maps"])
    assert q["access"]["type"] in {"normal","quest","npc","item","unknown"}
    assert q["mapEvidence"] in {"source","suggested"}
    assert all(s in data["sources"] for s in q["sources"])
manifest = json.loads((root / "manifest.json").read_text(encoding="utf-8"))
assert manifest["schema"] == 1
for f in manifest["files"]:
    p = root / f["path"]
    b = p.read_bytes()
    assert len(b) == f["size"] and hashlib.sha256(b).hexdigest() == f["sha256"], f["path"]
assert set(f["path"] for f in manifest["files"]) == {p.relative_to(root).as_posix() for p in root.rglob("*") if p.is_file() and p.name != "manifest.json"}
print(f"OK: {len(quests)} missões únicas; {len(manifest['files'])} arquivos íntegros.")

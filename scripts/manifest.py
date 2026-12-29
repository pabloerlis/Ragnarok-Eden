#!/usr/bin/env python3
"""Regenerate web/manifest.json after every interface or dataset edit."""
import hashlib, json, subprocess, sys
from pathlib import Path
root = Path(__file__).resolve().parents[1] / "web"
subprocess.run([sys.executable, str(Path(__file__).resolve().with_name('prepare-sprites.py'))], check=True)
subprocess.run([sys.executable, str(Path(__file__).resolve().with_name("prepare-git-visuals.py"))], check=True)
subprocess.run([sys.executable, str(Path(__file__).resolve().with_name("pack-static-visuals.py"))], check=True)
subprocess.run([sys.executable, str(Path(__file__).resolve().with_name("access-routes.py"))], check=True)
files = []
for path in sorted(root.rglob("*")):
    if not path.is_file() or path.name == "manifest.json":
        continue
    data = path.read_bytes()
    rel = path.relative_to(root).as_posix()
    entry = {"path": rel, "size": len(data), "sha256": hashlib.sha256(data).hexdigest()}
    # Recovery: APK-base 4 reported failures for all deferred legacy PNGs.
    # Keep existing assets in the verified normal Git update until native
    # on-demand delivery is proven on Android. New indexed images remain separate.
    files.append(entry)
catalog = json.loads((root / "quests.json").read_text(encoding="utf-8"))
manifest = {"schema": 1, "minShell": 1, "catalogVersion": catalog["version"], "files": files}
(root / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"Manifesto: {len(files)} arquivos · {catalog['version']}")

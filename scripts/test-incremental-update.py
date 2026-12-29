#!/usr/bin/env python3
"""Exercise the native updater core using the JDK, not a simulated Python model."""
import hashlib
import json
import subprocess
import shutil
import tempfile
from pathlib import Path
from zipfile import ZipFile

ROOT=Path(__file__).resolve().parents[1]
CORE=ROOT/"android/app/src/main/java/com/pabloerlis/ragnarokeden/IncrementalUpdate.java"
with tempfile.TemporaryDirectory() as tmp:
    tmp=Path(tmp)
    zip_path=tmp/"web-package.zip"
    subprocess.run(["python3",str(ROOT/"scripts/build-update-zip.py"),str(zip_path)],check=True)
    # Check exact contents and deterministic generation against the real catalogue.
    manifest=(ROOT/"web/manifest.json").read_bytes()
    entries=json.loads(manifest)["files"]
    with ZipFile(zip_path) as z:
        assert z.read("manifest.json")==manifest
        assert set(z.namelist())=={"manifest.json"}|{e["path"] for e in entries if not e.get("deferred")}
        for e in entries:
            if not e.get("deferred"):
                b=z.read(e["path"])
                assert len(b)==e["size"] and hashlib.sha256(b).hexdigest()==e["sha256"]
    duplicate=tmp/"second.zip"
    subprocess.run(["python3",str(ROOT/"scripts/build-update-zip.py"),str(duplicate)],check=True)
    assert zip_path.read_bytes()==duplicate.read_bytes()
    compiler=["javac"] if shutil.which("javac") else ["java","-m","jdk.compiler/com.sun.tools.javac.Main"]
    subprocess.run(compiler+["-d",str(tmp),str(CORE),str(ROOT/"scripts/IncrementalUpdateTest.java")],check=True)
    subprocess.run(["java","-cp",str(tmp),"com.pabloerlis.ragnarokeden.IncrementalUpdateTest",str(tmp)],check=True)

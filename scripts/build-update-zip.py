#!/usr/bin/env python3
"""Create deterministic ZIP for shell 5; the manifest remains the authority."""
import argparse
import hashlib
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1] / "web"


def build(root, output):
    raw = (root / "manifest.json").read_bytes()
    manifest = json.loads(raw)
    output.parent.mkdir(parents=True, exist_ok=True)
    with ZipFile(output, "w", compression=ZIP_DEFLATED, compresslevel=6) as archive:
        def write(path, data):
            info = ZipInfo(path, (2020, 1, 1, 0, 0, 0))
            info.compress_type = ZIP_DEFLATED
            archive.writestr(info, data, compresslevel=6)
        write("manifest.json", raw)
        for entry in manifest["files"]:
            if entry.get("deferred"):
                continue
            path = entry["path"]
            data = (root / path).read_bytes()
            if len(data) != entry["size"] or hashlib.sha256(data).hexdigest() != entry["sha256"]:
                raise ValueError(f"Manifest mismatch: {path}")
            write(path, data)
    print(f"ZIP: {output.stat().st_size:,} bytes · {manifest['catalogVersion']}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    build(ROOT, args.output)

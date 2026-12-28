#!/usr/bin/env python3
"""Register verified LATAM same-sprite aliases without copying raster bytes.

Input: JSON list of id, donor, map, x, y, evidence records, reviewed
against same-sprite database results. This tool validates the local identities
and provenance but does not independently fetch or verify the external evidence.
"""
import argparse
import hashlib
import json
import re
import runpy
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
asset_file = runpy.run_path(str(ROOT / "scripts/pack-static-visuals.py"))["asset_file"]

def apply(catalog, rows, repo=ROOT):
    refs = catalog["npcReferences"]
    by_id = {r["id"]: r for r in refs.values()}
    receipt = []
    seen = set()
    for row in rows:
        ident, donor = row["id"], row["donor"]
        coord = f"{row['map']} {row['x']}/{row['y']}"
        target, source = refs.get(coord), by_id.get(donor)
        if ident in seen or not target or target["id"] != ident or ident == donor or not source:
            raise ValueError(f"Identidade divergente/duplicada: {ident} {coord}")
        seen.add(ident)
        image = source.get("image", {})
        path = f"assets/npcs/{donor}.png"
        if image.get("path") != path or not image.get("source") or not image.get("permission"):
            raise ValueError(f"PNG doador inválido: {donor}")
        if row["evidence"] != source["url"] or not re.fullmatch(rf"https://ragnaplace\.com/pt/ro/latam/npc/{donor}(?:/[a-z0-9-]+)?/?", row["evidence"]):
            raise ValueError(f"Ficha de evidência inválida: {donor}")
        raw = asset_file(repo, path).read_bytes()
        if not raw.startswith(b"\x89PNG\r\n\x1a\n"):
            raise ValueError(f"PNG doador inválido: {donor}")
        alias = dict(path=path, source=image["source"], permission=image["permission"],
                     spriteEvidence=row["evidence"], sharedSpriteFromNpc=donor)
        if target.get("image") and target["image"] != alias:
            raise ValueError(f"Imagem existente não será substituída: {ident}")
        target["image"] = alias
        receipt.append(dict(row, name=target["name"], source=target["url"], path=path,
                            sha256=hashlib.sha256(raw).hexdigest()))
    return receipt

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("input", type=Path)
    p.add_argument("--version", required=True)
    p.add_argument("--receipt", required=True, type=Path)
    args = p.parse_args()
    path = ROOT / "web/quests.json"
    catalog = json.loads(path.read_text())
    rows = apply(catalog, json.loads(args.input.read_text()))
    catalog["version"] = args.version
    path.write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + "\n")
    args.receipt.write_text(json.dumps({"schema": 1, "catalogVersion": args.version, "aliases": rows}, ensure_ascii=False, indent=2) + "\n")
    print(f"{len(rows)} referências NPC vinculadas a PNGs existentes.")

if __name__ == "__main__":
    main()

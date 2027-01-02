#!/usr/bin/env python3
"""Index static, authorized PNG thumbnail files for the Eden guide."""
import argparse
import json
import re
import runpy
import struct
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "web"
DATA = json.loads((ROOT / "quests.json").read_text(encoding="utf-8"))

def filename(name):
    return re.sub(r"[^a-z0-9]+", "-", unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower()).strip("-") + ".png"

def targets(board=None):
    return sorted({o["target"] for q in DATA["quests"] if board is None or q["board"] == board for o in q["objectives"] if o["action"] == "caçar" and not o.get("anyMonster") and not o.get("variantRequired") and not o.get("mobIds") and o["target"] != "Monstros do mapa"})

def check_png(p):
    b = p.read_bytes()
    if len(b) < 45 or len(b) > 512 * 1024 or b[:16] != b"\x89PNG\r\n\x1a\n\x00\x00\x00\x0dIHDR":
        raise ValueError(f"PNG inválido ou grande demais: {p}")
    w, h = struct.unpack(">II", b[16:24])
    if not (1 <= w <= 512 and 1 <= h <= 512):
        raise ValueError(f"Dimensões fora de 1–512 px: {p}")
    pos = 8
    found_end = False
    while pos + 12 <= len(b):
        length = struct.unpack(">I", b[pos:pos+4])[0]
        kind = b[pos+4:pos+8]
        if pos + 12 + length > len(b):
            raise ValueError(f"PNG truncado: {p}")
        if kind == b"acTL":
            raise ValueError(f"Use uma imagem estática em vez de APNG: {p}")
        pos += 12 + length
        if kind == b"IEND":
            found_end = True
            break
    if not found_end:
        raise ValueError(f"PNG sem final válido: {p}")

def index():
    expected = {}
    for name in targets():
        f = filename(name)
        if f in expected and expected[f] != name:
            raise ValueError(f"Colisão de nomes: {name} / {expected[f]}")
        expected[f] = name
    helper=runpy.run_path(str(Path(__file__).with_name("pack-static-visuals.py")))
    result = {}
    for rel in helper["asset_paths"](ROOT.parent,"mobs"):
        p=helper["asset_file"](ROOT.parent,rel)
        if p.name not in expected:
            raise ValueError(f"Monstro não cadastrado: {p.name}")
        check_png(p)
        result[expected[p.name]]=rel
    content = "window.EdenMobSprites = Object.freeze(" + json.dumps(result, ensure_ascii=True, sort_keys=True, indent=2) + ");\n"
    (ROOT / "monster-sprites.js").write_text(content, encoding="utf-8")
    maps = {Path(rel).stem: rel for rel in helper["asset_paths"](ROOT.parent, "maps")}
    (ROOT / "map-sprites.js").write_text("window.EdenMapSprites = Object.freeze(" + json.dumps(maps, ensure_ascii=True, sort_keys=True, indent=2) + ");\n", encoding="utf-8")
    print(f"{len(result)} miniaturas disponíveis de {len(expected)} alvos únicos; {len(maps)} mapas.")

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--list", metavar="PLACA", help="Listar alvos e nomes esperados, sem alterar o pacote")
    args = parser.parse_args()
    if args.list:
        for name in targets(args.list):
            print(f"{name}\t{filename(name)}")
    else:
        index()

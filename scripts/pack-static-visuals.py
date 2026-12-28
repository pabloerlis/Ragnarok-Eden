#!/usr/bin/env python3
"""Pack existing, registered raster files into deterministic web shards.

The original PNG/WebP bytes remain individual Git files under
visuals/packed/assets/. No network, conversion, or new art is performed.
"""
import argparse
import base64
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "web"
PATH = re.compile(r"assets/(?:mobs|npcs|boards|episode-visuals|items)/[a-z0-9-]+\.png|assets/maps/[a-z0-9_]+\.webp")
SHARD = re.compile(r"packed-visuals-\d{3}\.js")
START = "  <!-- packed-visuals:start -->"
END = "  <!-- packed-visuals:end -->"
LIMIT = 2_000_000

def asset_paths(repo, kind):
    return sorted({p.relative_to(base).as_posix() for base in (repo/"web",repo/"visuals/packed") for p in (base/"assets"/kind).glob("*") if p.is_file() and PATH.fullmatch(p.relative_to(base).as_posix())})

def asset_file(repo, path):
    if not PATH.fullmatch(path): raise ValueError("Caminho visual inválido: "+path)
    local, packed = repo/"web"/path, repo/"visuals/packed"/path
    if local.is_file() and packed.is_file(): raise ValueError("Imagem duplicada: "+path)
    return packed if packed.is_file() else local

def generate(repo):
    archive=repo/"visuals/packed"
    rows={}
    for p in sorted(archive.rglob("*")):
        if not p.is_file(): continue
        path=p.relative_to(archive).as_posix()
        if not PATH.fullmatch(path) or (repo/"web"/path).exists(): raise ValueError("Imagem agrupada inválida/duplicada: "+path)
        raw=p.read_bytes()
        if not 12<=len(raw)<=512*1024: raise ValueError("Imagem agrupada acima do limite: "+path)
        png=raw.startswith(b"\x89PNG\r\n\x1a\n")
        webp=raw[:4]==b"RIFF" and raw[8:12]==b"WEBP"
        if not (png if path.endswith(".png") else webp): raise ValueError("Formato inválido: "+path)
        rows[path]=[len(raw),base64.b64encode(raw).decode("ascii")]
    shards={}
    head="window.EdenPackedVisuals = Object.assign(window.EdenPackedVisuals || Object.create(null), "
    def flush(group):
        name=f"packed-visuals-{len(shards):03d}.js"
        shards[name]=(head+json.dumps(group,ensure_ascii=True,separators=(",",":"))+");\n").encode()
    group={}; size=len(head)+4
    for key,row in rows.items():
        n=len(json.dumps({key:row},separators=(",",":")))+1
        if group and size+n>LIMIT: flush(group); group={}; size=len(head)+4
        group[key]=row; size+=n
    if group: flush(group)
    if len(shards)>90: raise ValueError("Quantidade de grupos excedida")
    return shards

def index_markup(text, shards):
    tags="\n".join(f'  <script src="{name}" defer></script>' for name in shards)
    block=START+"\n"+(tags+"\n" if tags else "")+END
    if START not in text and END not in text:
        token='  <script src="app.js" defer></script>'
        if text.count(token)!=1:raise ValueError("Tag de aplicação não encontrada")
        return text.replace(token,block+"\n"+token)
    if text.count(START)!=1 or text.count(END)!=1:raise ValueError("Marcadores inválidos")
    a,b=text.index(START),text.index(END)+len(END)
    if b<a:raise ValueError("Marcadores fora de ordem")
    return text[:a]+block+text[b:]

def sync(repo, check=False):
    web=repo/"web"; shards=generate(repo)
    old={p.name for p in web.glob("packed-visuals-*.js") if SHARD.fullmatch(p.name)}
    index=web/"index.html"; expected=index_markup(index.read_text(),shards)
    if check:
        if old!=set(shards) or index.read_text()!=expected or any((web/k).read_bytes()!=v for k,v in shards.items()):
            raise ValueError("Grupos visuais desatualizados; rode scripts/manifest.py")
    else:
        for k,v in shards.items():(web/k).write_bytes(v)
        for k in old-set(shards):(web/k).unlink()
        index.write_text(expected)
    return shards

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("--check",action="store_true")
    o=p.parse_args();print(f"Grupos visuais: {len(sync(ROOT,o.check))}")

#!/usr/bin/env python3
"""Index actual repository PNGs without embedding them in the APK/update bundle."""
import argparse
import base64
import shutil
import subprocess
import sys
import tempfile
import hashlib
import json
import re
import runpy
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
KEY=re.compile(r"(?:npc|mob|item)-[1-9][0-9]{0,8}|map-[a-z0-9_]{1,40}")
def generate(repo):
    registry=json.loads((repo/"docs/git-visual-sources.json").read_text())
    if registry.get("schema")!=1 or not isinstance(registry.get("images"),list) or len(registry["images"])>1800:
        raise ValueError("Índice de fontes visuais inválido.")
    q=json.loads((repo/"web/quests.json").read_text())
    episodes=json.loads((repo/"web/episodes.json").read_text())
    known={f"npc-{r['id']}" for r in [*q["npcReferences"].values(),*q["boardReferences"].values()]}
    known.update(f"mob-{r['id']}" for r in q["monsterReferences"].values())
    known.update("map-"+m for r in q["quests"] for m in r["maps"])
    known.update("map-"+m for m in q.get("mapLabels",{}))
    def walk(v):
        if isinstance(v,list):
            for x in v:walk(x)
        elif isinstance(v,dict):
            for coord in v.get("navi",[]):
                if isinstance(coord,str) and re.fullmatch(r"[a-z0-9_]{1,40}(?: \d{1,3}/\d{1,3})?",coord):known.add("map-"+coord.split()[0])
            for x in v.get("visuals",[]):
                if x.get("id"):known.add(f"{x['kind']}-{x['id']}")
            for k,x in v.items():
                if k!="visuals":walk(x)
    walk(episodes)
    check=runpy.run_path(str(repo/"scripts/prepare-sprites.py"))["check_png"]
    seen=set();images=[]
    for row in registry["images"]:
        key=row.get("key")
        if not isinstance(key,str) or not KEY.fullmatch(key) or key not in known or key in seen:
            raise ValueError(f"ID visual inválido ou duplicado: {key}")
        seen.add(key)
        if any(not isinstance(row.get(k),str) or not row[k].strip() for k in ("source","credit")):
            raise ValueError(f"Registre origem e crédito: {key}")
        file=repo/"visuals"/(key+".png")
        if not file.is_file():raise ValueError(f"Arquivo Git ausente: {key}")
        check(file);raw=file.read_bytes()
        images.append({"key":key,"path":"git-visuals/"+file.name,"size":len(raw),"sha256":hashlib.sha256(raw).hexdigest(),"source":row["source"],"credit":row["credit"]})
    actual={p.stem for p in (repo/"visuals").glob("*.png")}
    if seen!=actual:raise ValueError("PNG sem registro no índice de imagens Git.")
    return {"schema":1,"images":sorted(images,key=lambda r:r["key"])}
def install_pack(repo, pack_path, version):
    """Stage an existing approved pack, preserving its original PNG bytes."""
    pack=json.loads(pack_path.read_text())
    if pack.get("schema")!=1 or not isinstance(pack.get("images"),list) or not pack["images"]:
        raise ValueError("Pacote de imagens inválido.")
    q=json.loads((repo/"web/quests.json").read_text())
    if not re.fullmatch(r"\d+\.\d+\.\d+",version) or tuple(map(int,version.split(".")))<=tuple(map(int,q["version"].split("."))):
        raise ValueError("A versão deve aumentar.")
    with tempfile.TemporaryDirectory(prefix="eden-git-visuals-") as d:
        stage=Path(d)
        for folder in ("web","scripts","docs","visuals"):
            if (repo/folder).is_dir():shutil.copytree(repo/folder,stage/folder,ignore=shutil.ignore_patterns("__pycache__"))
        (stage/"visuals").mkdir(exist_ok=True)
        registry=stage/"docs/git-visual-sources.json"
        previous=json.loads(registry.read_text())
        records={r["key"]:r for r in previous["images"]}
        added=[];seen=set()
        for row in pack["images"]:
            key=row.get("key","").replace(":","-")
            if not KEY.fullmatch(key) or key in seen or row.get("mime")!="image/png":
                raise ValueError("Pacote Git exige PNG estático e ID único.")
            seen.add(key)
            if not isinstance(row.get("permission"),str) or not row["permission"].strip():
                raise ValueError("Registro de origem do pacote está incompleto.")
            raw=base64.b64decode(row["data"],validate=True)
            target=stage/"visuals"/(key+".png")
            if key in records:
                if not target.is_file() or target.read_bytes()!=raw:raise ValueError("Imagem já cadastrada mudou: "+key)
                continue
            target.write_bytes(raw)
            records[key]={"key":key,"source":row["source"],"credit":row["permission"]}
            added.append(target.relative_to(stage))
        if not added:
            print("0 imagens novas; checkout preservado.");return
        previous["images"]=sorted(records.values(),key=lambda r:r["key"])
        registry.write_text(json.dumps(previous,ensure_ascii=False,indent=2)+"\n")
        catalog=stage/"web/quests.json"
        catalog.write_text(catalog.read_text().replace(f'"version": "{q["version"]}"',f'"version": "{version}"',1))
        for tool in ("manifest.py","validate.py","test-package.py"):
            subprocess.run([sys.executable,str(stage/"scripts"/tool)],cwd=stage,check=True)
        subprocess.run(["node","scripts/test-web.js"],cwd=stage,check=True)
        changes=added+[Path("docs/git-visual-sources.json"),Path("web/git-visuals.json"),Path("web/quests.json"),Path("web/manifest.json")]
        original={p:(repo/p).read_bytes() if (repo/p).exists() else None for p in changes}
        completed=[]
        try:
            for p in changes:
                target=repo/p;target.parent.mkdir(parents=True,exist_ok=True)
                tmp=target.with_suffix(target.suffix+".tmp")
                tmp.write_bytes((stage/p).read_bytes());tmp.replace(target);completed.append(p)
        except Exception:
            for p in completed:
                if original[p] is None:(repo/p).unlink()
                else:(repo/p).write_bytes(original[p])
            raise
        print(f"Git: {len(added)} novos PNGs preparados; publique arquivos e índices juntos.")
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--check",action="store_true");p.add_argument("--install-pack",type=Path);p.add_argument("--version");args=p.parse_args()
    if args.install_pack:
        if not args.version:p.error("--install-pack exige --version")
        install_pack(ROOT,args.install_pack,args.version);sys.exit(0)
    generated=json.dumps(generate(ROOT),ensure_ascii=False,indent=2)+"\n"
    target=ROOT/"web/git-visuals.json"
    if args.check:
        if not target.is_file() or target.read_text()!=generated:raise SystemExit("Índice Git de imagens desatualizado.")
    else:target.write_text(generated)
    print(f"Índice Git externo: {len(json.loads(generated)['images'])} arquivos.")

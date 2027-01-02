#!/usr/bin/env python3
"""Incremental, offline-ready visual bundles from explicitly approved sources.

No guessing image URLs, scraping client assets, or inventing permissions.
Plan is metadata only. Only build reads the approved registry; use --apply
to update the web bundle, version and manifest after all checks pass.
"""
import argparse
import base64
import hashlib
import io
import json
import re
import runpy
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler

ROOT = Path(__file__).resolve().parents[1]
MAX_IMAGE = 262_500
MAX_BUNDLE = 8_000_000
MAX_ENCRYPTED_PLAIN = 5_900_000
KEY = re.compile(r"(?:(?:npc|mob|item):[1-9][0-9]{0,8}|map:[a-z0-9_]{1,40}|object:[a-z0-9-]{1,60})")
OBJECT_SOURCES = {
    "alberta-caixas-antigas": "https://ragnaplace.com/pt/ro/wiki/browiki/Miss%C3%A3o_Regional_de_Alberta",
    "alberta-objeto-suspeito": "https://ragnaplace.com/pt/ro/wiki/browiki/Miss%C3%A3o_Regional_de_Alberta",
    "payon-poco": "https://ragnaplace.com/en/ro/wiki/browiki/Miss%C3%A3o_Regional_de_Payon",
}
SHA = re.compile(r"[0-9a-f]{64}")
MIME = {"PNG": "image/png", "JPEG": "image/jpeg", "GIF": "image/gif", "WEBP": "image/webp"}


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def wire(obj):
    return (json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def source_matches(key, url):
    if not isinstance(key,str) or not KEY.fullmatch(key) or not isinstance(url,str):return False
    kind, ident = key.split(":")
    if kind=="object":return ident in OBJECT_SOURCES and url==OBJECT_SOURCES[ident]
    if kind=="map":
        return bool(re.fullmatch(rf"https://ragnaplace\.com/(?:(?:pt|en|es|de|zh-s|zh-t|ja)/ro/latam|pt/laro-pt)/map/{ident}(?:/[a-z0-9-]+)?/?",url)) or url in (f"https://latamro.com/mapa/{ident}",f"https://latamro.com/mapa/{ident}/")
    return isinstance(url, str) and bool(re.fullmatch(
        rf"https://ragnaplace\.com/(?:pt|en|es|de|zh-s|zh-t|ja)/ro/latam/{kind}/{ident}(?:/[a-z0-9-]+)?/?", url
    ) or (kind == "mob" and url in (f"https://latamro.com/monstro/{ident}", f"https://latamro.com/monstro/{ident}/")))


def inventory(repo, include_access=True):
    web = repo / "web"
    catalog, episodes = read(web / "quests.json"), read(web / "episodes.json")
    sprite_text = (web / "monster-sprites.js").read_text()
    sprites = json.loads(sprite_text[sprite_text.index("{"):sprite_text.rindex("}")+1])
    # Reuse the same exact-ID inventory as the previous audit, with no private
    # package in the baseline. Add the public bundle as locally covered.
    audit = runpy.run_path(str(repo / "scripts/audit-visual-inventory.py"))
    public = read(web / "visual-bundle.json")
    known_public = {r["key"] for r in public["images"]}
    git_keys=set()
    git_map_keys=set()
    if (web/"git-visuals.json").is_file():
        for row in read(web/"git-visuals.json")["images"]:
            key=row["key"].replace("-",":",1)
            file=repo/"visuals"/(row["key"]+".png")
            if file.is_file() and digest(file.read_bytes())==row["sha256"]:
                if re.fullmatch(r"map:[a-z0-9_]{1,40}",key): git_map_keys.add(key)
                elif KEY.fullmatch(key): git_keys.add(key)
    plan = audit["inventory"](catalog, episodes, {k for k in known_public if not k.startswith(("map:","object:"))}|git_keys, [], "local-checkout", sprites, include_rows=True)
    plan["coverage"]["historicalNamedMonsters"] = len(sprites)
    plan["coverage"]["publicBundle"] = len(known_public)
    plan["coverage"]["gitIndexed"] = len(git_keys | git_map_keys)
    plan["coverage"]["namedHuntTargets"] = len(set(sprites) | set(catalog["monsterReferences"]))
    plan["coverage"]["encryptedEnvelope"] = "empty" if read(web / "visual-encrypted.json").get("empty") is True else "unknown-without-key"
    # The current Eden catalog only models monster/NPC image IDs. Do not lose
    # the item objectives merely because their exact LATAM IDs are not yet
    # represented in the data model; group them by name for identity research.
    items = {}
    for quest in catalog["quests"]:
        for objective in quest["objectives"]:
            if objective["action"] not in ("caçar","falar") and objective["target"] not in catalog.get("itemReferences",{}):
                items.setdefault(objective["target"], []).append({"quest":quest["id"],"action":objective["action"]})
    plan["unresolvedQuestItems"] = [{"name":name,"kind":"item","contexts":contexts} for name,contexts in sorted(items.items())]
    plan["coverage"]["unresolvedQuestItemNames"] = len(items)
    # Exact map codes in the mission catalogue are also valid private/bundled
    # targets. Keep them separate from the historic numeric-ID inventory.
    map_targets={}
    def add_map(code,context):
        key="map:"+code
        if not KEY.fullmatch(key):return
        if key not in map_targets:
            source=catalog.get("mapLinks",{}).get(code)
            if not source_matches(key,source):source=f"https://latamro.com/mapa/{code}/"
            local=any((base/(code+".webp")).is_file() for base in (web/"assets/maps",repo/"visuals/packed/assets/maps"))
            map_targets[key]={"key":key,"kind":"map","name":catalog.get("mapLabels",{}).get(code,code),"sources":[source],"historicalLocal":local,"coveredByPack":key in known_public|git_map_keys,"contexts":[]}
        if context not in map_targets[key]["contexts"]:map_targets[key]["contexts"].append(context)
    for quest in catalog["quests"]:
        for code in quest["maps"]:
            add_map(code,{"type":"eden-map","board":quest["board"],"quest":quest["id"]})
    for access in catalog.get("standaloneAccesses",[]):
        for code in dict.fromkeys([*access["maps"],access["navi"].split()[0],*(c.split()[0] for step in access["steps"] for c in step["navi"])]):
            add_map(code,{"type":"standalone-access","access":access["id"],"title":access["title"]})
    plan["mapTargets"]=[map_targets[key] for key in sorted(map_targets)]
    plan["mapPending"]=[r for r in plan["mapTargets"] if not (r["historicalLocal"] or r["coveredByPack"])]

    # Regional objects have exact documented identities without game NPC IDs.
    # Keep this inventory separate so numeric-ID metrics remain truthful.
    object_targets=[]
    for ident,ref in sorted(catalog.get("regionalObjectReferences",{}).items()):
        key="object:"+ident
        if not source_matches(key,ref.get("source")):raise ValueError("Objeto regional sem fonte exata: "+ident)
        contexts=[{"type":"eden-object","board":q["board"],"quest":q["id"]} for q in catalog["quests"]
                  if any(o.get("objectKey")==ident for o in q.get("regionalObjects",[]))]
        object_targets.append({"key":key,"kind":"object","name":ref["name"],"sources":[ref["source"]],
                               "historicalLocal":False,"coveredByPack":key in known_public,"contexts":contexts})
    plan["objectTargets"]=object_targets
    plan["objectPending"]=[r for r in object_targets if not r["coveredByPack"]]

    # A mission-oriented report includes map codes and missing NPC identities,
    # even when they are absent from the exact numeric-ID registry.
    from collections import defaultdict
    boards=defaultdict(list)
    covered_keys={r["key"] for r in plan["identified"]+plan["mapTargets"]+plan["objectTargets"] if r["historicalLocal"] or r["coveredByPack"]}
    for quest in catalog["quests"]:
        entities=[]
        def record(kind,name,key,local=False):
            row={"kind":kind,"name":name,"key":key,"status":"image" if local or key in covered_keys or key in git_map_keys else "pending" if key else "identity"}
            if row not in entities: entities.append(row)
        board=quest["board"]
        ref=catalog["boardReferences"].get(board)
        if ref: record("board",ref["name"],f"npc:{ref['id']}",bool(ref.get("image")))
        for field,name_field in (("npcCoord","npc"),("deliveryCoord","deliveryNpc")):
            coord=quest.get(field)
            if coord:
                coord=re.sub(r"^(\S+) (\d+) (\d+)$",r"\1 \2/\3",coord)
                if quest.get("npc")=="Monstrólogo" and coord=="moc_para01 16/33":coord="moc_para01 18/35"
                ref=catalog["npcReferences"].get(coord)
                record("npc",ref["name"] if ref else quest.get(name_field) or coord,f"npc:{ref['id']}" if ref else None,bool(ref and ref.get("image")))
            elif field=="npcCoord" and quest.get("npc") and not quest.get("regionalNpcCoords"):
                record("npc",quest["npc"],None)
        access=quest.get("access",{}) if include_access else {}
        if access.get("type") in ("npc","quest") and access.get("navi"):
            coord=re.sub(r"^(\S+) (\d+) (\d+)$",r"\1 \2/\3",access["navi"])
            ref=catalog["npcReferences"].get(coord)
            if ref:
                record("npc",ref["name"],f"npc:{ref['id']}",bool(ref.get("image")))
            else:
                # An access coordinate could be a portal, not necessarily an NPC.
                record("access",coord,None)
        if access.get("navi"):
            code=access["navi"].split()[0]
            record("map",code,"map:"+code,((web/"assets/maps"/(code+".webp")).is_file() or (repo/"visuals/packed/assets/maps"/(code+".webp")).is_file()))
        for v in access.get("visuals",[]):
            ref=catalog.get("itemReferences",{}).get(v["name"],{})
            local=bool(v.get("image")) or (v["kind"]=="mob" and v["name"] in sprites) or (v["kind"]=="item" and ref.get("id")==v["id"] and bool(ref.get("image")))
            record(v["kind"],v["name"],f"{v['kind']}:{v['id']}",local)
        route_ids=access.get("routeIds",[])+([access["alternativeRoute"]] if access.get("alternativeRoute") else [])
        shared_steps=[step for rid in route_ids for phase in catalog["accessRoutes"][rid]["phases"] for step in phase["steps"]]
        for step in shared_steps:
            for v in step.get("visuals",[]):
                ident=v.get("id")
                item=catalog.get("itemReferences",{}).get(v["name"],{})
                npc=next((r for r in catalog["npcReferences"].values() if r["id"]==ident and r.get("image")),None) if v["kind"]=="npc" and ident else None
                local=bool(v.get("image") or npc or (v["kind"]=="npc" and not ident and audit["instance_sprite_donor"](catalog["npcReferences"],v.get("instanceSprite"))) or (ident and v["kind"]=="mob" and v["name"] in sprites) or (ident and v["kind"]=="item" and item.get("id")==ident and item.get("image")))
                record(v["kind"],v["name"],f"{v['kind']}:{ident}" if ident else None,local)
        for step in access.get("steps",[])+shared_steps:
            for coord in step["navi"]:
                ref=catalog["npcReferences"].get(coord)
                code=coord.split()[0]
                if ref:
                    record("npc",ref["name"],f"npc:{ref['id']}",bool(ref.get("image")))
                elif coord!=access.get("navi"):
                    record("access",coord,None)
                record("map",code,"map:"+code,((web/"assets/maps"/(code+".webp")).is_file() or (repo/"visuals/packed/assets/maps"/(code+".webp")).is_file()))
        for coord in quest.get("regionalNpcCoords",[])+quest.get("regionalTargetCoords",[]):
            ref=catalog["npcReferences"][coord]
            record("npc",ref["name"],f"npc:{ref['id']}",bool(ref.get("image")))
        for obj in quest.get("regionalObjects",[]):
            record("npc",obj["name"],"object:"+obj["objectKey"] if obj.get("objectKey") else None)
        for c in quest.get("collectionSources",[]):
            p=catalog["campaignMonsterProfiles"][str(c["mobId"])]
            record("mob",p["name"],f"mob:{c['mobId']}")
        for item in quest.get("rewardItems",[]):
            record("item",item["name"],f"item:{item['id']}")
        for obj in quest["objectives"]:
            name=obj["target"]
            if obj.get("mobIds"):
                for ident in obj["mobIds"]:
                    p=catalog["campaignMonsterProfiles"][str(ident)]
                    record("mob",p["name"],f"mob:{ident}")
                continue
            if obj["action"]=="falar":
                ref=catalog["npcReferences"][obj["npcCoord"]]
                record("npc",ref["name"],f"npc:{ref['id']}",bool(ref.get("image")))
                continue
            kind="mob" if obj["action"]=="caçar" else "item"
            if kind=="mob" and (obj.get("anyMonster") or obj.get("variantRequired") or name=="Monstros do mapa"): continue
            refs=catalog["monsterReferences"] if kind=="mob" else catalog.get("itemReferences",{})
            ref=refs.get(name,{}) or (catalog.get("monsterProfiles",{}).get(name,{}) if kind=="mob" and board=="130+" else {})
            record(kind,name,f"{kind}:{ref['id']}" if ref else None,name in sprites if kind=="mob" else bool(ref.get("image")))
        if quest.get("weeklyGuide"):
            w=next(a["weekly"] for a in catalog["standaloneAccesses"] if a["id"]==quest["weeklyGuide"])
            for v in w["variants"]:
                b=next(b for b in catalog["illusionSpecialBosses"][quest["maps"][0]] if b["id"]==v["mobId"])
                record("mob",b["name"],f"mob:{b['id']}")
                item=v["reward"];record("item",item["name"],f"item:{item['id']}")
        if quest.get("agencyGuide"):
            record("npc","Joel (cadastro em prontera 47/228)",None)
            agency=next(a["agency"] for a in catalog["standaloneAccesses"] if a["id"]==quest["agencyGuide"])
            alt=catalog["npcReferences"].get(agency.get("alternateCoord"))
            if alt: record("npc",alt["name"],f"npc:{alt['id']}",bool(alt.get("image")))
        for code in quest["maps"]:
            if quest.get("agencyGuide"):
                for v in catalog.get("illusionMapPopulations",{}).get(code,{}).get("entries",[]):
                    record("mob",v["name"],f"mob:{v['id']}")
            if board=="130+":
                for v in catalog.get("boardMapMonsters",{}).get(code,{}).get("entries",[]):
                    record("mob",v["name"],f"mob:{v['id']}",bool(v.get("imagePath")))
            record("map",code,"map:"+code,((web/"assets/maps"/(code+".webp")).is_file() or (repo/"visuals/packed/assets/maps"/(code+".webp")).is_file()))
        boards[board].append({"id":quest["id"],"name":quest["name"],"entities":entities})
    plan["missionsByBoard"]=dict(boards)
    standalone=[]
    for access in catalog.get("standaloneAccesses",[]):
        def belongs(row):
            return any(c.get("type")=="standalone-access" and c.get("access")==access["id"] for c in row["contexts"])
        entities=[{"kind":r["kind"],"name":r["name"],"key":r["key"],"status":"image" if r["key"] in covered_keys else "pending"} for r in plan["identified"]+plan["mapTargets"] if belongs(r)]
        unresolved=[r for r in plan["unresolved"] if r.get("context",{}).get("type")=="standalone-access" and r["context"].get("access")==access["id"]]
        standalone.append({"id":access["id"],"name":access["title"],"entities":entities,"unresolved":unresolved})
    plan["standaloneAccesses"]=standalone
    return plan, public


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def https_url(url):
    if not isinstance(url, str) or any(c.isspace() for c in url):
        return False
    try:
        u = urlsplit(url)
        return u.scheme == "https" and bool(u.hostname) and not u.username and not u.password and u.port in (None, 443) and not u.fragment
    except ValueError:
        return False


def fetch_url(url):
    # Direct, approved HTTPS URLs only. No redirects, credentials, HTML pages,
    # automated scraping, or access-control workarounds.
    request = Request(url, headers={"User-Agent": "RagnarokEdenVisualPipeline/1", "Accept": "image/png,image/jpeg,image/gif,image/webp"})
    with build_opener(NoRedirect).open(request, timeout=20) as response:
        if response.status != 200:
            raise ValueError("Download não retornou HTTP 200.")
        raw = response.read(MAX_IMAGE + 1)
    return raw


def bounded_read(path):
    with path.open("rb") as file:
        return file.read(MAX_IMAGE + 1)


def inspect(raw):
    # Pillow verifies actual raster contents, not extension or header alone.
    from PIL import Image
    if not 0 < len(raw) <= MAX_IMAGE:
        raise ValueError("Imagem excede o limite de 262.500 bytes.")
    with Image.open(io.BytesIO(raw)) as im:
        if im.format not in MIME or not (1 <= im.width <= 1024 and 1 <= im.height <= 1024):
            raise ValueError("Formato/dimensão não suportado.")
        mime = MIME[im.format]
        im.verify()
    with Image.open(io.BytesIO(raw)) as im:
        count = getattr(im, "n_frames", 1)
        if count > 120 or im.width * im.height * count > 16_000_000:
            raise ValueError("Raster animado excede o limite de decodificação.")
        for i in range(count):
            im.seek(i)
            im.load()
    return mime


def validate_approval(entry):
    permission = entry.get("permission")
    if entry.get("approved") is not True or not isinstance(permission, str) or not permission.strip() or len(permission) > 500:
        raise ValueError("Autorização documentada para distribuição no guia é obrigatória.")
    evidence = entry.get("evidence")
    if not https_url(evidence):
        raise ValueError("URL HTTPS do registro de autorização é obrigatória.")
    holder = entry.get("rightsHolder")
    if not isinstance(holder, str) or not holder.strip() or len(holder) > 100:
        raise ValueError("Titular/crédito precisa ser informado.")
    result = f"{holder.strip()} — {permission.strip()} — {evidence}"
    if len(result) > 500:
        raise ValueError("Registro de autorização excede 500 caracteres.")
    return result


def validate_registry(registry, targets, existing):
    if registry.get("schema") != 1 or not isinstance(registry.get("images"), list):
        raise ValueError("Registro de fontes inválido.")
    result, seen = [], set()
    for entry in registry["images"]:
        if not isinstance(entry, dict) or not isinstance(entry.get("key"), str) or not KEY.fullmatch(entry["key"]):
            raise ValueError("Chave de entidade inválida.")
        key = entry["key"]
        if key in seen:
            raise ValueError(f"ID duplicado: {key}")
        seen.add(key)
        if key not in targets:
            raise ValueError(f"ID sem ficha exata no catálogo: {key}")
        if targets[key]["historicalLocal"]:
            raise ValueError(f"ID já tem imagem histórica incorporada: {key}")
        permission = validate_approval(entry)
        if bool(entry.get("url")) == bool(entry.get("file")):
            raise ValueError(f"Informe URL ou arquivo local para {key}.")
        if not isinstance(entry.get("sha256"), str) or not SHA.fullmatch(entry["sha256"]):
            raise ValueError(f"SHA-256 do arquivo aprovado é obrigatório: {key}")
        if entry.get("url") and not https_url(entry["url"]):
            raise ValueError(f"URL direta HTTPS inválida: {key}")
        if entry.get("file") and not isinstance(entry["file"], str):
            raise ValueError(f"Arquivo local inválido: {key}")
        if key in existing:
            if digest(base64.b64decode(existing[key]["data"], validate=True)) != entry["sha256"]:
                raise ValueError(f"Imagem já instalada mudou: {key}. Revisão explícita necessária.")
            continue
        result.append((entry, targets[key], permission))
    return result


def acquire(entry, cache, registry_dir, fetcher=fetch_url):
    expected = entry["sha256"]
    path = cache / (expected + ".raster")
    if path.is_file():
        raw = bounded_read(path)
        if digest(raw) != expected:
            raise ValueError(f"Cache corrompido: {entry['key']}")
        return raw, True
    if entry.get("url"):
        raw = fetcher(entry["url"])
    else:
        raw = bounded_read((registry_dir / entry["file"]).resolve())
    if digest(raw) != expected:
        raise ValueError(f"SHA-256 divergente: {entry['key']}")
    inspect(raw)
    cache.mkdir(parents=True, exist_ok=True)
    # Never cache unvalidated bytes. Replace atomically only after validation.
    with tempfile.NamedTemporaryFile(dir=cache, delete=False) as f:
        tmp = Path(f.name)
        f.write(raw)
    tmp.replace(path)
    return raw, False


def build(registry, plan, baseline, cache, registry_dir, fetcher=fetch_url):
    targets = {r["key"]: r for r in plan["identified"]+plan.get("mapTargets",[])+plan.get("objectTargets",[])}
    rows = list(baseline["images"])
    seen = {r["key"] for r in rows}
    entries = validate_registry(registry, targets, {r["key"]:r for r in rows})
    if len(seen) != len(rows):
        raise ValueError("Pacote existente tem IDs duplicados.")
    cached = 0
    for entry, target, permission in entries:
        key = target["key"]
        if key in seen:
            raise ValueError(f"ID já presente: {key}")
        raw, from_cache = acquire(entry, cache, registry_dir, fetcher)
        cached += int(from_cache)
        mime = inspect(raw)
        source = next((u for u in target["sources"] if source_matches(key, u)), None)
        if not source:
            raise ValueError(f"Ficha não corresponde à entidade: {key}")
        # Provenance is explicitly recorded, including the origin; the webpage
        # never needs to access the URL to display the image.
        origin = entry.get("url") or Path(entry["file"]).name
        if len(origin) > 250 or not origin or any(ord(c) < 32 or ord(c) == 127 for c in origin):
            raise ValueError("Origem longa demais para o registro. Use arquivo local verificado.")
        provenance = {"type":"local", "filename":key.replace(":","-") + "." + mime.split("/")[1],
                      "description":("Fonte aprovada: " + origin), "confirmed":True}
        rows.append({"key": key, "name": target["name"], "source":source, "provenance":provenance,
                     "permission":permission, "mime":mime, "data":base64.b64encode(raw).decode("ascii")})
        seen.add(key)
    pack = {"schema": 1, "images": sorted(rows, key=lambda r:r["key"])}
    if len(rows) > 1800 or len(wire(pack)) > MAX_BUNDLE:
        raise ValueError("Limite de pacote atingido; não publique parcialmente nem sobrescreva o anterior.")
    return pack, {"new": len(entries), "cacheHits": cached, "total": len(rows), "bytes": len(wire(pack))}


def apply(repo, filename, payload, version, receipt=None):
    if not re.fullmatch(r"\d+\.\d+\.\d+", version):
        raise ValueError("Versão deve seguir X.Y.Z.")
    web = repo / "web"
    q = read(web / "quests.json")
    if tuple(map(int, version.split("."))) <= tuple(map(int, q["version"].split("."))):
        raise ValueError("A versão precisa aumentar.")
    # Stage and validate in an isolated copy; existing project remains intact
    # on errors. No push/commit is performed by this script.
    paths = [Path("web")/x for x in (filename, "quests.json", "manifest.json")]
    if receipt is not None:
        paths.append(Path("docs/visual-encrypted-index.json"))
    original = {path: (repo/path).read_bytes() if (repo/path).exists() else None for path in paths}
    with tempfile.TemporaryDirectory(prefix="eden-visual-stage-") as d:
        stage = Path(d)
        for folder in ("web", "scripts", "docs", "visuals"):
            if (repo/folder).is_dir():
                shutil.copytree(repo/folder, stage/folder, ignore=shutil.ignore_patterns("__pycache__", "node_modules"))
        target = stage/"web"/filename
        target.write_bytes(payload)
        if receipt is not None:
            (stage/"docs/visual-encrypted-index.json").write_bytes(wire(receipt))
        data = (stage/"web"/"quests.json").read_text()
        # Preserve formatting and IDs in the large catalog.
        data = data.replace(f'"version": "{q["version"]}"', f'"version": "{version}"', 1)
        (stage/"web"/"quests.json").write_text(data, encoding="utf-8")
        if read(stage/"web"/"quests.json")["version"] != version:
            raise ValueError("Não foi possível incrementar a versão.")
        for script in ("manifest.py", "validate.py", "test-package.py"):
            subprocess.run([sys.executable, str(stage/"scripts"/script)], cwd=stage, check=True)
        for script in sorted((stage/"scripts").glob("test-*.js")):
            if "browser" in script.stem or script.stem in ("test-journey", "test-quality"):
                continue  # Real browser regressions run in GitHub Actions.
            subprocess.run(["node", str(script)], cwd=stage, check=True)
        for path in paths:
            now = (repo/path).read_bytes() if (repo/path).exists() else None
            if now != original[path]:
                raise ValueError("Checkout alterado durante validação; ação cancelada.")
        changed = []
        try:
            for path in paths:
                tmp = (repo/path).with_suffix((repo/path).suffix + ".tmp")
                tmp.write_bytes((stage/path).read_bytes())
                tmp.replace(repo/path)
                changed.append(path)
        except Exception:
            for path in changed:
                if original[path] is None:
                    (repo/path).unlink()
                else:
                    (repo/path).write_bytes(original[path])
            raise


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--repo", type=Path, default=ROOT)
    sub = p.add_subparsers(dest="command", required=True)
    plan = sub.add_parser("plan", help="Inventário deduplicado, sem imagens ou chamadas de rede")
    plan.add_argument("--out", type=Path, default=Path(".visual-cache/queue.json"))
    plan.add_argument("--board", help="Resumo e fila por placa (ex.: 40–69)")
    plan.add_argument("--direct", action="store_true", help="Somente entidades diretas das missões, sem cadeias de acesso")
    plan.add_argument("--next", type=int, default=0, help="Imprimir somente os próximos N registros")
    buildp = sub.add_parser("build", help="Baixar/verificar somente as fontes aprovadas, preparar pacote")
    buildp.add_argument("--registry", type=Path, default=Path("docs/visual-sources.json"))
    buildp.add_argument("--cache", type=Path, default=Path(".visual-cache/rasters"))
    buildp.add_argument("--out", type=Path, default=Path(".visual-cache/visual-bundle.json"))
    buildp.add_argument("--public-key", type=Path, help="RSA público do APK-base 3; produz envelope cifrado")
    buildp.add_argument("--apply", action="store_true", help="Instalar no checkout após validação")
    buildp.add_argument("--version", help="Nova versão do catálogo, obrigatória com --apply")
    args = p.parse_args()
    repo = args.repo.resolve()
    report, baseline = inventory(repo, include_access=not (args.command=="plan" and args.direct))
    if args.command == "plan":
        args.out.parent.mkdir(parents=True, exist_ok=True)
        if args.direct:
            eligible=[m for b,ms in report["missionsByBoard"].items() if b not in ("SJM","Diárias","Semanais") and (not args.board or b==args.board) for m in ms]
            keys={e["key"] for m in eligible for e in m["entities"] if e["status"]=="pending"}
            report["directPending"]=[r for r in report["pending"]+report["mapPending"]+report["objectPending"] if r["key"] in keys]
            report["directScope"]=args.board or "Placas do Éden"
        args.out.write_bytes(wire(report))
        if not 0 <= args.next <= 100:
            p.error("--next deve estar entre 0 e 100")
        c=report["coverage"]
        print(f'Imagens históricas: {c["historicalNamedMonsters"]}; bundle público: {c["publicBundle"]}; Git por ID: {c["gitIndexed"]}; IDs pendentes: {c["missingUnique"]}; ocorrências sem ID em episódios: {c["unresolved"]}; itens Éden sem ID: {c["unresolvedQuestItemNames"]}; envelope: {c["encryptedEnvelope"]}.')
        pending=report["pending"]+report["mapPending"]+report["objectPending"]
        if args.board or args.direct:
            missions=report["missionsByBoard"].get(args.board) if args.board else [m for board,ms in report["missionsByBoard"].items() if board not in ("SJM","Diárias","Semanais") for m in ms]
            if missions is None: p.error("Placa não encontrada")
            from collections import Counter
            unique={(e["kind"],e["key"] or e["name"]):e for m in missions for e in m["entities"]}
            print(f"{args.board or 'Placas do Éden'}: {len(missions)} missões")
            keys={e["key"] for e in unique.values() if e["status"]=="pending"}
            for kind in sorted({k[0] for k in unique}):
                counts=Counter(e["status"] for e in unique.values() if e["kind"]==kind)
                print(f"{kind}: {counts['image']}/{sum(counts.values())} com imagem; {counts['pending']} pendentes; {counts['identity']} sem referência")
            pending=[r for r in pending if r["key"] in keys]
            if args.direct:print(f"Objetos regionais sem ID numérico: {sum(r['kind']=='object' for r in pending)} pendentes (chaves locais).")
        for r in pending[:args.next]:
            print(f"{r['key']}\t{r['name']}\t{r['sources'][0] if r['sources'] else ''}")
        return
    # Keep input/output/cache out of the published web tree.
    for path in (args.registry, args.cache, args.out):
        if path.resolve().is_relative_to(repo/"web"):
            raise ValueError("Registro, cache e saída intermediária não devem ficar em web/.")
    if args.apply and not args.version:
        p.error("--apply exige --version")
    registry = read(args.registry)
    previous = {}
    if args.public_key:
        # Rebuild a cumulative envelope from the complete approved registry.
        # Never replace a nonempty envelope unless its exact published hash and
        # prior approved IDs are recorded in the metadata-only receipt.
        envelope_path = repo/"web/visual-encrypted.json"
        receipt_path = repo/"docs/visual-encrypted-index.json"
        if not read(envelope_path).get("empty") is True:
            if not receipt_path.is_file():
                raise ValueError("Envelope anterior sem índice verificável; não será substituído.")
            receipt = read(receipt_path)
            if receipt.get("schema") != 1 or receipt.get("envelopeSha256") != digest(envelope_path.read_bytes()):
                raise ValueError("Índice não corresponde ao envelope anterior.")
            previous = receipt["images"]
            registry_hashes = {r.get("key"):r.get("sha256") for r in registry["images"] if isinstance(r,dict)}
            if any(registry_hashes.get(k) != h for k,h in previous.items()):
                raise ValueError("Registro cumulativo incompleto ou imagem anterior alterada; preserve o envelope.")
            if receipt.get("publicKeySha256") != digest(args.public_key.read_bytes()):
                raise ValueError("A chave pública é diferente da usada no envelope anterior.")
            if set(registry_hashes) == set(previous):
                validate_registry(registry,{r["key"]:r for r in report["identified"]},{})
                print("0 imagens novas aprovadas; envelope e manifesto preservados.")
                return
        if any(r.get("key") in {x["key"] for x in baseline["images"]} for r in registry["images"] if isinstance(r,dict)):
            raise ValueError("Registro cifrado contém IDs já publicados em claro. Use registro separado.")
        baseline = {"schema":1,"images":[]}
    pack, stats = build(registry, report, baseline, args.cache, args.registry.resolve().parent)
    if not stats["new"]:
        print("0 imagens novas aprovadas; pacote e manifesto preservados.")
        return
    payload = wire(pack)
    subprocess.run(["node","-e","const fs=require('fs'); const vm=require('vm'); const ctx=vm.createContext({window:{},atob}); vm.runInContext(fs.readFileSync('web/private-visuals.js','utf8'),ctx);ctx.window.EdenVisuals.parseBundle(fs.readFileSync(0,'utf8'));"],cwd=repo,input=payload,check=True)
    filename = "visual-bundle.json"
    receipt = None
    if args.public_key:
        if len(payload) > MAX_ENCRYPTED_PLAIN:
            raise ValueError("Pacote excede o limite de criptografia do APK-base 3.")
        encrypt = runpy.run_path(str(repo/"scripts/encrypt-visual-pack.py"))["encrypt_pack"]
        payload = encrypt(payload, args.public_key.read_bytes())
        filename = "visual-encrypted.json"
        receipt = {"schema":1,"envelopeSha256":digest(payload),"publicKeySha256":digest(args.public_key.read_bytes()),
                   "images":{r["key"]:digest(base64.b64decode(r["data"],validate=True)) for r in pack["images"]}}
        stats["new"] = len(set(receipt["images"]) - set(previous))
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_bytes(payload)
    if args.apply:
        apply(repo, filename, payload, args.version, receipt)
    if receipt is not None:
        args.out.with_name(args.out.name+".index.json").write_bytes(wire(receipt))
    print(json.dumps({**stats, "outputBytes":len(payload), "applied":args.apply, "target":filename}, separators=(",", ":")))


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print("Erro:", exc, file=sys.stderr)
        sys.exit(1)

#!/usr/bin/env python3
"""Offline regression: approved synthetic PNGs, no external/third-party art."""
import copy
import io
import json
import runpy
import subprocess
import sys
import tempfile
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
m = runpy.run_path(str(root/"scripts/visual-pipeline.py"))
plan, baseline = m["inventory"](root)
assert plan["coverage"]["historicalNamedMonsters"] == len(list((root/"web/assets/mobs").glob("*.png"))) + len(list((root/"visuals/packed/assets/mobs").glob("*.png")))
assert plan["coverage"]["missingUnique"] == len(plan["pending"])
assert len({r["key"] for r in plan["pending"]}) == len(plan["pending"])
assert all(not r["historicalLocal"] for r in plan["pending"])
assert len(plan["identified"]) == plan["coverage"]["unique"]
assert plan["coverage"]["unresolvedQuestItemNames"]==0
assert plan["coverage"]["instanceVisualOccurrences"]==114
from collections import Counter
assert Counter(r["name"] for r in plan["instanceVisuals"])=={
    "Skia Nerius":28,"Pilha de Pólvora":53,"Objeto Suspeito":26,"Arivero Yuhrik":6,"Luz azul (passagem)":1}
assert not any(r["name"] in ("Mutantes (história)","Pilha de Pólvora","Objeto Suspeito","Arivero Yuhrik") for r in plan["unresolved"])
assert all(any(r["id"]==ident and r["historicalLocal"] for r in plan["identified"] if r["kind"]=="mob") for ident in (20348,20349,20350))
assert not any(r["name"]=="Skia Nerius" and r["context"].get("step")=="skia" for r in plan["unresolved"])
assert not any(r["key"]=="map:iz_dun02" for r in plan["mapPending"]), "mapa iz_dun02 já tem imagem local"
assert m["source_matches"]("map:iz_dun02","https://latamro.com/mapa/iz_dun02/")
assert not m["source_matches"]("map:iz_dun02","https://latamro.com/mapa/pay_dun00/")

pops=json.loads((root/"web/quests.json").read_text())["illusionMapPopulations"]
assert {m:sum(v["count"] for v in p["entries"]) for m,p in pops.items()}=={"pay_d03_i":95,"gef_d01_i":139,"iz_d04_i":225,"iz_d05_i":225,"tur_d03_i":90,"tur_d04_i":140,"ein_d02_i":270,"com_d02_i":302,"ant_d02_i":201,"ice_d03_i":140,"prt_mz03_i":219}
poprows=[r for r in plan["identified"] if any(c.get("role")=="population" for c in r["contexts"])]
special_rows=[r for r in plan["identified"] if any(c.get("role")=="special-boss" for c in r["contexts"])]
assert {r["id"] for r in special_rows}=={20260,20843,20811,3758,3764,3757,3756,3796,3804,20520,20521,20522,20523,20524}
assert any(r["key"]=="item:300151" and any(c.get("role")=="special-boss-drop" for c in r["contexts"]) for r in plan["identified"])
assert len(poprows)==70
drop_rows=[r for r in plan["identified"] if any(c.get("role")=="drop" for c in r["contexts"])]
assert len(drop_rows)==318
assert sum(r["historicalLocal"] or r["coveredByPack"] for r in drop_rows)==32
assert any(r["key"]=="item:27286" for r in plan["pending"])
map_drop_rows=[r for r in plan["identified"] if any(c.get("role")=="map-drop" for c in r["contexts"])]
assert len(map_drop_rows)==76
assert any(r["key"]=="item:100423" for r in plan["pending"])


assert all(sum(g["count"] for g in v["groups"])==v["count"] for m in ("ice_d03_i","prt_mz03_i") for v in pops[m]["entries"])
assert {r["key"] for r in poprows} >= {"mob:3753","mob:21395","mob:3799"}
assert all(r["historicalLocal"] for r in poprows if r["id"] in (20261,20259,20271,21394))
turtle=next(a for a in plan["standaloneAccesses"] if a["id"]=="ilusao-tartaruga")
turtle_rows={r["key"]:r["status"] for r in turtle["entities"]}
assert set(turtle_rows)>={"npc:129","npc:7572","npc:7573","npc:7574","npc:7575","npc:7576","npc:7578","npc:7579","mob:3800","mob:3801","mob:3802","mob:3803","mob:3799","item:7564","item:25271","map:alberta","map:tur_d03_i","map:tur_d04_i"}
assert turtle_rows["npc:7574"]=="image" and turtle_rows["map:alberta"]=="image"
bear=next(a for a in plan["standaloneAccesses"] if a["id"]=="ilusao-ursinho")
assert {r["key"] for r in bear["entities"]} >= {"npc:1512","npc:1513","npc:1520","npc:1521"}
assert not bear["unresolved"]
twins=next(a for a in plan["standaloneAccesses"] if a["id"]=="ilusao-gemeas")
twin_rows={r["key"]:r["status"] for r in twins["entities"]}
assert all(twin_rows[f"npc:{i}"]=="image" for i in (497,499,501))
assert all(twin_rows[f"npc:{i}"]=="image" for i in (496,498,500))
assert not twins["unresolved"]
assert all(twin_rows[f"npc:{i}"]=="image" for i in (491,495))
alias_keys={r["key"]:r["historicalLocal"] for r in plan["identified"]}
assert all(alias_keys[f"npc:{i}"] for i in (827,989,1475,1521,1728,1756,1766,1782,3024,5494,5770,6198))
assert "npc:3023" not in alias_keys

vamp=next(a for a in plan["standaloneAccesses"] if a["id"]=="ilusao-vampiro")
assert {r["key"] for r in vamp["entities"]} >= {"npc:1770","npc:1771"}
assert not vamp["unresolved"]
ice=next(a for a in plan["standaloneAccesses"] if a["id"]=="ilusao-gelo")
assert "npc:2678" in {r["key"] for r in ice["entities"]}
assert [r["name"] for r in ice["unresolved"]]==["Eliane"]

luanda=next(a for a in plan["standaloneAccesses"] if a["id"]=="ilusao-luanda")
assert {r["key"] for r in luanda["entities"]} >= {f"npc:{i}" for i in range(987,997)}
assert "npc:827" in {r["key"] for r in luanda["entities"]}
assert not any(r["name"]=="Totem" for r in luanda["unresolved"])
moon=next(a for a in plan["standaloneAccesses"] if a["id"]=="ilusao-lua")
assert {r["key"] for r in moon["entities"]} >= {"npc:5653","npc:5448","npc:5438"}
assert not any(r["name"] in ("Sanyul","Jovem") for r in moon["unresolved"])
sea=next(a for a in plan["standaloneAccesses"] if a["id"]=="ilusao-mar")
assert {r["key"] for r in sea["entities"]} >= {"npc:3024","npc:2949","npc:2945"}

assert {r["key"] for r in plan["pending"]} >= {k for k,v in turtle_rows.items() if v=="pending" and not k.startswith("map:")}
assert {r["key"] for r in plan["mapPending"]} >= {k for k,v in turtle_rows.items() if v=="pending" and k.startswith("map:")}
assert len(plan["missionsByBoard"]["40–69"])==34
direct,_=m["inventory"](root,include_access=False)
first=[e for q in direct["missionsByBoard"]["1–39"] for e in q["entities"]]
assert not [e for e in first if e["kind"]=="npc" and e["status"]=="pending"]
assert all(e["status"]=="image" for e in first if e["kind"] in ("board","npc","mob","map","item"))
assert not any(e["kind"]=="access" for qs in direct["missionsByBoard"].values() for q in qs for e in q["entities"])
assert any(e["key"]=="npc:2117" and e["status"]=="image" for q in direct["missionsByBoard"]["100–110"] for e in q["entities"])

# SJM and daily quest NPCs: every identity is based on its exact quest coordinate.
sjm_npcs={e["key"]:e["status"] for q in plan["missionsByBoard"]["SJM"] for e in q["entities"] if e["kind"]=="npc" and (e["key"] or "").startswith("npc:")}
assert len(sjm_npcs)==22
assert sum(s=="image" for s in sjm_npcs.values())==22  # fechado em 1.30.1
daily_npcs={e["key"]:e["status"] for q in direct["missionsByBoard"]["Diárias"] for e in q["entities"] if e["kind"]=="npc" and (e["key"] or "").startswith("npc:")}
assert len(daily_npcs)==38
assert any(e["kind"]=="npc" and e["status"]=="identity" for q in plan["missionsByBoard"]["Diárias"] for e in q["entities"])
assert sum(s=="image" for s in daily_npcs.values())==20
assert all(daily_npcs["npc:"+str(i)]=="pending" for i in (5450,1824,1765,7579))
agency=next(q for q in plan["missionsByBoard"]["Diárias"] if q["id"]=="daily-agency-iz-d05-i")
assert {e["key"] for e in agency["entities"] if e["kind"]=="mob"}=={f"mob:{v['id']}" for v in json.loads((root/"web/quests.json").read_text())["illusionMapPopulations"]["iz_d05_i"]["entries"]}
assert any(e["name"].startswith("Joel") and e["status"]=="identity" for e in agency["entities"])
frozen=next(q for q in plan["missionsByBoard"]["Diárias"] if q["id"]=="daily-frozen-sort")
assert {e["key"] for e in frozen["entities"] if e["kind"]=="mob"}=={"mob:3792","mob:3793","mob:3794","mob:3795"}
assert daily_npcs["npc:573"]=="image"
for q in direct["missionsByBoard"]["Diárias"]:
    if q["id"] in ("daily-172-armazem","daily-172-subsolo","daily-172-transmissor","daily-172-tracas","daily-172-livros","daily-172-sucata","daily-172-pitayas","daily-172-sauna-peixes"):
        assert all(e["status"]=="image" for e in q["entities"])
for qid,keys in [("daily-172-faxina-usina",{"mob:20688"}),("daily-172-bioeletronica",{"mob:20692"}),("daily-172-sauna-agua",{"item:100148"})]:
    q=next(q for q in direct["missionsByBoard"]["Diárias"] if q["id"]==qid)
    assert {e["key"] for e in q["entities"] if e["status"]=="pending"}==keys
instance_ids={20622,20623,20624,20625,20626,20627,20631,20632,20660,20661,20662,20663,20664,20665,20666,20669,20670,20671,20672,20674,20675,20677,20678}
assert {f"mob:{i}" for i in instance_ids} <= {r["key"] for r in plan["pending"]}
assert "item:100161" in {r["key"] for r in plan["pending"]}
assert any(r["key"]=="mob:20699" and r["historicalLocal"] for r in plan["identified"])
assert daily_npcs["npc:2954"]=="image"  # Kenna #84, lote 1.30.1

entities=[e for q in plan["missionsByBoard"]["40–69"] for e in q["entities"]]
assert any(e["key"]=="npc:125" and e["status"]=="image" for e in entities)
assert any(e["key"]=="item:25074" and e["status"]=="image" for e in entities)
assert any(e["key"]=="npc:5478" and e["status"]=="image" for e in entities)
assert any(e["key"]=="item:950" and e["status"]=="image" for e in entities)
assert any(e["kind"]=="npc" and e["key"]=="npc:1081" for e in entities)

for mission in plan["missionsByBoard"]["1–39"]:
    if mission["id"] in {"1-39-30-churrasco-ruim","1-39-30-tratamento-de-pele","1-39-30-tempero-korasera"}:
        npcs={e["key"] for e in mission["entities"] if e["kind"]=="npc"}
        assert npcs=={"npc:1077","npc:1078","npc:1079"}, mission["id"]

for mission in plan["missionsByBoard"]["40–69"]:
    if mission["id"] in {"40-69-50-cuidando-do-grupo","40-69-50-ingredientes-culinarios","40-69-50-sereia-encantadora","40-69-50-deus-dos-oceanos"}:
        npcs={e["key"] for e in mission["entities"] if e["kind"]=="npc"}
        assert npcs=={"npc:2956","npc:2960","npc:2958"}, mission["id"]

for mission in plan["missionsByBoard"]["40–69"]:
    if mission["id"] in {"40-69-40-resgatar-amigos","40-69-40-barata-do-mar","40-69-40-tesouro-do-mar","40-69-40-limpando-o-navio","40-69-40-navio-assombrado"}:
        npcs={e["key"] for e in mission["entities"] if e["kind"]=="npc" and (e["key"] or "").startswith("npc:")}
        objects={e["name"] for e in mission["entities"] if (e["key"] or "").startswith("object:")}
        assert npcs=={"npc:125","npc:7568","npc:191","npc:66","npc:190","npc:79"}, mission["id"]
        assert objects=={"Caixas Antigas","Objeto Suspeito"}
    if mission["id"] in {"40-69-40-guerra-na-praia","40-69-40-catador-de-ostras"}:
        assert {e["key"] for e in mission["entities"] if e["kind"]=="npc"}=={"npc:2575"}

for mission in plan["missionsByBoard"]["40–69"]:
    if mission["id"]=="40-69-40-orcs-infernais":
        assert {e["key"] for e in mission["entities"] if e["kind"]=="npc"}=={"npc:5866","npc:5867","npc:1881","npc:1882","npc:5332"}
        assert any(e["key"]=="npc:5866" and e["status"]=="image" for e in mission["entities"])
    if mission["id"]=="40-69-40-goblins-ferozes":
        assert {e["key"] for e in mission["entities"] if e["kind"]=="npc"}=={"npc:5866","npc:5867","npc:1884","npc:1885"}
    if mission["id"]=="40-69-40-a-caixa-da-mumia":
        assert {e["key"] for e in mission["entities"] if e["kind"]=="npc"}=={"npc:5138","npc:4477","npc:4803","npc:4805","npc:4733"}
    if mission["id"]=="40-69-50-oferenda-aos-espiritos":
        npcs={e["key"] for e in mission["entities"] if e["kind"]=="npc" and (e["key"] or "").startswith("npc:")}
        assert npcs=={"npc:5643","npc:5431","npc:5458","npc:5472"}|{f"npc:{i}" for i in range(5478,5494)}
        assert any(e["key"]=="map:pay_dun03" for e in mission["entities"])
        assert not any(e["key"]=="map:pay_dun02" for e in mission["entities"])

assert {r["key"] for r in plan["objectTargets"]}=={"object:alberta-caixas-antigas","object:alberta-objeto-suspeito","object:payon-poco"}
assert {r["key"] for r in plan["objectPending"]} == {r["key"] for r in plan["objectTargets"] if not r["coveredByPack"]}
assert all(r["contexts"] for r in plan["objectTargets"])
assert m["source_matches"]("object:payon-poco","https://ragnaplace.com/en/ro/wiki/browiki/Miss%C3%A3o_Regional_de_Payon")
assert not m["source_matches"]("object:payon-poco","https://ragnaplace.com/pt/ro/wiki/browiki/Miss%C3%A3o_Regional_de_Alberta")
assert not m["source_matches"]("object:inventado","https://ragnaplace.com/en/ro/wiki/browiki/Miss%C3%A3o_Regional_de_Payon")
# Access references now enter each mission's visual queue by exact coordinate.
advanced=next(q for q in plan["missionsByBoard"]["130+"] if q["name"]=="Sauna Meditatio")
assert any(e["key"]=="npc:672" and e["status"]=="image" for e in advanced["entities"])
assert {"npc:672","npc:583","npc:591","npc:596","npc:597","npc:609"} <= {e["key"] for e in advanced["entities"] if e["status"]=="image"}
assert any(e["key"]=="mob:20646" and e["status"]=="image" for e in advanced["entities"])
assert any(e["key"]=="mob:20643" and e["status"]=="pending" for e in advanced["entities"])
assert any(r["key"]=="mob:20643" for r in plan["pending"])
warehouse=next(q for q in plan["missionsByBoard"]["130+"] if q["name"]=="Armazém Tártaro II")
assert {"npc:573","npc:575","npc:576","npc:577","npc:578"} <= {e["key"] for e in warehouse["entities"] if e["status"]=="image"}
assert any(e["key"]=="map:ba_2whs01" for e in warehouse["entities"])
border=next(q for q in plan["missionsByBoard"]["70–99"] if q["name"]=="Itens Valiosos")
assert all(e["status"]=="image" for e in border["entities"])
assert any(e["key"]=="npc:333" for e in border["entities"] if e["status"]=="image")
assert any(e["key"]=="npc:8364" for e in border["entities"] if e["status"]=="image")
assert all(any(e["key"]==k and e["status"]=="image" for e in border["entities"]) for k in ("npc:8365","npc:8366","npc:8653"))
assert any(e["key"]=="npc:8654" for e in border["entities"] if e["status"]=="image")

whale=next(q for q in plan["missionsByBoard"]["70–99"] if q["name"]=="Pesadelo Soviético")
assert {"npc:5243","mob:1068","mob:1264","mob:1069","mob:1044"} <= {e["key"] for e in whale["entities"] if e["status"]=="image"}
assert {"item:2707","item:7201","mob:1406"} <= {e["key"] for e in whale["entities"] if e["status"]=="image"}
assert any(e["key"]=="map:mosk_in" for e in whale["entities"])
assert not any(e["key"] in {"item:2707","item:7201","mob:1406"} for e in plan["pending"])
early=next(q for q in plan["missionsByBoard"]["70–99"] if q["name"]=="Arauto do Templo")
assert any(e["key"]=="npc:561" and e["status"]=="image" for e in early["entities"])
unconfirmed=next(q for q in plan["missionsByBoard"]["130+"] if q["name"]=="Cidade de Verus")
assert any(e["kind"]=="access" and e["key"] is None for e in unconfirmed["entities"])

if len(plan["pending"]) < 2:
    # The real queue closed at 1.30.1 (every numeric ID has a raster).
    # Exercise the build offline with two synthetic pending targets carrying
    # real catalog identities and ficha URLs, like the map fixture below.
    catalog_rows=[r for r in json.loads((root/"web/quests.json").read_text())["npcReferences"].values() if r.get("id") in (4559,5243)]
    assert len(catalog_rows)==2
    fixture_keys={"npc:4559","npc:5243"}
    plan["identified"]=[r for r in plan["identified"] if r["key"] not in fixture_keys]+[
        {"key":"npc:%d"%r["id"],"name":r["name"],"sources":[r["url"]],"historicalLocal":False,
         "coveredByPack":False,"contexts":[]} for r in catalog_rows]
    plan["pending"]=[r for r in plan["identified"] if r["key"] in fixture_keys]
    assert plan["coverage"]["missingUnique"]==0, "a fila real deve permanecer vazia"
target = plan["pending"][0]
img = io.BytesIO()
Image.new("RGBA",(8,8),(12,34,56,255)).save(img,format="PNG")
raw = img.getvalue()
# Exact map code uses the same validated, encrypted-capable raster format.
with tempfile.TemporaryDirectory() as temp:
    root_temp=Path(temp)
    map_target={"key":"map:iz_dun02","name":"Navio Fantasma","sources":["https://latamro.com/mapa/iz_dun02/"],"historicalLocal":False}
    plan["mapTargets"]=[t for t in plan["mapTargets"] if t["key"]!="map:iz_dun02"]+[map_target]
    local_map=root_temp/"map.png";local_map.write_bytes(raw)
    entry_map={"key":map_target["key"],"file":"map.png","sha256":m["digest"](raw),"approved":True,"permission":"Original synthetic fixture","rightsHolder":"Test fixture","evidence":"https://example.org/test"}
    packed,_=m["build"]({"schema":1,"images":[entry_map]},plan,{"schema":1,"images":[]},root_temp/"cache",root_temp)
    assert packed["images"][0]["key"]=="map:iz_dun02" and packed["images"][0]["source"]==map_target["sources"][0]
    object_entry=entry_map|{"key":"object:payon-poco"}
    packed_object,_=m["build"]({"schema":1,"images":[object_entry]},plan,{"schema":1,"images":[]},root_temp/"cache",root_temp)
    assert packed_object["images"][0]["key"]=="object:payon-poco"
    subprocess.run(["node","-e","const fs=require('fs'),vm=require('vm');const c=vm.createContext({window:{},atob});vm.runInContext(fs.readFileSync('web/private-visuals.js','utf8'),c);const r=c.window.EdenVisuals.parseBundle(fs.readFileSync(0,'utf8'));if(r.length!==1||r[0].key!=='object:payon-poco')process.exit(1);"],input=m["wire"](packed_object),cwd=root,check=True)


entry = {"key":target["key"],"url":"https://example.org/fixture.png","sha256":m["digest"](raw),
         "approved":True,"permission":"Original test fixture for this regression only",
         "rightsHolder":"Test fixture","evidence":"https://example.org/fixture-license"}
registry = {"schema":1,"images":[entry]}
calls = []
def fake_download(url):
    calls.append(url)
    return raw

with tempfile.TemporaryDirectory() as d:
    local = Path(d)
    cache = local/"cache"
    empty = {"schema":1,"images":[]}
    pack, stats = m["build"](registry,plan,empty,cache,local,fake_download)
    assert stats["new"] == 1 and stats["total"] == 1 and stats["cacheHits"] == 0
    assert pack["images"][0]["key"] == target["key"] and len(calls) == 1
    assert pack["images"][0]["mime"] == "image/png"
    # Real app parser accepts the exact generated wire format.
    subprocess.run(["node","-e","const fs=require('fs'),vm=require('vm');const c=vm.createContext({window:{},atob});vm.runInContext(fs.readFileSync('web/private-visuals.js','utf8'),c);if(c.window.EdenVisuals.parseBundle(fs.readFileSync(0,'utf8')).length!==1)process.exit(1);"],input=m["wire"](pack),cwd=root,check=True)
    again,stats=m["build"](registry,plan,empty,cache,local,fake_download)
    assert again == pack and stats["cacheHits"] == 1 and len(calls) == 1
    again,stats=m["build"](registry,plan,pack,cache,local,fake_download)
    assert again == pack and stats["new"] == 0 and len(calls) == 1
    # Local source and remote source are accepted through the same exact-ID path.
    (local/"fixture.png").write_bytes(raw)
    local_entry={k:v for k,v in entry.items() if k!="url"}|{"file":"fixture.png"}
    local_pack,_=m["build"]({"schema":1,"images":[local_entry]},plan,empty,local/"local-cache",local,fake_download)
    assert local_pack["images"][0]["key"] == target["key"] and len(calls) == 1
    # Rejected before any download: no permission, duplicate, unconfirmed IDs, unsafe URL.
    cases=[
      [entry|{"approved":False}],
      [entry|{"permission":""}],
      [entry,entry],
      [entry|{"key":"npc:999999999"}],
      [entry|{"url":"http://example.org/fixture.png"}],
      [entry|{"url":"https://user:password@example.org/fixture.png"}],
      [entry|{"file":"fixture.png"}],
    ]
    for rows in cases:
        old=len(calls)
        try:m["build"]({"schema":1,"images":rows},plan,empty,cache,local,fake_download)
        except ValueError:pass
        else:raise AssertionError(rows)
        assert len(calls)==old
    # Corruption and hash mismatch are rejected and do not create a cache entry.
    bad=entry|{"sha256":"0"*64}
    try:m["build"]({"schema":1,"images":[bad]},plan,empty,cache,local,fake_download)
    except ValueError:pass
    else:raise AssertionError("wrong checksum accepted")
    assert not (cache/("0"*64+".raster")).exists()
    try:m["inspect"](b"<html>not an image</html>")
    except Exception:pass
    else:raise AssertionError("non-raster accepted")
    (cache/(entry["sha256"]+".raster")).write_bytes(b"corrupt")
    try:m["build"](registry,plan,empty,cache,local,fake_download)
    except ValueError:pass
    else:raise AssertionError("corrupted cache accepted")
print("OK: inventário real deduplicado; pacote sintético, origem aprovada, cache, repetição, ID, SHA-256, raster e parser do aplicativo.")

#!/usr/bin/env python3
"""Validate catalogue, references and Android-compatible web package."""
from collections import Counter
import hashlib
import base64
import binascii
import json
import re
import runpy
from pathlib import Path
from urllib.parse import urlparse

root = Path(__file__).resolve().parents[1] / "web"

def require(condition, message):
    if not condition:
        raise ValueError(message)

def nonempty(value):
    return isinstance(value, str) and bool(value.strip())

def integer(value, minimum=0):
    return type(value) is int and value >= minimum

def coordinate(value):
    return isinstance(value, str) and bool(re.fullmatch(r"[A-Za-z0-9_]+(?:\s+\d{1,3}(?:\s+|/)\d{1,3})?", value))

def map_code(value):
    return isinstance(value, str) and bool(re.fullmatch(r"[a-zA-Z0-9_]+", value))

def valid_path(path):
    return (isinstance(path, str) and 1 <= len(path) <= 180 and ".." not in path
            and not path.startswith("/") and bool(re.fullmatch(r"[a-zA-Z0-9_./-]+",path))
            and bool(re.search(r"\.(html|js|css|json|png|webp|jpg|jpeg|gif|svg|ico|woff|woff2|txt)$",path)))

def read_json(path):
    def unique_keys(pairs):
        obj = {}
        for key, val in pairs:
            require(key not in obj, f"Chave JSON duplicada: {key} ({path.name})")
            obj[key] = val
        return obj
    return json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=unique_keys)

data = read_json(root / "quests.json")
require(data.get("schema") == 1, "Schema incompatível")
require(isinstance(data.get("version"), str) and re.fullmatch(r"\d+\.\d+\.\d+",data["version"]), "Versão inválida")
require(nonempty(data.get("server")) and nonempty(data.get("note")), "Metadados ausentes")
sources = data["sources"]
require(isinstance(sources,dict) and sources, "Fontes ausentes")
for key, url in sources.items():
    p = urlparse(url)
    require(nonempty(key) and p.scheme == "https" and p.hostname and not p.username and not p.password, f"Fonte inválida: {key}")
for code, label in data.get("mapLabels",{}).items():
    require(map_code(code) and nonempty(label), f"Rótulo de mapa inválido: {code}")
for key, label in data.get("sourceLabels",{}).items():
    require(key in sources and nonempty(label), f"Rótulo de fonte inválido: {key}")
# Explicit map associations for mission targets outside the advanced plate roster.
quest_map_targets=data.get("questMapTargets",{})
require(isinstance(quest_map_targets,dict),"Mapas de alvos complementares inválidos")
for code,entries in quest_map_targets.items():
    require(map_code(code) and code in data["mapLabels"] and isinstance(entries,list) and entries and len({r["id"] for r in entries})==len(entries),"Mapa complementar inválido")
    for row in entries:
        i=row["id"]
        require(integer(i,1) and str(i) in data["campaignMonsterProfiles"] and bool(re.fullmatch(rf"https://(?:latamro\.com/monstro/{i}/|ragnaplace\.com/[a-z-]+/ro/latam/mob/{i}(?:/[a-z0-9-]+)?)",row["source"])),f"Fonte de alvo complementar inválida: {i}")
def supported_mob_ids(code):
    return {v["id"] for v in [*data["illusionMapPopulations"].get(code,{}).get("entries",[]),*data["boardMapMonsters"].get(code,{}).get("entries",[]),*data["illusionSpecialBosses"].get(code,[]),*quest_map_targets.get(code,[])]}
access_routes=runpy.run_path(str(root.parent/"scripts/access-routes.py"))["routes"](read_json(root/"episodes.json"))
require(data.get("accessRoutes")==access_routes, "Roteiros de acesso desatualizados")
standalone_accesses = data.get("standaloneAccesses", [])
require(isinstance(standalone_accesses, list), "Acessos independentes inválidos")
level_exp=data["levelExperience"]
require(level_exp.get("delta")=="monsterMinusPlayer" and level_exp.get("bossPolicy")=="unknown","Regra de EXP por nível inválida")
require(level_exp.get("source")=="https://ro.gnjoyamericas.com/pt/intro/guide?cate=1-33" and level_exp.get("wikiSource")=="https://wiki.latamro.com/wiki/EXP" and level_exp.get("sampleSource")=="https://latamro.com/monstro/20526/" and level_exp.get("bossConflictSource")=="https://latamro.com/monstro/20273/","Fontes da regra de EXP inválidas")
require(level_exp.get("bands")==[{"minDelta":a,"percent":b} for a,b in [(None,10),(-30,35),(-25,60),(-20,85),(-15,90),(-10,95),(-5,100),(3,105),(4,110),(5,115),(6,120),(7,125),(8,130),(9,135),(10,140),(11,135),(12,130),(13,125),(14,120),(15,115),(16,40)]],"Faixas de EXP não correspondem à tabela LATAM")
populations=data.get("illusionMapPopulations",{})
require(isinstance(populations,dict),"Populações de mapas inválidas")
access_maps={m for a in standalone_accesses for m in a["maps"]}
for code,pop in populations.items():
    require(code in access_maps and isinstance(pop,dict),"Código da população inválido")
    owner=next(a for a in standalone_accesses if code in a["maps"])
    expected_level=owner["agency"]["level"] if code=="iz_d05_i" else owner["level"]
    require(pop.get("accessLevel")==expected_level,f"Nível de acesso da população inválido: {code}")
    notices={"pay_d03_i":131,"gef_d01_i":138,"ice_d03_i":138,"iz_d04_i":259,"iz_d05_i":259,"tur_d03_i":148,"tur_d04_i":148,"ein_d02_i":161,"com_d02_i":188,"ant_d02_i":232,"prt_mz03_i":228}
    require(pop.get("levelExpPolicy")=={"penalty":"unknown" if code=="pay_d03_i" else "exempt","bonus":"unknown","source":f"https://ro.gnjoyamericas.com/pt/news/notice/{notices[code]}"},"Política de EXP da Ilusão inválida")

    individual=pop.get("mode")=="individual"
    map_source=pop.get("source","")
    ragnaplace=rf"https://ragnaplace\.com/pt/ro/latam/map/{re.escape(code)}(?:/[a-z0-9-]+)?/?"
    require((individual and not map_source) or (not individual and (map_source==f"https://latamro.com/mapa/{code}/" or re.fullmatch(ragnaplace,map_source))),"Fonte da população inválida")
    require("comparisonSource" not in pop or re.fullmatch(ragnaplace,pop["comparisonSource"]),"Comparação de população inválida")
    require("note" not in pop or nonempty(pop["note"]),"Nota de população inválida")
    rows=pop.get("entries")
    require(isinstance(rows,list) and rows and all(isinstance(v,dict) and integer(v.get("id"),1) and nonempty(v.get("name")) and integer(v.get("count"),1) and integer(v.get("level"),1) and v["level"]<=300 and v.get("element") in data["elementalDamage"]["rows"] and integer(v.get("elementLevel"),1) and v["elementLevel"]<=4 for v in rows),f"Entradas inválidas: {code}")
    require(len({v["id"] for v in rows})==len(rows),f"ID de população duplicado: {code}")
    if "phases" in pop:
        ph=pop["phases"]; phases=ph["entries"]
        require(code=="com_d02_i" and ph["source"]==pop["levelExpPolicy"]["source"] and nonempty(ph["note"]), "Fonte de fases inválida")
        require(len(phases)==2 and {v["id"] for v in phases}=={"wootan","megalito"} and all(nonempty(v["label"]) and v["monsterIds"] for v in phases),"Fases inválidas")
        phase_ids=[i for v in phases for i in v["monsterIds"]]
        require(len(phase_ids)==len(set(phase_ids))==len(rows) and set(phase_ids)=={v["id"] for v in rows},"Fases não particionam população")
    for v in rows:
        if "condition" in v:
            c=v["condition"]
            require(v["id"] in (20273,20277,21395) and c["status"]=="unconfirmed" and c["scope"]=="server" and nonempty(c["note"]) and c["source"].startswith("https://") and c.get("classificationSource")=="https://wiki.latamro.com/wiki/MVP","Condição de MVP regular inválida")
            req=c["requirements"]
            require(isinstance(req,list) and len({r["id"] for r in req})==len(req) and all(r["id"] in {x["id"] for x in rows if x["id"]!=v["id"]} and integer(r["count"],1) for r in req),"Requisitos de MVP regular inválidos")
            require((bool(req) and "totalKills" not in c) or (not req and integer(c.get("totalKills"),1) and integer(c.get("cooldownSeconds"),1)),"Condição sem metas válidas")
        exact=f"https://latamro.com/monstro/{v['id']}/"
        require(not individual or v.get("source")==exact,f"Fonte individual inválida: {v['id']}")
        require("groups" in v, f"Grupo de respawn não pesquisado: {code} #{v['id']}")
        require("spawnSource" not in v or v["spawnSource"]==exact,f"Fonte de respawn inválida: {v['id']}")
        require(individual or map_source!=f"https://latamro.com/mapa/{code}/" or v.get("spawnSource")==exact, f"Fonte dos grupos não individualizada: {code} #{v['id']}")
        if "groups" in v:
            groups=v["groups"]
            require(isinstance(groups,list) and groups and all(integer(g.get("count"),1) and integer(g.get("seconds"),0) for g in groups) and sum(g["count"] for g in groups)==v["count"],f"Grupos divergentes: {v['id']}")
        if "alternateCount" in v:
            alt=v["alternateCount"]
            require(integer(alt.get("count"),1) and alt["count"]!=v["count"] and alt.get("source")==exact,f"Alternativa de população inválida: {v['id']}")
            g=alt.get("groups")
            require(isinstance(g,list) and g and all(integer(x.get("count"),1) and integer(x.get("seconds"),0) for x in g) and sum(x["count"] for x in g)==alt["count"],f"Grupos alternativos inválidos: {v['id']}")
standalone_ids = set()
access_images = set()
for a in standalone_accesses:
    aid = a.get("id")
    require(nonempty(aid) and aid not in standalone_ids and a.get("type") == "quest" and nonempty(a.get("title")) and nonempty(a.get("note")), f"Acesso independente inválido: {aid}")
    standalone_ids.add(aid)
    require(integer(a.get("level"), 1) and a["level"] <= 300 and coordinate(a.get("navi")), f"Requisito de acesso inválido: {aid}")
    require(isinstance(a.get("maps"), list) and bool(a["maps"]) and all(map_code(m) and m in data["mapLabels"] for m in a["maps"]), f"Mapas de acesso inválidos: {aid}")
    require(isinstance(a.get("sources"), list) and bool(a["sources"]) and all(k in sources for k in a["sources"]), f"Fontes de acesso inválidas: {aid}")
    require(isinstance(a.get("steps"), list) and bool(a["steps"]) and all(nonempty(step.get("label")) and isinstance(step.get("navi"), list) and all(coordinate(c) for c in step["navi"]) for step in a["steps"]), f"Etapas independentes inválidas: {aid}")
    require(all(v.get("kind") in ("mob", "item", "npc") and integer(v.get("id"), 1) and nonempty(v.get("name")) and nonempty(v.get("role")) and (coordinate(v.get("coord")) and nonempty(v.get("identitySource")) and "count" not in v if v["kind"]=="npc" else integer(v.get("count"), 1)) and v.get("url") == f"https://ragnaplace.com/pt/ro/latam/{v['kind']}/{v['id']}" for v in a.get("visuals", [])), f"Entidades de acesso inválidas: {aid}")
    if "weekly" in a:
        w=a["weekly"]
        require(aid=="ilusao-labirinto" and w["source"] in a["sources"] and w["count"]==1 and w["xpBase"]==2500000 and w["xpJob"]==1625000,"Purificações semanais inválidas")
        require(all(coordinate(w[f]) and data["npcReferences"].get(w[f],{}).get("name")==w[n] for f,n in (("coord","npc"),("deliveryCoord","deliveryNpc"))),"NPC semanal inválido")
        variants=w["variants"]
        require(len(variants)==4 and [v["mobId"] for v in variants]==list(range(20521,20525)) and [v["reward"]["id"] for v in variants]==list(range(25781,25785)) and all(v["reward"]["count"]==3 and nonempty(v["reward"]["name"]) and v["name"]=="Purificar "+next(b["name"] for b in data["illusionSpecialBosses"]["prt_mz03_i"] if b["id"]==v["mobId"]) for v in variants),"Alternativas semanais inválidas")
    if "agency" in a:
        r=a["agency"]
        require(integer(r.get("level"),a["level"]) and r["level"]<=300 and coordinate(r.get("coord")) and r.get("map") in a["maps"] and nonempty(r.get("npc")) and r.get("count")==100 and r.get("resetHour")==4 and integer(r.get("xpBase"),1) and integer(r.get("xpJob"),1), f"Agência inválida: {aid}")
        require("note" not in r or nonempty(r["note"]), f"Nota de Agência inválida: {aid}")
        require("alternateCoord" not in r or coordinate(r["alternateCoord"]), f"Alternativa de Agência inválida: {aid}")
    require(all(nonempty(n) for step in a["steps"] for n in step.get("pendingNpcs",[])), f"NPC pendente inválido: {aid}")
    keys=[f"{v['kind']}:{v['id']}" for v in a.get("visuals",[])]
    require(len(keys)==len(set(keys)), f"Entidades independentes duplicadas: {aid}")
    assigned=[]
    for step in a["steps"]:
        require(isinstance(step.get("visualKeys",[]),list) and all(k in keys for k in step.get("visualKeys",[])), f"Entidade de etapa não registrada: {aid}")
        assigned.extend(step.get("visualKeys",[]))
        require(all(v["coord"] in step["navi"] for v in a.get("visuals",[]) if v["kind"]=="npc" and f"npc:{v['id']}" in step.get("visualKeys",[])), f"Variante NPC fora do ponto da etapa: {aid}")
    require(len(assigned)==len(set(assigned)),f"Entidade independente duplicada entre etapas: {aid}")
    require(all(f"npc:{v['id']}" in assigned for v in a.get("visuals",[]) if v["kind"]=="npc"),f"Variante NPC sem etapa: {aid}")
    for v in a.get("visuals",[]):
        if "image" in v:
            img=v["image"]
            require(isinstance(img,dict) and img.get("path")==f"assets/episode-visuals/{v['kind']}-{v['id']}.png" and nonempty(img.get("source")) and nonempty(img.get("permission")),f"Imagem de acesso independente sem procedência: {aid}/{v['name']}")
            access_images.add(img["path"])
quests = data["quests"]
require(isinstance(quests,list) and quests, "Catálogo vazio")
seen = set()
boards = {"1–39": (1,39), "40–69":(40,69), "70–99":(70,99), "100–110":(100,110), "120–140":(120,140), "130+":(130,190)}
for q in quests:
    qid = q.get("id")
    require(nonempty(qid) and re.fullmatch(r"[a-z0-9-]+",qid) and qid not in seen, f"ID inválido ou duplicado: {qid}")
    seen.add(qid)
    require(nonempty(q.get("name")) and nonempty(q.get("group")), f"Nome/grupo inválido: {qid}")
    level = q.get("level")
    require(integer(level, 1) and level <= 300, f"Nível inválido: {qid}")
    board, kind = q.get("board"), q.get("kind")
    require(kind in {"plate","special","delivery","sjm","daily","weekly"}, f"Tipo inválido: {qid}")
    if kind == "plate":
        require(board in boards and boards[board][0] <= level <= boards[board][1], f"Placa e nível inconsistentes: {qid}")
    else:
        require(board == {"special":"Especiais","delivery":"Entrega","sjm":"SJM","daily":"Diárias","weekly":"Semanais"}[kind], f"Placa especial inconsistente: {qid}")
    if kind in {"sjm","daily","weekly"}:
        repeat=q.get("repeat",{})
        require(repeat.get("frequency")==("weekly" if kind=="weekly" else "daily") and nonempty(q.get("npc")) and coordinate(q.get("npcCoord")), f"Caçada repetível inválida: {qid}")
        if kind=="sjm":
            require(repeat.get("resetHour")==4 and repeat.get("resetItem")=="Água Mineral" and repeat.get("resetCount")==3, f"Reinício SJM inválido: {qid}")
            require(len(q.get("objectives",[]))==1 and q["objectives"][0].get("anyMonster") is True and q["objectives"][0].get("count")==80, f"Objetivo SJM inválido: {qid}")
    else:
        require("repeat" not in q, f"Recorrência fora da categoria: {qid}")
    if kind=="weekly":
        a=next((a for a in standalone_accesses if a["id"]==q.get("weeklyGuide")),None)
        require(a is not None and "weekly" in a and qid=="weekly-maze-purificacao","Guia semanal inválido")
        w=a["weekly"]
        require(q["level"]==a["level"] and q["maps"]==a["maps"] and q["npcCoord"]==w["coord"] and q.get("deliveryCoord")==w["deliveryCoord"] and q["access"]["title"]==a["title"] and all(q[k]==w[k] for k in ("npc","deliveryNpc","xpBase","xpJob")),"Dados semanais divergentes")
        require(q["repeat"]=={"frequency":"weekly"} and q["objectives"]==[{"action":"caçar","target":"Purificação sorteada","count":w["count"],"variantRequired":True}] and "rewardItems" not in q and w["source"] in q["sources"],"Objetivo semanal inválido")
    else:
        require("weeklyGuide" not in q and not any(o.get("variantRequired") for o in q["objectives"]),"Variante semanal fora da categoria")
    if "agencyGuide" in q:
        a=next((a for a in standalone_accesses if a["id"]==q["agencyGuide"]),None)
        require(a is not None and "agency" in a,f"Guia da Agência inválido: {qid}")
        r=a["agency"]
        require(kind=="daily" and q["group"]=="Agência Ilusional" and qid=="daily-agency-"+r["map"].replace("_","-") and q["maps"]==[r["map"]] and q["access"]["title"]==a["title"] and q["npcCoord"]==r["coord"] and all(q[k]==r[k] for k in ("npc","level","xpBase","xpJob")),f"Dados da Agência divergentes: {qid}")
        require(q["repeat"]=={"frequency":"daily","resetHour":r["resetHour"]} and len(q["objectives"])==1 and q["objectives"][0]["action"]=="caçar" and q["objectives"][0]["count"]==r["count"] and q["objectives"][0]["anyMonster"] is True and "illus-agency" in q["sources"],f"Objetivo da Agência inválido: {qid}")
    if q.get("deliveryCoord"):
        require(coordinate(q["deliveryCoord"]), f"Coordenada de entrega inválida: {qid}")
    objs = q.get("objectives")
    require(isinstance(objs,list) and objs, f"Sem objetivos: {qid}")
    for o in objs:
        require(nonempty(o.get("action")) and nonempty(o.get("target")), f"Objetivo inválido: {qid}")
        require("count" in o and (o["count"] is None or integer(o["count"],1)), f"Quantidade inválida: {qid}")
        if "mobIds" in o:
            ids=o["mobIds"]
            require(kind=="daily" and o["action"]=="caçar" and isinstance(ids,list) and ids and len(set(ids))==len(ids) and all(integer(i,1) and str(i) in data["campaignMonsterProfiles"] for i in ids),f"IDs de caçada ilusional inválidos: {qid}")
            known=[data["campaignMonsterProfiles"][str(i)] for i in ids]
            if len(ids)==1:
                p=known[0]
                require((o["target"],o.get("element"),o.get("elementLevel"))==(p["name"],p["element"],p["elementLevel"]),f"Caçada divergente da ficha: {qid}")
            else:
                require(((qid=="daily-frozen-sort" and set(ids)=={3792,3793,3794,3795} and o.get("count")==10) or (qid=="daily-172-pitayas" and set(ids)==set(range(20649,20654)) and o.get("count")==20)) and "element" not in o,f"Sorteio inválido: {qid}")
            allowed={i for m in q["maps"] for i in supported_mob_ids(m)}
            require(set(ids)<=allowed,f"Alvo identificado fora dos mapas: {qid}")
        if o["action"]=="falar":
            require(kind=="daily" and o.get("npcCoord") in data["npcReferences"] and data["npcReferences"][o["npcCoord"]]["name"]==o["target"],f"Interlocutor inválido: {qid}")
        if "element" in o:
            require(o["element"] in {"Neutro","Água","Terra","Fogo","Vento","Veneno","Sagrado","Sombrio","Fantasma","Maldito"}, f"Elemento inválido: {qid}")
            require(o["action"] == "caçar" and integer(o.get("elementLevel"),1) and o["elementLevel"] <= 4, f"Nível de elemento inválido: {qid}")
            url = urlparse(o.get("elementSource",""))
            require(url.scheme == "https" and url.hostname in {"latamro.com","ragnaplace.com"}, f"Fonte do elemento inválida: {qid}")
        else:
            require("elementLevel" not in o and "elementSource" not in o, f"Metadados isolados de elemento: {qid}")
    for k in ("xpBase","xpJob","coins"):
        require(integer(q.get(k)), f"{k} inválido: {qid}")
    if "collectionSources" in q:
        require(kind=="daily" and isinstance(q["collectionSources"],list) and q["collectionSources"],f"Fontes de coleta inválidas: {qid}")
        for c in q["collectionSources"]:
            require(c["itemId"] in [data["itemReferences"][o["target"]]["id"] for o in objs if o["action"]=="coletar"] and c["map"] in q["maps"] and c["mobId"] in supported_mob_ids(c["map"]) and str(c["mobId"]) in data["campaignMonsterProfiles"] and 0<c["percent"]<=100,f"Drop de coleta inválido: {qid}")
            if c.get("method")=="quest":
                item_source=re.fullmatch(rf"https://ragnaplace\.com/[a-z-]+/ro/latam/item/{c['itemId']}(?:/[a-z0-9-]+)?",c["source"])
                guide_source=c["source"] in sources.values() and re.fullmatch(rf"https://ragnaplace\.com/[a-z-]+/laro-pt/quest/{c.get('questId')}(?:/[a-z0-9-]+)?",c.get("questEvidence",""))
                require(integer(c.get("questId"),1) and (item_source or guide_source),f"Drop de missão inválido: {qid}")
                if item_source or "alternatePercent" in c or "alternateSource" in c:
                    require(0<c.get("alternatePercent",0)<=100 and c["alternatePercent"]!=c["percent"] and c.get("alternateSource") in sources.values(),f"Taxa alternativa inválida: {qid}")
            else:
                require(c.get("method","normal")=="normal" and c["source"]==f"https://latamro.com/monstro/{c['mobId']}/" and not any(k in c for k in ("questId","alternatePercent","alternateSource")),f"Drop comum inválido: {qid}")
    if "rewardItems" in q:
        rewards=q["rewardItems"]
        require(kind=="daily" and isinstance(rewards,list) and rewards and all(isinstance(r,dict) and integer(r.get("id"),1) and nonempty(r.get("name")) and integer(r.get("count"),1) for r in rewards) and len({r["id"] for r in rewards})==len(rewards),f"Itens de recompensa inválidos: {qid}")
    maps = q.get("maps")
    require(isinstance(maps,list) and all(map_code(x) for x in maps) and len(maps)==len(set(maps)), f"Mapas inválidos/repetidos: {qid}")
    evidence = q.get("mapEvidence")
    require(evidence in {"source","suggested"}, f"Evidência inválida: {qid}")
    require(bool(maps) or (evidence == "suggested" and (nonempty(q.get("note")) or nonempty(q.get("reviewNote")))), f"Mapa ausente sem explicação: {qid}")
    access = q.get("access",{})
    require(access.get("type") in {"normal","quest","npc","item","unknown"} and nonempty(access.get("note")), f"Acesso inválido: {qid}")
    if access.get("navi"):
        require(coordinate(access["navi"]), f"Coordenada de acesso inválida: {qid}")
    if "routeIds" in access:
        ids=access["routeIds"]
        require(access["type"]=="quest" and isinstance(ids,list) and bool(ids) and len(set(ids))==len(ids) and all(x in access_routes and x!="outra-dimensao" for x in ids),f"Roteiros de acesso inválidos: {qid}")
        require(access.get("alternativeRoute")=="outra-dimensao" and ids[0]=="novo-mundo",f"Alternativa de acesso inválida: {qid}")
    else:
        require("alternativeRoute" not in access,f"Alternativa sem roteiro: {qid}")
    if "steps" in access:
        steps=access["steps"]
        require(access["type"]=="quest" and isinstance(steps,list) and bool(steps) and all(isinstance(step,dict) and nonempty(step.get("label")) and isinstance(step.get("navi"),list) and all(coordinate(x) for x in step["navi"]) for step in steps),f"Etapas de acesso inválidas: {qid}")
    if "visuals" in access:
        visuals=access["visuals"]
        require(isinstance(visuals,list) and all(isinstance(v,dict) and v.get("kind") in ("mob","item") and integer(v.get("id"),1) and nonempty(v.get("name")) and nonempty(v.get("role")) and v.get("url")==f"https://ragnaplace.com/pt/ro/latam/{v['kind']}/{v['id']}" and ("count" not in v or integer(v["count"],1)) for v in visuals),f"Entidades de acesso inválidas: {qid}")
        require(len({(v["kind"],v["id"]) for v in visuals})==len(visuals),f"Entidades de acesso duplicadas: {qid}")
        for v in visuals:
            if "image" in v:
                img = v["image"]
                require(isinstance(img,dict) and img.get("path")==f"assets/episode-visuals/{v['kind']}-{v['id']}.png" and nonempty(img.get("source")) and nonempty(img.get("permission")), f"Imagem de acesso sem procedência: {qid}/{v['name']}")
                access_images.add(img["path"])
    if "stepsSource" in access:
        require(isinstance(access["stepsSource"],str) and urlparse(access["stepsSource"]).scheme=="https" and urlparse(access["stepsSource"]).hostname in {"ragnaplace.com","ro.gnjoyamericas.com"},f"Fonte de etapas inválida: {qid}")
    if q.get("npcCoord"):
        require(coordinate(q["npcCoord"]), f"Coordenada NPC inválida: {qid}")
    refs = q.get("sources")
    require(isinstance(refs,list) and refs and len(set(refs))==len(refs) and all(s in sources for s in refs), f"Fontes inválidas: {qid}")

agency_guides=[q["agencyGuide"] for q in quests if "agencyGuide" in q]
require(len(agency_guides)==len(set(agency_guides)) and set(agency_guides)=={a["id"] for a in standalone_accesses if "agency" in a},"Cobertura das caçadas da Agência incompleta ou duplicada")

require(sum(q["kind"]=="weekly" for q in quests)==1,"Slot semanal ausente ou duplicado")

# External visual references are data page links, not embedded third-party images.
monster_refs = data.get("monsterReferences", {})
require(isinstance(monster_refs, dict), "Referências de monstros inválidas")
named_targets = {o["target"] for q in quests for o in q["objectives"] if o["action"] == "caçar" and not o.get("anyMonster") and not o.get("variantRequired") and not o.get("mobIds") and o["target"] != "Monstros do mapa"}
for target, ref in monster_refs.items():
    require(target in named_targets and isinstance(ref, dict), f"Referência de monstro fora do catálogo: {target}")
    require(integer(ref.get("id"), 1) and nonempty(ref.get("url")), f"Referência de monstro incompleta: {target}")
    ident = ref["id"]
    pattern = rf"https://(?:ragnaplace\.com/(?:pt|en|es)/ro/latam/mob/{ident}(?:/[a-z0-9-]+)?/?|latamro\.com/monstro/{ident}/?)"
    require(bool(re.fullmatch(pattern, ref["url"])), f"Referência de monstro inválida: {target}")


# LATAM Renewal combat table: one defensive row per property/level; attack columns fixed.
chart = data["elementalDamage"]
attack_order = ["Neutro","Água","Terra","Fogo","Vento","Veneno","Sagrado","Sombrio","Fantasma","Maldito"]
require(chart["attackOrder"] == attack_order and set(chart["rows"]) == set(attack_order), "Tabela elemental incompleta")
for element, levels in chart["rows"].items():
    require(set(levels) == {"1","2","3","4"}, f"Níveis de elemento incompletos: {element}")
    for level, row in levels.items():
        require(len(row["values"]) == 10 and all(type(v) is int and 0 <= v <= 200 for v in row["values"]), f"Multiplicadores inválidos: {element} {level}")
        require(bool(re.fullmatch(r"https://ragnaplace\.com/pt/ro/latam/(?:element-table|mob/\d+(?:/[a-z0-9-]+)?)", row["source"])), "Fonte da tabela inválida")
for q in quests:
    for o in q["objectives"]:
        if o["action"] == "caçar" and not o.get("anyMonster") and not o.get("variantRequired") and not o.get("mobIds") and o["target"] != "Monstros do mapa":
            require(o.get("element") in chart["rows"] and str(o.get("elementLevel")) in chart["rows"][o["element"]], f"Alvo nomeado sem afinidade: {o['target']}")
profiles = data["monsterProfiles"]
require(isinstance(profiles,dict) and set(profiles) == named_targets, "Fichas de monstros não cobrem exatamente o catálogo")
require(len({p["id"] for p in profiles.values()}) == len(profiles), "IDs duplicados entre as fichas de combate")
def validate_profile_details(profile, name, required=False):
    ident = profile["id"]
    ragna_source = rf"https://ragnaplace\.com/[a-z-]+/(?:ro/latam|laro-pt|laro-es)/mob/{ident}(?:/[a-z0-9-]+)?"
    detail_source = rf"(?:https://latamro\.com/monstro/{ident}/|{ragna_source})"
    for field in ("classificationSource", "expSource"):
        if field in profile:
            require(bool(re.fullmatch(detail_source,profile[field])), f"Fonte de EXP/classe não corresponde ao ID: {name}")
    if "classificationSource" in profile:
        require(profile.get("classification") in ("Normal","Chefe","MVP"), f"Fonte sem classe válida: {name}")
    if "expSource" in profile:
        require(all(integer(profile.get(f)) for f in ("expBase","expJob")), f"Fonte sem EXP válida: {name}")
    if required or "detailSource" in profile or "behavior" in profile:
        require(bool(re.fullmatch(detail_source, profile.get("detailSource",""))), f"Fonte detalhada não corresponde ao ID: {name}")
    if required:
        require(all(integer(profile.get(f)) for f in ("str","agi","vit","int","dex","luk","range")), f"Atributos detalhados inválidos: {name}")
    if required or "behavior" in profile:
        behavior = profile.get("behavior")
        require(isinstance(behavior,list) and bool(behavior) and all(nonempty(v) for v in behavior) and len(behavior)==len(set(behavior)), f"Comportamento inválido: {name}")
    if "skills" in profile:
        skills = profile["skills"]
        require(bool(re.fullmatch(ragna_source,profile.get("skillsSource",""))), f"Fonte de habilidade não corresponde ao ID: {name}")
        require(isinstance(skills,list) and bool(skills) and all(isinstance(v,dict) and integer(v.get("id"),1) and nonempty(v.get("name")) and bool(re.fullmatch(r"[A-Z0-9_]+",v.get("code",""))) for v in skills), f"Habilidades inválidas: {name}")
        require(len({v["id"] for v in skills})==len(skills), f"Habilidade duplicada: {name}")
        require("skillsStatus" not in profile and "skillsEvidence" not in profile, f"Registro de habilidades contraditório: {name}")
    else:
        require("skillsSource" not in profile, f"Fonte de habilidades sem registros: {name}")
        if "skillsStatus" in profile or "skillsEvidence" in profile:
            require(profile.get("skillsStatus")=="unpublished" and bool(re.fullmatch(ragna_source,profile.get("skillsEvidence",""))), f"Evidência de habilidades não publicadas inválida: {name}")

for name, profile in profiles.items():
    ident = profile.get("id")
    require(integer(ident,1) and (name not in monster_refs or ident == monster_refs[name]["id"]), f"Identidade de ficha incompatível: {name}")
    require(bool(re.fullmatch(rf"https://(?:latamro\.com/monstro/{ident}/|ragnaplace\.com/(?:pt|en|es)/ro/latam/mob/{ident}(?:/[a-z0-9-]+)?)", profile["source"])), f"Fonte da ficha inválida: {name}")
    require(profile.get("element") in chart["rows"] and integer(profile.get("elementLevel"),1) and profile["elementLevel"] <= 4, f"Elemento de ficha inválido: {name}")
    require(all((o.get("element"),o.get("elementLevel")) == (profile["element"],profile["elementLevel"]) for q in quests for o in q["objectives"] if o["action"]=="caçar" and not o.get("anyMonster") and o["target"]==name), f"Ficha diverge do objetivo: {name}")
    require(integer(profile.get("hp"),1) and integer(profile.get("level"),1) and nonempty(profile.get("race")) and nonempty(profile.get("size")), f"Atributos básicos inválidos: {name}")
    for field in ("hp","def","mdef","hit","flee","expBase","expJob","res","mres"):
        require(field not in profile or integer(profile[field]), f"Atributo inválido {name}: {field}")
    validate_profile_details(profile, name, required=True)
print(f"Fichas detalhadas: {len(profiles)}/{len(named_targets)}, habilidades documentadas em {sum(bool(p.get('skills')) for p in profiles.values())} fichas.")

# All individually named targets need a local image or a verified reference.
sprites_match = re.fullmatch(r'window\.EdenMobSprites = Object\.freeze\((\{.*\})\);\s*', (root/"monster-sprites.js").read_text(), re.S)
require(sprites_match is not None, "Índice de miniaturas inválido")
sprites = json.loads(sprites_match[1])
require(set(sprites) <= named_targets, "Miniaturas fora dos objetivos nomeados")
require(set(sprites) | set(monster_refs) == named_targets, "Alvo nomeado sem miniatura nem ficha")
pack_helper=runpy.run_path(str(Path(__file__).with_name("pack-static-visuals.py")))
pack_helper["sync"](root.parent,check=True)
def asset_file(path):return pack_helper["asset_file"](root.parent,path)
def asset_paths(kind):return set(pack_helper["asset_paths"](root.parent,kind))
require(all(asset_file(file).is_file() for file in sprites.values()), "Arquivo de miniatura ausente")
# NPC variants may reference an existing mob sprite only by exact class/ID.
for a in standalone_accesses:
    for v in a.get("visuals",[]):
        if "mobSprite" not in v: continue
        r=v["mobSprite"]
        require(v["kind"]=="npc" and "image" not in v and isinstance(r,dict) and integer(r.get("id"),1) and nonempty(r.get("name")),f"Alias de monstro inválido: {v['id']}")
        require(monster_refs.get(r["name"],{}).get("id")==r["id"] and data.get("monsterProfiles",{}).get(r["name"],{}).get("id")==r["id"] and r["name"] in sprites and asset_file(sprites[r["name"]]).is_file(),f"Classe do monstro doador inválida: {v['id']}")
        require(isinstance(r.get("evidence"),str) and bool(re.fullmatch(rf"https://ragnaplace\.com/(?:pt|en|es)/ro/latam/npc/{v['id']}(?:/[a-z0-9-]+)?/?",r["evidence"])),f"Evidência de classe NPC inválida: {v['id']}")

map_index_match = re.fullmatch(r'window\.EdenMapSprites = Object\.freeze\((\{.*\})\);\s*', (root/"map-sprites.js").read_text(),re.S)
require(map_index_match is not None,"Índice de mapas inválido")
map_index=json.loads(map_index_match[1])
require(map_index=={Path(rel).stem:rel for rel in asset_paths("maps")},"Índice de mapas divergente")
for code,rel in map_index.items():
    raw=asset_file(rel).read_bytes()
    require(raw[:4]==b"RIFF" and raw[8:12]==b"WEBP",f"Miniatura de mapa inválida: {code}")

require(len({ref["id"] for ref in monster_refs.values()}) == len(monster_refs), "ID de referência de monstro duplicado")

check_png = runpy.run_path(str(Path(__file__).with_name("prepare-sprites.py")))["check_png"]
item_refs = data.get("itemReferences", {})
item_targets = {o["target"] for q in quests for o in q["objectives"] if o["action"] not in ("caçar","falar")}
require(isinstance(item_refs,dict) and set(item_refs)==item_targets, "Itens sem ID ou fora dos objetivos")
item_paths=set()
for name,ref in item_refs.items():
    require(isinstance(ref,dict) and integer(ref.get("id"),1) and nonempty(ref.get("identitySource")), f"Identidade de item inválida: {name}")
    require(ref.get("url")==f"https://ragnaplace.com/pt/ro/latam/item/{ref['id']}", f"URL de item inválida: {name}")
    if "image" in ref:
        img=ref["image"]
        require(isinstance(img,dict) and img.get("path")==f"assets/items/{ref['id']}.png" and nonempty(img.get("source")) and nonempty(img.get("provenance")), f"Imagem de item inválida: {name}")
        check_png(asset_file(img["path"]))
        item_paths.add(img["path"])
require(item_paths==asset_paths("items"), "PNG de item sem registro")
for path in sorted(access_images):
    require(asset_file(path).is_file(), f"Imagem de acesso não encontrada: {path}")
    check_png(asset_file(path))
drop_relations=data.get("dropRelations",{})
require(isinstance(drop_relations,dict),"Relações de drop inválidas")
for name,row in drop_relations.items():
    require(isinstance(row,dict) and name in item_refs and row.get("itemId")==item_refs[name]["id"],f"Item de drop sem ID válido: {name}")
    require(row.get("source")==f"https://latamro.com/item/{row['itemId']}/",f"Fonte de drop inválida: {name}")
    targets=row.get("monsters")
    require(isinstance(targets,list) and targets and all(isinstance(t,str) and t in named_targets for t in targets) and len(set(targets))==len(targets),f"Alvos de drop inválidos: {name}")
    evidence=row.get("extraEvidence",{})
    require(isinstance(evidence,dict) and all(t in targets and isinstance(u,str) and re.fullmatch(r"https://latamro\.com/monstro/[1-9]\d*/",u) for t,u in evidence.items()),f"Evidência extra inválida: {name}")
print(f"Itens do Éden: {len(item_refs)} identificados, {len(item_paths)} PNGs locais.")
registered_reference_images = set()

def check_npc_ref(ref, label, kind):
    require(isinstance(ref, dict) and integer(ref.get("id"), 1) and nonempty(ref.get("name")) and nonempty(ref.get("url")), f"NPC inválido: {label}")
    pattern = rf"https://ragnaplace\.com/(?:pt|en|es)/ro/latam/npc/{ref['id']}(?:/[a-z0-9-]+)?/?"
    require(bool(re.fullmatch(pattern, ref["url"])), f"URL de NPC inválida: {label}")
    if "image" in ref:
        img = ref["image"]
        direct = f"assets/{kind}/{ref['id']}.png"
        alias = img.get("sharedSpriteFromNpc") if isinstance(img, dict) else None
        expected = direct
        if kind == "npcs" and integer(alias, 1) and alias != ref["id"] and img.get("path") != direct:
            donor = next((r for r in npc_refs.values() if r["id"] == alias), {})
            donor_img = donor.get("image", {})
            expected = f"assets/npcs/{alias}.png"
            require(donor_img.get("path") == expected and img.get("spriteEvidence") == donor.get("url")
                    and img.get("source") == donor_img.get("source") and img.get("permission") == donor_img.get("permission"),
                    f"Alias de sprite sem doador/evidência correspondentes: {label}")
        require(isinstance(img, dict) and img.get("path") == expected
                and nonempty(img.get("source")) and nonempty(img.get("permission")),
                f"Imagem sem identidade, origem ou autorização documentada: {label}")
        path = asset_file(img["path"])
        require(path.is_file(), f"Imagem cadastrada não encontrada: {label}")
        check_png(path)
        registered_reference_images.add(img["path"])

def exact_coord(coord):
    return isinstance(coord, str) and bool(re.fullmatch(r"[a-z0-9_]+ \d{1,3}/\d{1,3}", coord))

npc_refs = data.get("npcReferences", {})
require(isinstance(npc_refs, dict), "Referências de NPC inválidas")
for coord, ref in npc_refs.items():
    require(exact_coord(coord), f"Coordenada de referência NPC inválida: {coord}")
    check_npc_ref(ref, coord, "npcs")
# Object references are based on an exact quest/source, not fabricated NPC IDs.
object_refs = data.get("regionalObjectReferences", {})
object_sources = runpy.run_path(str(root.parent/"scripts/visual-pipeline.py"))["OBJECT_SOURCES"]
require(isinstance(object_refs,dict) and set(object_refs)==set(object_sources), "Referências de objetos regionais divergentes")
for ident, ref in object_refs.items():
    require(isinstance(ref,dict) and nonempty(ref.get("name")) and ref.get("source")==object_sources[ident]
            and ("coord" not in ref or exact_coord(ref["coord"])) and "id" not in ref
            and ("map" not in ref or (ref["map"] in data.get("mapLabels", {}) and ("coord" not in ref or ref["coord"].split()[0]==ref["map"]))),
            f"Identidade de objeto regional inválida: {ident}")
reference_screenshots={"alberta-caixas-antigas":"https://media.browiki.org/f/fe/AlbertaRegional04.png","alberta-objeto-suspeito":"https://media.browiki.org/c/c1/AlbertaRegional06.png"}
for ident,ref in object_refs.items():
    require("referenceScreenshot" not in ref or ref["referenceScreenshot"]==reference_screenshots.get(ident),f"Captura de referência inválida: {ident}")
used_objects=set()
for quest in quests:
    if "regionalNpcCoords" in quest:
        coords=quest["regionalNpcCoords"]
        require(quest["kind"]=="plate" and isinstance(coords,list) and coords and all(exact_coord(c) and c in npc_refs for c in coords) and len(set(coords))==len(coords) and nonempty(quest.get("regionalNote")), f"NPC regional inválido: {quest['id']}")
    if "regionalTargetCoords" in quest:
        targets=quest["regionalTargetCoords"]
        require(quest["kind"]=="plate" and isinstance(targets,list) and targets and all(exact_coord(c) and c in npc_refs and c.split()[0] in quest["maps"] for c in targets) and len(set(targets))==len(targets) and not set(targets)&set(quest.get("regionalNpcCoords",[])),f"Alvos regionais inválidos: {quest['id']}")
    if "regionalObjects" in quest:
        objects=quest["regionalObjects"]
        require(quest["kind"]=="plate" and bool(quest.get("regionalNpcCoords")) and isinstance(objects,list) and objects and all(isinstance(o,dict) and nonempty(o.get("name")) and nonempty(o.get("note")) and ("coord" not in o or exact_coord(o["coord"])) for o in objects),f"Objeto regional inválido: {quest['id']}")
        require(len({o["name"] for o in objects})==len(objects),f"Objetos regionais duplicados: {quest['id']}")
        for obj in objects:
            ident=obj.get("objectKey")
            ref=object_refs.get(ident,{})
            require(ref.get("name")==obj["name"] and ref.get("coord")==obj.get("coord")
                    and ref.get("source") in [sources[k] for k in quest["sources"]],
                    f"Objeto regional sem referência exata: {quest['id']}/{ident}")
            used_objects.add(ident)
require(used_objects==set(object_refs),"Objeto regional sem missão")


board_refs = data.get("boardReferences", {})
require(isinstance(board_refs, dict), "Referências de placa inválidas")
require(set(board_refs) == {"1–39","40–69","70–99","100–110","120–140","130+","Especiais"}, "Placas sem referência")
for board, ref in board_refs.items():
    check_npc_ref(ref, board, "boards")
    require(exact_coord(ref.get("coord")), f"Placa sem coordenada: {board}")
actual_reference_images = asset_paths("npcs") | asset_paths("boards")
require(actual_reference_images == registered_reference_images, "Imagem de NPC/placa sem registro correspondente")
# Published bundle is a local resource with documented permission for every
# raster. Personal packs are not allowed into this public build.
bundle_file = root / "visual-bundle.json"
bundle = read_json(bundle_file)
require(bundle.get("schema") == 1 and isinstance(bundle.get("images"), list)
        and bundle_file.stat().st_size <= 8_000_000 and len(bundle["images"]) <= 1800, "Pacote visual incorporado inválido")
bundle_keys = set()
bundle_map_codes={m for q in data["quests"] for m in q["maps"]}
for a in standalone_accesses:
    bundle_map_codes.update(a["maps"])
    bundle_map_codes.update(c.split()[0] for c in [a["navi"],*(c for step in a["steps"] for c in step["navi"])])
source_matches=runpy.run_path(str(root.parent/"scripts/visual-pipeline.py"))["source_matches"]
for rec in bundle["images"]:
    key = rec.get("key") if isinstance(rec, dict) else None
    require(isinstance(key, str) and bool(re.fullmatch(r"(?:(?:npc|mob|item):[1-9]\d{0,8}|map:[a-z0-9_]{1,40}|object:[a-z0-9-]{1,60})", key))
            and key not in bundle_keys, "Identidade visual incorporada inválida/duplicada")
    bundle_keys.add(key)
    kind, ident = key.split(":")
    require(nonempty(rec.get("name")) and nonempty(rec.get("permission")) and len(rec["permission"]) <= 500,
            "Imagem incorporada sem nome ou autorização")
    src = rec.get("source")
    require(source_matches(key,src), "Ficha visual não corresponde ao ID")
    if kind=="map":
        require(ident in bundle_map_codes,"Mapa incorporado sem código no catálogo")
    require(isinstance(rec.get("data"),str) and 20<=len(rec["data"])<=350000, "Imagem incorporada acima do limite")
    try:
        payload = base64.b64decode(rec["data"], validate=True)
    except (ValueError,binascii.Error) as e:
        raise ValueError("Bytes de imagem incorporada inválidos") from e
    kind_mime = ("image/png" if payload.startswith(b"\x89PNG\r\n\x1a\n") else
                 "image/jpeg" if payload.startswith(b"\xff\xd8\xff") else
                 "image/gif" if payload.startswith((b"GIF87a",b"GIF89a")) else
                 "image/webp" if payload[:4]==b"RIFF" and payload[8:12]==b"WEBP" else "")
    require(kind_mime and rec.get("mime")==kind_mime, "Formato de imagem incorporada não corresponde")
print(f"Pacote visual incorporado adicional: {len(bundle_keys)} IDs.")
# A ciphertext envelope is not evidence of visual coverage: only the owner
# can inspect its contents. Enforce the wire format and file-size limit.
encrypted_file = root / "visual-encrypted.json"
encrypted = read_json(encrypted_file)
require(encrypted_file.stat().st_size <= 8_000_000 and encrypted.get("schema") == 1
        and encrypted.get("algorithm") == "RSA-OAEP-256+A256GCM", "Envelope visual inválido")
if encrypted.get("empty") is True:
    require(set(encrypted) == {"schema", "algorithm", "empty"}, "Envelope vazio inválido")
else:
    require(set(encrypted) == {"schema", "algorithm", "wrappedKey", "nonce", "ciphertext"}, "Campos do envelope inválidos")
    try:
        wrapped, nonce, ciphertext = (base64.b64decode(encrypted[k], validate=True) for k in ("wrappedKey", "nonce", "ciphertext"))
    except (ValueError, TypeError, binascii.Error):
        raise ValueError("Base64 do envelope inválido")
    require(len(wrapped) == 384 and len(nonce) == 12 and 16 <= len(ciphertext) <= 5_900_016,
            "Comprimentos do envelope inválidos")

# Report local coverage separately from reference-only coverage.
npc_local = sum("image" in ref or f"npc:{ref['id']}" in bundle_keys for ref in npc_refs.values())
board_local = sum("image" in ref or f"npc:{ref['id']}" in bundle_keys for ref in board_refs.values())
mob_local = len(set(sprites) | {name for name, ref in monster_refs.items() if f"mob:{ref['id']}" in bundle_keys})
print(f"Cobertura de imagens incorporadas: monstros {mob_local}/{len(named_targets)}; "
      f"NPCs/objetos cadastrados {npc_local}/{len(npc_refs)}; placas {board_local}/{len(board_refs)}.")
print(f"Somente ficha online: {len(named_targets)-mob_local} monstros; "
      f"{len(npc_refs)-npc_local} pontos de NPC/objeto; {len(board_refs)-board_local} placas.")

# Validate structured episode visual entities and report independent coverage.
instance_sprite_donor=runpy.run_path(str(root.parent/"scripts/audit-visual-inventory.py"))["instance_sprite_donor"]
episode_catalog = read_json(root / "episodes.json")
league=episode_catalog.get("league")
if league:
    require(league["schema"]==1 and league["entry"]=="alberta 116/71" and league["coin"]["itemId"]==1002750, "Liga: cabeçalho inválido")
    league_missions=league["missions"]
    require(len(league_missions)==len({m["id"] for m in league_missions}), "Liga: IDs duplicados")
    for m in league_missions:
        ident=m["id"]
        require(integer(ident,1) and m["source"]==f"https://ragnaplace.com/pt/ro/latam/quest/{ident}/liga-dos-desbravadores", "Liga: ficha não corresponde ao ID")
        require(m["board"] in ("A","B","C",None) and integer(m["level"],1) and m["level"]<=300 and integer(m["xpBase"],1) and integer(m["xpJob"],1) and integer(m["coins"],1) and m["instanceReturnDays"] in (1,3,7), "Liga: nível/recompensa inválidos")
        require(isinstance(m["targets"],list) and bool(m["targets"]), "Liga: sem objetivo")
        for t in m["targets"]:
            require(nonempty(t["name"]) and integer(t["count"],1), "Liga: objetivo inválido")
            if "mobId" in t:
                require(integer(t["mobId"],1) and t["source"]==f"https://ragnaplace.com/pt/ro/latam/mob/{t['mobId']}", "Liga: ID de monstro divergente")
    league_ids={t["mobId"] for m in league_missions for t in m["targets"] if "mobId" in t}
    existing_ids={p["id"] for p in [*data["monsterProfiles"].values(),*data["campaignMonsterProfiles"].values()]}
    require(set(league["combat"])=={str(i) for i in league_ids-existing_ids}, "Liga: fichas elementais incompletas ou órfãs")
    for key,c in league["combat"].items():
        require(str(c["id"])==key and integer(c["level"],1) and c["level"]<=300 and integer(c["hp"],1) and c["element"] in data["elementalDamage"]["rows"] and integer(c["elementLevel"],1) and c["elementLevel"]<=4 and nonempty(c["race"]) and nonempty(c["size"]) and c["source"] in (f"https://latamro.com/monstro/{key}/",f"https://ragnaplace.com/pt/ro/latam/mob/{key}"), "Liga: ficha de combate inválida")
    print(f"Liga dos Desbravadores: {len(league_missions)} fichas de missão; {len(league_ids)} IDs de monstros com ficha elemental.")

# Campaign IDs are independent of names (some are instance variants).
def campaign_mob_ids(obj):
    if isinstance(obj, dict):
        if obj.get("kind") == "mob" and integer(obj.get("id"),1):
            yield obj["id"]
        for v in obj.values():
            yield from campaign_mob_ids(v)
    elif isinstance(obj, list):
        for v in obj:
            yield from campaign_mob_ids(v)
eden_ids = {p["id"] for p in profiles.values()}
episode_ids = set(campaign_mob_ids(episode_catalog))
access_ids = set(campaign_mob_ids([data["accessRoutes"],standalone_accesses,[q.get("access") for q in quests]]))
population_ids = {v["id"] for pop in populations.values() for v in pop["entries"]}
campaign_profiles = data["campaignMonsterProfiles"]
require(isinstance(campaign_profiles,dict) and set(campaign_profiles) == {str(i) for i in (episode_ids | access_ids | population_ids) - eden_ids}, "Fichas de campanha não cobrem exatamente os IDs exclusivos")
for key, p in campaign_profiles.items():
    ident = p.get("id")
    require(integer(ident,1) and str(ident)==key and nonempty(p.get("name")), "Identidade de ficha de campanha inválida")
    direct = rf"https://(?:latamro\.com/monstro/{ident}/|ragnaplace\.com/(?:pt|en|es|fr|zh-s)/ro/latam/mob/{ident}(?:/[a-z0-9-]+)?)"
    # Only this explicit cross-server summary has confirmed LATAM rows, not data from iRO.
    summary = ident == 3629 and p["source"] == "https://ragnaplace.com/tr/ro/international/mob/3629/3629" and nonempty(p.get("sourceNote"))
    require(bool(re.fullmatch(direct,p["source"])) or summary, f"Fonte de campanha inválida: {key}")
    require(p.get("element") in chart["rows"] and integer(p.get("elementLevel"),1) and p["elementLevel"]<=4, f"Propriedade de campanha inválida: {key}")
    require(integer(p.get("hp"),1) and integer(p.get("level"),1) and nonempty(p.get("race")) and nonempty(p.get("size")), f"Atributos básicos de campanha inválidos: {key}")
    for field in ("def","mdef","hit","flee","expBase","expJob","res","mres","range","str","agi","vit","int","dex","luk"):
        require(field not in p or integer(p[field]), f"Atributo de campanha inválido {key}: {field}")
    require("classification" not in p or p["classification"] in ("Normal","Chefe","MVP"), f"Classe de campanha inválida: {key}")
    require("attackBasis" not in p or p["attackBasis"]=="base", f"Tipo de ATQ inválido: {key}")
    validate_profile_details(p, key)
# Advanced-board map monsters are exact map identities, independent of generic kill objectives.
rosters=data.get("boardMapMonsters",{})
advanced_maps={m for q in quests if q["board"]=="130+" for m in q["maps"]}
require(set(rosters)==advanced_maps,"Cobertura de mapas da placa avançada incompleta")
by_id={p["id"]:name for name,p in profiles.items()}
for code,roster in rosters.items():
    require(bool(re.fullmatch(rf"https://(?:latamro\.com/mapa/{code}/|ragnaplace\.com/(?:pt|en)/ro/latam/map/{code}(?:/[a-z0-9-]+)?)",roster["source"])),"Fonte LATAM de mapa inválida: "+code)
    rows=roster["entries"]
    require(bool(rows) and len({r["id"] for r in rows})==len(rows),"População sem identidade ou duplicada: "+code)
    for v in rows:
        ident=v["id"]
        require(integer(ident,1) and v["idSource"]==f"https://latamro.com/monstro/{ident}/" and nonempty(v["name"]),"ID de monstro do mapa inválido")
        require(v["element"] in chart["rows"] and integer(v["elementLevel"],1) and v["elementLevel"]<=4 and integer(v["level"],1),"Afinidade do monstro de mapa inválida")
        require(integer(v.get("hp"),1) and nonempty(v.get("race")) and nonempty(v.get("size")),"Dados básicos de monstro de mapa incompletos")
        require(v["source"]==roster["source"] or bool(re.fullmatch(rf"https://(?:latamro\.com/monstro/{ident}/|ragnaplace\.com/(?:pt|en|es|fr|zh-s)/ro/latam/mob/{ident}(?:/[a-z0-9-]+)?)",v["source"])),"Ficha de mapa de outro ID")
        if "imagePath" in v:
            path=v["imagePath"]
            require(path==f"assets/episode-visuals/mob-{ident}.png" or path==sprites.get(by_id.get(ident)),"Imagem de monstro de mapa de outro ID")
            require(asset_file(path).is_file(),"Imagem de monstro de mapa ausente: "+path)
all_profiles = {p["id"]:p for p in [*profiles.values(), *campaign_profiles.values()]}
special_ids=set()
for code, bosses in data.get("illusionSpecialBosses",{}).items():
    require(code in populations and isinstance(bosses,list) and bosses,"Mapa de chefes especiais inválido")
    for b in bosses:
        ident=b["id"]; p=b["profile"]; c=b["condition"]
        require(integer(ident,1) and ident not in population_ids|special_ids and p["id"]==ident and p["name"]==b["name"] and p.get("classification") in ("Normal","Chefe","MVP"),"Identidade especial inválida")
        special_ids.add(ident)
        require(p["element"] in chart["rows"] and 1<=p["elementLevel"]<=4 and all(integer(p.get(f),1) for f in ("hp","level","expBase","expJob","def","mdef","hit","flee")),"Atributos especiais inválidos")
        validate_profile_details(p,str(ident),required=True)
        require(p.get("classificationSource")==p.get("expSource")==b["drops"].get("idSource")==f"https://latamro.com/monstro/{ident}/","Segunda fonte especial inválida")
        if "alternateFlee" in p:
            alt=p["alternateFlee"]
            require(integer(alt.get("value"),1) and alt["value"]!=p["flee"] and alt["source"]==p["classificationSource"] and nonempty(p.get("sourceNote")),"Esquiva alternativa especial inválida")
        require(c["status"]=="unconfirmed" and c["scope"]=="server" and nonempty(c["note"]) and c["source"].startswith("https://") and b["associationSource"].startswith("https://"),"Condição especial sem evidência")
        require(isinstance(c["requirements"],list) and len({r["id"] for r in c["requirements"]})==len(c["requirements"]) and all(r["id"] in {v["id"] for v in populations[code]["entries"]} and integer(r["count"],1) for r in c["requirements"]),"Requisitos de invocação inválidos")
        require(p["classification"]!="MVP" or c.get("classificationSource")=="https://wiki.latamro.com/wiki/MVP","MVP especial sem lista LATAM")
        sr=c.get("specialRequirements",[])
        require(isinstance(sr,list) and len({r["id"] for r in sr})==len(sr) and all(r["id"] in {v["id"] for v in bosses if v["id"]!=ident} and integer(r["count"],1) for r in sr),"Requisitos especiais inválidos")
        require(all(coordinate(v) and v.split()[0]==code for v in c.get("navi",[])),"Ponto de invocação inválido")
        for record, groups in ((b["drops"],("entries","mvp")),(b["mapDrops"],("entries",))):
            require(bool(re.fullmatch(r"https://ragnaplace\.com/(?:pt|en|es)/ro/latam/mob/"+str(ident)+r"(?:/[a-z0-9-]+)?",record["source"])),"Fonte especial divergente")
            for group in groups:
                require(isinstance(record[group],list) and (group=="mvp" or record[group] or record.get("status")=="notPublished"),"Drops especiais vazios")
                require(group!="mvp" or not record[group] or p.get("classification")=="MVP","Recompensa MVP em encontro não MVP")
                require(record is not b["mapDrops"] or len({v["id"] for v in record[group]})==len(record[group]),"Item adicional especial duplicado")
                for item in record[group]:
                    require("aliases" not in item or (isinstance(item["aliases"],list) and all(nonempty(a) for a in item["aliases"])),"Aliases de item inválidos")
                    rates=item.get("reportedPercents",[item.get("percent")])
                    if "alternatePercent" in item:
                        require(record is b["drops"] and group=="mvp" and item.get("percent") is None and nonempty(record.get("sourceNote")),"Alternativa especial sem evidência")
                        rates=[item["alternatePercent"]]
                    require(integer(item["id"],1) and nonempty(item["name"]) and rates and all(type(v) in (int,float) and 0<v<=100 for v in rates),"Drop especial inválido")
drops=data.get("illusionMonsterDrops",{})
require({int(key) for key in drops} == population_ids, "Cobertura de drops das Ilusões incompleta")
for key, record in drops.items():
    require(key.isdigit() and int(key) in population_ids, f"ID de monstro de drop inválido: {key}")
    def drop_source(url):
        return url==f"https://latamro.com/monstro/{key}/" or bool(re.fullmatch(r"https://ragnaplace\.com/(?:pt|en)/(?:ro/latam|laro-pt)/mob/"+key+r"(?:/[a-z0-9-]+)?",url or ""))
    require(drop_source(record.get("source")) and drop_source(record.get("idSource")),f"Fonte de drops não corresponde ao ID: {key}")
    require(record["source"]!=record["idSource"] or nonempty(record.get("sourceNote")),f"Fonte única não sinalizada: {key}")
    require(isinstance(record.get("entries"),list) and bool(record["entries"]) and isinstance(record.get("mvp"),list),f"Lista de drop inválida: {key}")
    require(not record["mvp"] or all_profiles[int(key)].get("classification")=="MVP",f"Recompensa MVP em monstro normal: {key}")
    for group in ("entries","mvp"):
        for item in record[group]:
            require(integer(item.get("id"),1) and nonempty(item.get("name")),f"Item de drop inválido: {key}")
            for field in ("percent","alternatePercent"):
                if field not in item: continue
                value=item[field]
                require((value is None and nonempty(record.get("sourceNote"))) or (type(value) in (int,float) and 0<value<=100),f"Chance de drop inválida: {key}")
            require("percent" in item,f"Chance ausente: {key}")
            require("alternatePercent" not in item or nonempty(record.get("sourceNote")),f"Divergência sem nota: {key}")
print(f"Drops individuais das Ilusões: {len(drops)}/{len(population_ids)} IDs, {sum(len(r['entries']) for r in drops.values())} registros normais.")
map_drops=data.get("illusionMapDrops",{})
require(set(map_drops)==set(populations), "Cobertura de mapas de drops adicionais incompleta")
for code, records in map_drops.items():
    require(code in populations and set(records)=={str(v["id"]) for v in populations[code]["entries"]},f"Mapa/monstro de drop adicional inválido: {code}")
    for key, record in records.items():
        require(bool(re.fullmatch(r"https://ragnaplace\.com/(?:pt|en)/(?:ro/latam|laro-pt)/mob/"+key+r"(?:/[a-z0-9-]+)?",record.get("source",""))),f"Fonte de drop adicional inválida: {code}/{key}")
        require(isinstance(record.get("entries"),list) and (bool(record["entries"]) or record.get("status")=="notPublished"),f"Lista de drop adicional vazia sem evidência: {code}/{key}")
        require(record.get("status")!="notPublished" or not record["entries"],f"Estado de drop adicional contraditório: {code}/{key}")
        require(len({x["id"] for x in record["entries"]})==len(record["entries"]),f"Item adicional duplicado: {code}/{key}")
        for item in record["entries"]:
            require(integer(item.get("id"),1) and nonempty(item.get("name")),f"Item adicional inválido: {code}/{key}")
            require(isinstance(item.get("reportedPercents"),list) and bool(item["reportedPercents"]) and all(p is None or type(p) in (int,float) and 0<p<=100 for p in item["reportedPercents"]),f"Taxa adicional inválida: {code}/{key}")
for row in data.get("illusionMapDropUnmatched",[]):
    code,key=row["code"],str(row["monsterId"])
    require(code in populations and int(key) in population_ids and int(key) not in {v["id"] for v in populations[code]["entries"]},f"Divergência de população inválida: {code}/{key}")
    require(bool(re.fullmatch(r"https://ragnaplace\.com/(?:pt|en)/(?:ro/latam|laro-pt)/mob/"+key+r"(?:/[a-z0-9-]+)?",row.get("source",""))),f"Fonte de divergência inválida: {code}/{key}")
    item=row["item"]
    require(integer(item.get("id"),1) and nonempty(item.get("name")) and (item["percent"] is None or type(item["percent"]) in (int,float) and 0<item["percent"]<=100),f"Item de divergência inválido: {code}/{key}")
for code, policy in data.get("illusionMapDropPolicies",{}).items():
    require(code in populations and policy.get("levelPenalty") in ("exempt","unknown") and nonempty(policy.get("note")) and bool(re.fullmatch(r"https://ro\.gnjoyamericas\.com/pt/news/notice/\d+",policy.get("source",""))),f"Política de drop inválida: {code}")
for code, pop in populations.items():
    for v in pop["entries"]:
        p = all_profiles[v["id"]]
        require((p["element"], p["elementLevel"]) == (v["element"], v["elementLevel"]), f"Ficha de população diverge da propriedade: {code} #{v['id']}")
        require(all(integer(p.get(f)) for f in ("expBase","expJob")) and p.get("classification") in ("Normal","Chefe","MVP"), f"EXP/classe da população incompletas: {code} #{v['id']}")
        require(bool(p.get("skills")) or p.get("skillsStatus")=="unpublished", f"Pesquisa de habilidades da população sem conclusão: {code} #{v['id']}")
        if p["id"] not in eden_ids and p["id"] not in episode_ids | access_ids:
            validate_profile_details(p, str(v["id"]), required=True)
print(f"Fichas de combate da população: {len(population_ids)}/{len(population_ids)} IDs; {sum(bool(all_profiles[i].get('skills')) for i in population_ids)} com habilidades, {sum(all_profiles[i].get('skillsStatus')=='unpublished' for i in population_ids)} sem dados publicados.")
print(f"Fichas de combate dos episódios: {len(episode_ids)}/{len(episode_ids)} IDs; acessos: {len(access_ids)}/{len(access_ids)} IDs; {len(campaign_profiles)} fichas exclusivas.")
episode_images = set()
# Retired exact-ID raster retained for backward-compatible historical assets, never rendered as a quest target.
for v in episode_catalog.get("archivedVisuals",[]):
    ident=v.get("id")
    require(v.get("kind")=="mob" and integer(ident,1) and nonempty(v.get("reason")) and v.get("url")==f"https://ragnaplace.com/pt/ro/latam/mob/{ident}", "Imagem histórica inválida")
    img=v.get("image",{})
    require(img.get("path")==f"assets/episode-visuals/mob-{ident}.png" and nonempty(img.get("source")) and nonempty(img.get("permission")), "Proveniência histórica inválida")
    check_png(asset_file(img["path"]))
    episode_images.add(img["path"])

known_bundle_keys = {"object:"+ident for ident in object_refs} | {f"npc:{ref['id']}" for ref in [*npc_refs.values(), *board_refs.values()]} | {f"mob:{ref['id']}" for ref in monster_refs.values()}
known_bundle_keys.update("map:"+m for m in bundle_map_codes)
known_bundle_keys.update(f"item:{ref['id']}" for ref in item_refs.values())
known_bundle_keys.update(f"mob:{i}" for i in population_ids)
known_bundle_keys.update(f"item:{item['id']}" for record in drops.values() for group in ("entries","mvp") for item in record[group])
known_bundle_keys.update(f"item:{item['id']}" for records in map_drops.values() for record in records.values() for item in record["entries"])
for a in [*(q["access"] for q in quests),*standalone_accesses]:
    known_bundle_keys.update(f"{v['kind']}:{v['id']}" for v in a.get("visuals",[]))
for ep in episode_catalog["episodes"]:
    for daily in ep["daily"]:
        if "instance" in daily:
            inst=daily["instance"]
            entities={(v["kind"],v.get("id")) for v in daily.get("visuals",[])}
            require(inst["source"] in {r["url"] for r in ep["sources"]} and re.fullmatch(r"https://ragnaplace\.com/[a-z-]+/ro/wiki/browiki/[A-Za-z_0-9%]+",inst["source"]),f"Fonte da instância inválida: {daily['id']}")
            require((inst["durationMinutes"],inst["resetHour"],inst["minParty"])==(60,4,1) and nonempty(inst["note"]) and isinstance(inst["steps"],list) and inst["steps"] and all(nonempty(step) for step in inst["steps"]),f"Metadados da instância inválidos: {daily['id']}")
            modes=inst["modes"]
            require(isinstance(modes,list) and 1<=len(modes)<=2 and len({m["label"] for m in modes})==len(modes),f"Modos inválidos: {daily['id']}")
            def valid_rewards(rs):
                return isinstance(rs,list) and bool(rs) and all(nonempty(r.get("title")) and ("itemId" not in r or ("item",r["itemId"]) in entities) and ("count" not in r or integer(r["count"],1) and "itemId" in r) and all(k not in r or integer(r[k]) for k in ("xpBase","xpJob")) for r in rs)
            for m in modes:
                require(nonempty(m["label"]) and integer(m["minLevel"],daily["minLevel"]) and m["minLevel"]<=300 and m["bossId"] in m["mobIds"] and len(set(m["mobIds"]))==len(m["mobIds"]) and all(("mob",i) in entities and i in all_profiles for i in m["mobIds"]) and valid_rewards(m["rewards"]),f"Modo ou recompensa inválidos: {daily['id']}")
            require("exclusivePerDay" not in inst or type(inst["exclusivePerDay"]) is bool and len(modes)==2,f"Exclusividade inválida: {daily['id']}")
            require("commonRewards" not in inst or valid_rewards(inst["commonRewards"]),f"Recompensa compartilhada inválida: {daily['id']}")
            require("firstReward" not in inst or valid_rewards([inst["firstReward"]]),f"Recompensa única inválida: {daily['id']}")
        if "plannerQuestId" in daily:
            q=next((q for q in quests if q["id"]==daily["plannerQuestId"]),None)
            require(q is not None and q["kind"]=="daily" and q["name"]==daily["title"] and q["level"]==daily.get("minLevel",ep["minLevel"]) and q["npc"]==daily["npc"],f"Diária do episódio divergente: {daily['id']}")
    entries = [x for ph in ep["main"] + ep["side"] for x in ph["steps"]] + ep["daily"] + ep["equipment"]
    entities = {}
    for entry in entries:
        visuals = entry.get("visuals", [])
        require(isinstance(visuals, list), f"Inventário visual inválido: {ep['id']}/{entry['id']}")
        seen_visuals = set()
        for v in visuals:
            require(isinstance(v, dict) and v.get("kind") in {"mob", "item", "npc"} and nonempty(v.get("name")), f"Entidade inválida: {ep['id']}/{entry['id']}")
            key = (v["kind"], v.get("id", v["name"]))
            require(key not in seen_visuals, f"Entidade duplicada em {ep['id']}/{entry['id']}: {key}")
            seen_visuals.add(key)
            if "interactionPoint" in v:
                r=v["interactionPoint"]
                require(v["kind"]=="npc" and not any(k in v for k in ("id","url","image","instanceSprite")) and isinstance(r,dict) and r.get("class") in ("CLEAR_NPC","HIDDEN_NPC") and isinstance(r.get("evidence"),str) and bool(re.fullmatch(r"https://github\.com/rathena/rathena/blob/[0-9a-f]{40}/npc/re/(?:instances|quests)/[A-Za-z0-9_]+\.txt",r["evidence"])),f"Ponto de interação inválido: {v['name']}")
            if "instanceSprite" in v:
                r=v["instanceSprite"]
                require(v["kind"]=="npc" and not any(k in v for k in ("id","url","image")) and isinstance(r,dict), f"Sprite de instância inválido: {v['name']}")
                require(instance_sprite_donor(npc_refs,r), f"Doador de classe visual inválido: {v['name']}")
            if "id" not in v:
                require("url" not in v and "image" not in v, f"Entidade sem ID com recurso: {v['name']}")
            else:
                require(integer(v["id"], 1), f"ID de entidade inválido: {v['name']}")
                known_bundle_keys.add(f"{v['kind']}:{v['id']}")
                pattern = rf"https://ragnaplace\.com/(?:pt|en|es)/ro/latam/{v['kind']}/{v['id']}(?:/[a-z0-9-]+)?/?"
                require(isinstance(v.get("url"),str) and (bool(re.fullmatch(pattern,v["url"])) or (v["kind"]=="mob" and v["url"] in (f"https://latamro.com/monstro/{v['id']}",f"https://latamro.com/monstro/{v['id']}/"))), f"URL de entidade inválida: {v['name']}")
            if "image" in v:
                img = v["image"]
                require(isinstance(img,dict) and img.get("path")==f"assets/episode-visuals/{v['kind']}-{v['id']}.png" and nonempty(img.get("source")) and nonempty(img.get("permission")), f"Imagem de episódio sem procedência: {v['name']}")
                require(asset_file(img["path"]).is_file(), f"Imagem de episódio não encontrada: {v['name']}")
                check_png(asset_file(img["path"]))
                episode_images.add(img["path"])
            entities[key] = v
    def embedded(v):
        return "instanceSprite" in v or "image" in v or f"{v['kind']}:{v.get('id')}" in bundle_keys or ("id" in v and v["kind"]=="mob" and v["name"] in sprites) or (v["kind"]=="npc" and "id" in v and any(r["id"]==v["id"] and "image" in r for r in npc_refs.values()))
    local = sum(embedded(v) for v in entities.values())
    links = sum("url" in v and not embedded(v) for v in entities.values())
    print(f"Episódio {ep['id']} — inventário parcial: {local} imagens existentes, {links} fichas online, {len(entities)-local-links} identificações pendentes ({len(entities)} entidades estruturadas).")
require(bundle_keys <= known_bundle_keys, "Imagem incorporada sem identidade cadastrada")
require(episode_images | access_images == asset_paths("episode-visuals"), "Imagem de episódio sem registro")

adj = data.get("mapAdjacency",{})
adjSources = data.get("mapAdjacencySources",{})
require(isinstance(adj,dict) and isinstance(adjSources,dict) and set(adj)==set(adjSources), "Grafo ou fontes inconsistentes")
for origin, dests in adj.items():
    require(map_code(origin) and isinstance(dests,list) and all(map_code(m) for m in dests) and len(dests)==len(set(dests)) and origin not in dests, f"Conexões inválidas: {origin}")
    require(isinstance(adjSources[origin],dict) and set(dests)==set(adjSources[origin]), f"Fontes de conexões incompletas: {origin}")
    for dest,url in adjSources[origin].items():
        parsed=urlparse(url)
        require(parsed.scheme=="https" and parsed.hostname=="ragnaplace.com" and "/latam/map/" in parsed.path, f"Fonte da conexão inválida: {origin} -> {dest}")
audit=data.get("routeDataAudit",{})
if audit:
    require(sum("element" in o for q in quests for o in q["objectives"])==audit.get("elementsVerified"), "Contagem de elementos divergente")
    require(sum(map(len,adj.values()))==audit.get("portalEdges"), "Contagem de conexões divergente")
    for prefix, records in (("monster",profiles),("campaignMonster",campaign_profiles)):
        for suffix, count in (
            ("SkillsVerified",sum(bool(p.get("skills")) for p in records.values())),
            ("SkillRecords",sum(len(p.get("skills",[])) for p in records.values())),
            ("SkillsUnpublished",sum(p.get("skillsStatus")=="unpublished" for p in records.values())),
            ("BehaviorVerified",sum(bool(p.get("behavior")) for p in records.values())),
            ("DetailedAttributesVerified",sum(all(integer(p.get(f)) for f in ("str","agi","vit","int","dex","luk","range")) for p in records.values()))):
            require(audit.get(prefix+suffix)==count, f"Auditoria de combate divergente: {prefix+suffix}")

manifest = read_json(root / "manifest.json")
require(manifest.get("schema")==1 and manifest.get("minShell")==1, "Pacote incompatível com APK 1")
require(manifest.get("catalogVersion")==data["version"], "Versão do manifesto divergente")
files = manifest["files"]
require(isinstance(files,list) and 4 <= len(files) <= 300, "Quantidade de arquivos inválida")
paths = set()
total = 0
for f in files:
    path = f.get("path")
    require(valid_path(path) and path!="manifest.json" and path not in paths, f"Caminho repetido ou inválido: {path}")
    paths.add(path)
    deferred=f.get("deferred",False)
    require(type(deferred) is bool and (not deferred or bool(re.fullmatch(r"assets/(?:mobs|npcs|boards|episode-visuals)/[a-z0-9-]+\.png",path))),f"Arquivo sob demanda inválido: {path}")
    if deferred: require(45 <= f.get("size",0) <= 512*1024,f"Imagem acima do limite: {path}")
    require(integer(f.get("size")) and f["size"] <= 8*1024*1024, f"Tamanho incompatível: {path}")
    require(isinstance(f.get("sha256"),str) and re.fullmatch(r"[a-f0-9]{64}",f["sha256"]), f"Hash inválido: {path}")
    p = root / path
    content = p.read_bytes()
    total += len(content)
    require(len(content)==f["size"] and hashlib.sha256(content).hexdigest()==f["sha256"], f"Arquivo alterado ou manifesto desatualizado: {path}")
require(total<=32*1024*1024, "Pacote excede limite Android")
require({"index.html","app.js","styles.css","quests.json"}<=paths, "Arquivos principais ausentes")
require(paths=={p.relative_to(root).as_posix() for p in root.rglob("*") if p.is_file() and p.name!="manifest.json"}, "Manifesto não cobre todos os arquivos")
external = runpy.run_path(str(Path(__file__).with_name("prepare-git-visuals.py")))["generate"](root.parent)
require(read_json(root/"git-visuals.json")==external,"Índice de imagens Git divergente")
normal_visuals = sum(bool(re.fullmatch(r'assets/(?:mobs|npcs|boards|episode-visuals|items)/[a-z0-9-]+[.]png|assets/maps/[a-z0-9_]+[.]webp', f['path'])) and not f.get('deferred',False) for f in files)
packed_count=sum(1 for p in (root.parent/"visuals/packed").rglob("*") if p.is_file())
print(f"Imagens Git: {normal_visuals + packed_count} instaladas via atualização; {sum(bool(f.get('deferred')) for f in files)} diferidas; {len(external['images'])} externas.")
print(f"OK: {len(quests)} missões únicas, {len(sources)} fontes, {len(paths)} arquivos íntegros ({total:,} bytes).")
print("Placas:", dict(Counter(q["board"] for q in quests)))
print("Evidência de mapa:", dict(Counter(q["mapEvidence"] for q in quests)))

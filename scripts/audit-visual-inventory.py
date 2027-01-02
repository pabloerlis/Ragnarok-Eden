#!/usr/bin/env python3
"""Create a metadata-only visual-gap inventory for the LATAM catalog.
Pass one or more already-owned private image packs. Never export image bytes.
"""
import argparse
import hashlib
import json
import re
from pathlib import Path
from collections import Counter

KEY = re.compile(r"^(npc|mob|item):[1-9][0-9]{0,8}$")
PRIORITIES = ("NPC/objeto", "Episódio 17.1", "Episódio 17.2", "Éden", "Episódio 16.1", "Outros episódios")

def instance_sprite_donor(npc_refs, r):
    """Resolve a verified scripted appearance without inventing a target ID."""
    if not isinstance(r,dict) or type(r.get("classId")) is not int or r["classId"]<1 or type(r.get("donorNpc")) is not int or r["donorNpc"]<1:
        return None
    if not isinstance(r.get("class"),str) or not re.fullmatch(r"JT_[A-Z0-9_]+",r["class"]):
        return None
    if not isinstance(r.get("map"),str) or not isinstance(r.get("scriptEvidence"),str):
        return None
    path=r"https://github\.com/rathena/rathena/blob/[0-9a-f]{40}/npc/re/"
    instance=re.fullmatch(r"\d+@[a-z0-9_]+",r["map"]) and re.fullmatch(path+r"instances/[A-Za-z0-9]+\.txt",r["scriptEvidence"])
    scripted=re.fullmatch(r"[a-z0-9_]+",r["map"]) and re.fullmatch(path+r"quests/quests_[0-9_]+\.txt",r["scriptEvidence"])
    if not (instance or scripted):
        return None
    source=f"https://render.ragnaplace.com/c/gateway-laro_job-{r['classId']}_action-0_enableShadow-false.png"
    return next((n for n in npc_refs.values() if n["id"]==r["donorNpc"] and n.get("url")==r.get("classEvidence") and n.get("image",{}).get("path")==f"assets/npcs/{n['id']}.png" and n.get("image",{}).get("source")==source),None)

def read_packs(paths):
    keys, metadata = set(), []
    for path in paths:
        raw = path.read_bytes()
        pack = json.loads(raw)
        if pack.get("schema") != 1 or not isinstance(pack.get("images"), list):
            raise ValueError(f"Pacote incompatível: {path.name}")
        current = set()
        for row in pack["images"]:
            key = row.get("key", "")
            if not KEY.fullmatch(key) or key in current:
                raise ValueError(f"Chave inválida/duplicada: {key}")
            current.add(key)
        metadata.append({"file":path.name,"sha256":hashlib.sha256(raw).hexdigest(),"keys":sorted(current)})
        keys.update(current)
    return keys, metadata

def inventory(q, episodes, owned, packs, commit, sprite_names, include_rows=False):
    all_rows, unresolved, visual_only = {}, [], []
    def add(kind, ident, name, url, context, local=False, instance=None, interaction=None):
        if kind=="npc" and ident is None and url is None and instance_sprite_donor(q["npcReferences"],instance):
            visual_only.append({"kind":kind,"name":name,"context":context,"instanceSprite":instance})
            return
        if not isinstance(ident, int) or isinstance(ident, bool) or ident <= 0:
            unresolved.append({"kind":kind,"name":name,"context":context, **({"interactionPoint":interaction} if interaction else {})})
            return
        key = f"{kind}:{ident}"
        if not KEY.fullmatch(key): raise ValueError(f"ID inválido: {key}")
        row = all_rows.setdefault(key, {"key":key,"kind":kind,"id":ident,"name":name,"names":[],"sources":[],"contexts":[],"coveredByPack":key in owned,"historicalLocal":False})
        if name not in row["names"]: row["names"].append(name)
        if url and url not in row["sources"]: row["sources"].append(url)
        if local: row["historicalLocal"] = True
        row["contexts"].append(context)
    for coord, v in q["npcReferences"].items():
        add("npc",v["id"],v["name"],v["url"],{"type":"npc-point","coord":coord},bool(v.get("image")))
    for board,v in q["boardReferences"].items():
        add("npc",v["id"],v["name"],v["url"],{"type":"board","board":board,"coord":v["coord"]},bool(v.get("image")))
    for name,v in q["monsterReferences"].items():
        add("mob",v["id"],name,v["url"],{"type":"eden-monster","name":name},name in sprite_names)
    for quest in q["quests"]:
        for item in quest.get("rewardItems",[]):
            ident=item["id"]
            local=any(ref["id"]==ident and bool(ref.get("image")) for ref in q.get("itemReferences",{}).values())
            add("item",ident,item["name"],f"https://ragnaplace.com/pt/ro/latam/item/{ident}",{"type":"daily-reward","board":quest["board"],"quest":quest["id"]},local)
        for code in quest["maps"] if quest["board"]=="130+" else []:
            for v in q.get("boardMapMonsters",{}).get(code,{}).get("entries",[]):
                add("mob",v["id"],v["name"],v["idSource"],{"type":"eden-monster","board":quest["board"],"quest":quest["id"],"map":code,"role":"board-map-monster"},bool(v.get("imagePath")))
        for v in quest.get("access",{}).get("visuals",[]):
            ref=q.get("itemReferences",{}).get(v["name"],{})
            local=bool(v.get("image")) or (v["kind"]=="mob" and v["name"] in sprite_names) or (v["kind"]=="item" and ref.get("id")==v["id"] and bool(ref.get("image")))
            add(v["kind"],v["id"],v["name"],v["url"],{"type":"eden-access","board":quest["board"],"quest":quest["id"]},local)
        access=quest.get("access",{})
        route_ids=access.get("routeIds",[])+([access["alternativeRoute"]] if access.get("alternativeRoute") else [])
        for rid in route_ids:
            for phase in q["accessRoutes"][rid]["phases"]:
                for step in phase["steps"]:
                    for v in step.get("visuals",[]):
                        # IDs already validated by the episode guide; no inference.
                        ref=q.get("itemReferences",{}).get(v["name"],{})
                        ident=v.get("id")
                        local=bool(v.get("image") or (ident and v["kind"]=="mob" and v["name"] in sprite_names) or (ident and v["kind"]=="item" and ref.get("id")==ident and ref.get("image")))
                        add(v["kind"],ident,v["name"],v.get("url"),{"type":"eden-access","board":quest["board"],"quest":quest["id"],"route":rid,"step":step["id"]},local,v.get("instanceSprite"),v.get("interactionPoint"))
        for obj in quest["objectives"]:
            if obj.get("mobIds"):
                for ident in obj["mobIds"]:
                    p=q["campaignMonsterProfiles"][str(ident)]
                    add("mob",ident,p["name"],p["source"],{"type":"daily-monster","board":quest["board"],"quest":quest["id"]})
                continue
            if obj["action"] in ("caçar","falar"): continue
            ref=q.get("itemReferences",{}).get(obj["target"],{})
            if ref:
                add("item",ref["id"],obj["target"],ref["url"],{"type":"eden-item","board":quest["board"],"quest":quest["id"]},bool(ref.get("image")))
    # Standalone access guides are not artificial Eden quests. Include exact
    # entity IDs and every registered NPC encountered on their own route.
    for access in q.get("standaloneAccesses", []):
        context={"type":"standalone-access","access":access["id"],"title":access["title"]}
        for v in access.get("visuals", []):
            refs={**q["monsterReferences"],**q.get("monsterProfiles",{})} if v["kind"]=="mob" else q.get("itemReferences",{})
            ref=refs.get(v["name"],{}) if v["kind"] in ("mob","item") else {}
            local=bool(v.get("image") or (ref.get("id")==v["id"] and (v["name"] in sprite_names if v["kind"]=="mob" else ref.get("image"))))
            if v["kind"]=="npc" and isinstance(v.get("mobSprite"),dict):
                donor=v["mobSprite"]
                local=local or (q["monsterReferences"].get(donor.get("name"),{}).get("id")==donor.get("id") and q.get("monsterProfiles",{}).get(donor.get("name"),{}).get("id")==donor.get("id") and donor.get("name") in sprite_names)
            add(v["kind"],v["id"],v["name"],v["url"],context,local)
        for code in access["maps"]:
            for v in q.get("illusionMapPopulations",{}).get(code,{}).get("entries",[]):
                local=any(ref["id"]==v["id"] and name in sprite_names for name,ref in q["monsterReferences"].items())
                add("mob",v["id"],v["name"],f"https://latamro.com/monstro/{v['id']}/",{**context,"map":code,"role":"population"},local)
            for b in q.get("illusionSpecialBosses",{}).get(code,[]):
                local=any(ref["id"]==b["id"] and name in sprite_names for name,ref in q["monsterReferences"].items())
                add("mob",b["id"],b["name"],f"https://latamro.com/monstro/{b['id']}/",{**context,"map":code,"role":"special-boss"},local)
                for item in [*b["drops"]["entries"],*b["drops"]["mvp"],*b["mapDrops"]["entries"]]:
                    ident=item["id"]
                    local=any(ref["id"]==ident and bool(ref.get("image")) for ref in q.get("itemReferences",{}).values())
                    add("item",ident,item["name"],f"https://ragnaplace.com/pt/ro/latam/item/{ident}",{**context,"map":code,"monster":b["id"],"role":"special-boss-drop"},local)
        coords=dict.fromkeys([access["navi"],*(c for step in access["steps"] for c in step["navi"])])
        if access.get("weekly"):
            weekly=access["weekly"]
            for field in ("coord","deliveryCoord"): coords[weekly[field]]=None
            for v in weekly["variants"]:
                item=v["reward"]
                add("item",item["id"],item["name"],f"https://ragnaplace.com/pt/ro/latam/item/{item['id']}",{**context,"role":"weekly-reward"})
        if access.get("agency"):
            agency=access["agency"]
            coords[agency["coord"]]=None
            if agency.get("alternateCoord"): coords[agency["alternateCoord"]]=None
            if agency["coord"] not in q["npcReferences"]:
                add("npc",None,agency["npc"],None,{**context,"coord":agency["coord"],"role":"agency"})
        for step in access["steps"]:
            for name in step.get("pendingNpcs",[]):
                add("npc",None,name,None,{**context,"step":step["label"],"coords":step["navi"]})
        for coord in coords:
            ref=q["npcReferences"].get(coord)
            if ref: add("npc",ref["id"],ref["name"],ref["url"],{**context,"coord":coord},bool(ref.get("image")))
    for monster_id, record in q.get("illusionMonsterDrops",{}).items():
        for group in ("entries","mvp"):
            for item in record[group]:
                ident=item["id"]
                local=any(ref["id"]==ident and bool(ref.get("image")) for ref in q.get("itemReferences",{}).values())
                add("item",ident,item["name"],f"https://ragnaplace.com/pt/ro/latam/item/{ident}",{"type":"illusion-drop","monster":int(monster_id),"role":"drop","group":group},local)
    for code, records in q.get("illusionMapDrops",{}).items():
        for monster_id, record in records.items():
            for item in record["entries"]:
                ident=item["id"]
                local=any(ref["id"]==ident and bool(ref.get("image")) for ref in q.get("itemReferences",{}).values())
                add("item",ident,item["name"],f"https://ragnaplace.com/pt/ro/latam/item/{ident}",{"type":"illusion-map-drop","monster":int(monster_id),"map":code,"role":"map-drop"},local)
    def visit(value, ep, path=()):
        if isinstance(value,list):
            for i,v in enumerate(value): visit(v,ep,path+(str(i),))
        elif isinstance(value,dict):
            for v in value.get("visuals",[]):
                # Mirror episodeVisuals: reuse exact-name historical sprites only
                # for entities with a confirmed ID; never infer a similar variant.
                local = bool(v.get("image") or (v.get("kind") == "mob" and v.get("id") and v.get("name") in sprite_names))
                add(v["kind"],v.get("id"),v["name"],v.get("url"),{"type":"episode","episode":ep["id"],"episodeTitle":ep["title"],"section":path[0] if path else "", "path":".".join(path),"card":value.get("id"),"title":value.get("title")},local,v.get("instanceSprite"),v.get("interactionPoint"))
            for k,v in value.items():
                if k not in ("visuals","sources"): visit(v,ep,path+(k,))
    for ep in episodes["episodes"]: visit(ep,ep)
    league=episodes.get("league")
    if league:
        context={"type":"league","episode":"liga","episodeTitle":"Liga dos Desbravadores"}
        coin=league["coin"]
        add("item",coin["itemId"],coin["name"],coin["source"],context)
        for npc in league["npcs"]:
            add("npc",None,npc["name"],None,context)
        for mission in league["missions"]:
            for t in mission["targets"]:
                add("mob",t.get("mobId"),t["name"],t.get("source"),{**context,"card":mission["id"],"title":mission["title"]})

    def category(row):
        c=row["contexts"]
        if any(x["type"]=="npc-point" for x in c): return PRIORITIES[0]
        if any(x.get("episode")=="17-1" for x in c): return PRIORITIES[1]
        if any(x.get("episode")=="17-2" for x in c): return PRIORITIES[2]
        if any(x["type"] in ("eden-monster","eden-item","eden-access","standalone-access") for x in c): return PRIORITIES[3]
        if any(x.get("episode")=="16-1" for x in c): return PRIORITIES[4]
        return PRIORITIES[5]
    rows=list(all_rows.values())
    missing=[]
    for r in rows:
        if r["historicalLocal"] or r["coveredByPack"]: continue
        missing.append({**r,"priority":category(r),"filename":r["key"].replace(":","-")+".png"})
    missing.sort(key=lambda r:(PRIORITIES.index(r["priority"]),r["name"].casefold(),r["key"]))
    def covered(row): return row["coveredByPack"] or row["historicalLocal"]
    ep_stats=[]
    for ep in [*episodes["episodes"], *([{"id":"liga"}] if league else [])]:
        subset=[r for r in rows if any(x.get("episode")==ep["id"] for x in r["contexts"])]
        ep_stats.append({"id":ep["id"],"identified":len(subset),"covered":sum(map(covered,subset)),"unresolved":sum(x["context"].get("episode")==ep["id"] for x in unresolved),"historical":[r["key"] for r in subset if r["historicalLocal"]]})
    stats={"npcPoints":len(q["npcReferences"]),"npcCovered":sum(("npc:"+str(v["id"])) in owned or bool(v.get("image")) for v in q["npcReferences"].values()),"boards":len(q["boardReferences"]),"boardCovered":sum(("npc:"+str(v["id"])) in owned or bool(v.get("image")) for v in q["boardReferences"].values()),"edenRefs":len(q["monsterReferences"]),"edenRefsCovered":sum(("mob:"+str(v["id"])) in owned or name in sprite_names for name,v in q["monsterReferences"].items()),"episodes":ep_stats,"unique":len(rows),"missingUnique":len(missing),"unresolved":len(unresolved),"instanceVisualOccurrences":len(visual_only)}
    return {"schema":1,"type":"eden-visual-inventory","catalogVersion":q["version"],"catalogCommit":commit,"baseline":{"packs":packs,"keys":sorted(owned)},"coverage":stats,"pendingByPriority":dict(Counter(r["priority"] for r in missing)),"pending":missing,"unresolved":unresolved,"instanceVisuals":visual_only,**({"identified":rows} if include_rows else {})}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--repo",type=Path,default=Path(__file__).resolve().parent.parent)
    p.add_argument("--pack",type=Path,action="append",default=[],help="JSON de imagens próprio; pode repetir (opcional)")
    p.add_argument("--commit",required=True)
    p.add_argument("--out",type=Path,required=True)
    p.add_argument("--helper",type=Path,help="Gera o HTML local a partir do template; nunca incorpora imagens")
    a=p.parse_args()
    keys,packs=read_packs(a.pack)
    sprite_text=(a.repo/"web/monster-sprites.js").read_text()
    sprites=json.loads(sprite_text[sprite_text.index("{"):sprite_text.rindex("}")+1])
    result=inventory(json.loads((a.repo/"web/quests.json").read_text()),json.loads((a.repo/"web/episodes.json").read_text()),keys,packs,a.commit,sprites)
    a.out.write_text(json.dumps(result,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    if a.helper:
        template=(a.repo/"scripts/visual-lot-helper.template.html").read_text(encoding="utf-8")
        if template.count("__INVENTORY__")!=1 or template.count("__VISUAL_VALIDATOR__")!=1: raise ValueError("Template inválido.")
        validator=(a.repo/"web/private-visuals.js").read_text(encoding="utf-8")
        if "</script" in validator.lower(): raise ValueError("Script incompatível com HTML inline.")
        embedded=json.dumps(result,ensure_ascii=False,separators=(",",":")).replace("<","\\u003c")
        a.helper.write_text(template.replace("__INVENTORY__",embedded).replace("__VISUAL_VALIDATOR__",validator),encoding="utf-8")
    print(json.dumps(result["coverage"],ensure_ascii=False))
    print(json.dumps(result["pendingByPriority"],ensure_ascii=False))
if __name__=="__main__": main()

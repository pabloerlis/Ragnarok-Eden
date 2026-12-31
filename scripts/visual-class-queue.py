#!/usr/bin/env python3
"""Consolidate verified class evidence for currently missing NPC rasters."""
import argparse
import json
import re
import runpy
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EVIDENCE = {
    "identidades-acessos-1.27.35.json": "npcs",
    "identidades-16-2-1.27.36.json": "npcs",
    "identidades-clana-1.27.37.json": "npcs",
    "identidades-instancias-1.27.38.json": "identities",
    "identidades-sjm-diarias-1.27.42.json": "records",
    "identidades-regionais-1.29.2.json": "npcClasses",
    "identidades-ilusao-tartaruga-1.30.9.json": "npcs",
    "aliases-ilusoes-1.30.14.json": "npcClasses",
    "aliases-ilusoes-1.30.15.json": "npcClasses",
}
def build(repo):
    plan, _ = runpy.run_path(str(repo/"scripts/visual-pipeline.py"))["inventory"](repo)
    catalog=json.loads((repo/"web/quests.json").read_text())
    evidence=defaultdict(lambda: defaultdict(list))
    old="fila-npc-por-classe-1.27.34.json"
    for group in json.loads((repo/"docs"/old).read_text())["classes"]:
        for e in group["entities"]:
            evidence[e["id"]][group["spriteId"]].append("docs/"+old)
    for f, key in EVIDENCE.items():
        for e in json.loads((repo/"docs"/f).read_text())[key]:
            if type(e.get("spriteId")) is int and e.get("kind","npc")=="npc":
                evidence[e["id"]][e["spriteId"]].append("docs/"+f)
    installed=defaultdict(set)
    for npc in catalog["npcReferences"].values():
        img=npc.get("image",{})
        m=re.search(r"/gateway-laro_job-(\d+)_",img.get("source",""))
        if m: installed[int(m.group(1))].add(img["path"])
    groups=defaultdict(list); unknown=[]; conflicts=[]
    pending=[r for r in plan["pending"] if r["kind"]=="npc"]
    for r in sorted(pending,key=lambda r:r["id"]):
        row={k:r[k] for k in ("id","name","sources","contexts")}
        classes=evidence[r["id"]]
        if len(classes)==1:
            cls=next(iter(classes));row["evidenceFiles"]=sorted(set(classes[cls]));groups[cls].append(row)
        elif classes: conflicts.append({**row,"classes":dict(classes)})
        else: unknown.append(row)
    return {"schema":1,"catalogVersion":catalog["version"],"note":"Classes confirmadas por evidências históricas; candidato local não é imagem instalada. Consultar as fontes antes de vincular.",
            "pendingNpcIds":len(pending),"identifiedNpcIds":sum(map(len,groups.values())),"distinctClasses":len(groups),
            "classes":[{"spriteId":c,"localCandidates":sorted(installed[c]),"entities":groups[c]} for c in sorted(groups)],
            "unknownClasses":unknown,"conflicts":conflicts}
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("--check",action="store_true");a=p.parse_args()
    target=ROOT/"docs/fila-atual-npc-por-classe.json";result=build(ROOT);payload=json.dumps(result,ensure_ascii=False,indent=2)+"\n"
    if a.check:
        if not target.exists() or target.read_text()!=payload:raise SystemExit("Fila de classes desatualizada.")
    else:target.write_text(payload)
    print(f"{result['identifiedNpcIds']}/{result['pendingNpcIds']} IDs em {result['distinctClasses']} classes; {sum(bool(c['localCandidates']) for c in result['classes'])} classes com candidato local.")
if __name__=="__main__":main()

#!/usr/bin/env python3
"""Derive shared Eden access routes from the existing episode guide."""
import json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def routes(episodes):
    result={}
    for ep in episodes["episodes"]:
        result[ep["id"]]={"title":ep["title"],"requirement":ep["requirement"],"phases":ep["main"]}
        if ep["id"]=="16-1":
            for p in ep["side"]:
                if p["id"] in ("ritual","prisao"):
                    result["16-1-"+p["id"]]={"title":p["title"],"requirement":"Banquete Real concluído.","phases":[p]}
    return result

def main():
    path=ROOT/"web/quests.json"
    data=json.loads(path.read_text())
    data["accessRoutes"]=routes(json.loads((ROOT/"web/episodes.json").read_text()))
    path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n")
if __name__=="__main__":main()

#!/usr/bin/env python3
"""Generate the current visual coverage handoff from actual repository files."""
import argparse
from collections import Counter
import json
from pathlib import Path
import runpy

ROOT = Path(__file__).resolve().parents[1]
KINDS = ("board", "npc", "mob", "item", "map")
LABELS = ("Placas", "NPC/objeto", "Monstros", "Itens", "Mapas")


def render(repo):
    plan, _ = runpy.run_path(str(repo / "scripts/visual-pipeline.py"))["inventory"](repo)
    c = plan["coverage"]
    q = json.loads((repo / "web/quests.json").read_text())
    m = json.loads((repo / "web/manifest.json").read_text())
    if m["catalogVersion"] != q["version"]:
        raise ValueError("Versão do manifesto divergente do catálogo.")
    asset_paths = runpy.run_path(str(repo / "scripts/pack-static-visuals.py"))["asset_paths"]
    physical = sum(len(asset_paths(repo, kind)) for kind in
                   ("mobs", "npcs", "boards", "items", "episode-visuals", "maps"))
    def entities(missions, *, by_name=False):
        result = {}
        for mission in missions:
            for e in mission["entities"]:
                key = (e["kind"], e["name"] if by_name else e["key"] or e["name"])
                if key not in result or e["status"] == "image":
                    result[key] = e
        return result.values()
    def counts(rows, kind):
        return Counter(e["status"] for e in rows if e["kind"] == kind)
    def cell(counter):
        return f"{counter['image']}/{sum(counter.values())}" if counter else "—"
    missions = [mission for board in plan["missionsByBoard"].values() for mission in board]
    all_rows = entities(missions + plan["standaloneAccesses"], by_name=True)
    direct,_ = runpy.run_path(str(repo/"scripts/visual-pipeline.py"))["inventory"](repo,include_access=False)

    pending = Counter(row["kind"] for row in plan["pending"])
    lines = [
        "# Status visual — gerado automaticamente",
        "",
        "> Não editar manualmente. Execute `python3 scripts/visual-status.py` após alterar o catálogo, as imagens ou a fila. Consulte [RETOMADA.md](RETOMADA.md) para a próxima ação.",
        "",
        f"- Catálogo: **{q['version']}** · **{len(q['quests'])}** missões.",
        f"- Placas: **{c['boardCovered']}/{c['boards']}**; pontos NPC/objeto cadastrados: **{c['npcCovered']}/{c['npcPoints']}**.",
        f"- Monstros nomeados em missões e acessos: **{cell(counts(all_rows, 'mob'))}**; itens: **{cell(counts(all_rows, 'item'))}**; mapas: **{cell(counts(all_rows, 'map'))}**.",
        f"- Arquivos raster locais/agrupados: **{physical}**; imagens por índice Git: **{c['gitIndexed']}**; bundle público: **{c['publicBundle']}**.",
        f"- Manifesto: **{len(m['files'])}/300** arquivos · **{sum(row['size'] for row in m['files']):,}** bytes / 32 MiB.",
        f"- Envelope: **{c['encryptedEnvelope']}**. Conteúdo privado sem chave não é contabilizado.",
        "",
        "## Prioridade: somente entidades diretas das placas",
        "",
        "Entidades diretas das missões, sem pré-requisitos de mapa: placas, NPCs/objetos, alvos, itens e mapas de caça/entrega. Imagens disponíveis / total distinto; fontes de drop são referências complementares. A placa 130+ inclui os IDs da população documentada dos 35 mapas, não somente os objetivos nomeados.",
        "",
        "| Grupo | Missões | " + " | ".join(LABELS) + " | Sem ID numérico |",
        "|---|---:|" + "---:|" * (len(KINDS) + 1),
    ]
    for board,batch in direct["missionsByBoard"].items():
        if board in ("SJM","Diárias","Semanais"):continue
        rows=entities(batch)
        cells=[cell(counts(rows,kind)) for kind in KINDS]
        lines.append("| "+" | ".join([board,str(len(batch)),*cells,str(sum(e["status"]=="identity" or (e["key"] or "").startswith("object:") for e in rows))])+" |")
    lines.extend(["","## Cobertura geral (inclui acessos, etapa posterior)","",
                  "Imagens disponíveis / total distinto. Inclui cadeias de acesso e grupos complementares; pontos sem ID podem ser portais. Links e imagens privadas não verificadas não contam.","",
                  "| Grupo | Missões | "+" | ".join(LABELS)+" | Sem ID numérico |","|---|---:|"+"---:|"*(len(KINDS)+1)])
    for board, batch in plan["missionsByBoard"].items():
        rows = entities(batch)
        cells = [cell(counts(rows, kind)) for kind in KINDS]
        unknown = sum(e["status"] == "identity" or (e["key"] or "").startswith("object:") for e in rows)
        lines.append("| " + " | ".join([board, str(len(batch)), *cells, str(unknown)]) + " |")
    lines.extend([
        "", "## Fila de IDs estruturados", "",
        f"- **{len(plan['pending'])}** IDs distintos sem imagem: " +
        ", ".join(f"{name}: {pending.get(kind, 0)}" for kind, name in zip(KINDS[1:4], LABELS[1:4])) + ".",
        f"- Objetos regionais sem ID numérico: **{len(plan['objectPending'])}/{len(plan['objectTargets'])}** ainda sem imagem. Chaves locais documentadas, não IDs do jogo. Contam em NPC/objeto do recorte direto.",
        f"- **{len(plan['mapPending'])}** mapas sem imagem (códigos exatos), incluindo acessos independentes. Aparecem em mapPending; o recorte directPending só contém mapas das placas.",
        f"- Ocorrências com imagem por classe de NPC/objeto scriptado, sem ID LATAM de navegação: **{c.get('instanceVisualOccurrences',0)}** (separadas da contagem de IDs).",
        f"- Destas ocorrências sem imagem, **{sum(bool(r.get('interactionPoint')) for r in plan['unresolved'])}** são pontos de interação sem sprite próprio documentados; continuam sem captura de cenário.",
        f"- Itens Éden sem identidade: {c['unresolvedQuestItemNames']}; ocorrências ainda sem ID e sem imagem (episódios e rotas): {c['unresolved']}.",
        "", "## Episódios e acessos", "", "| Episódio | IDs com imagem / identificados | Ocorrências sem ID e sem imagem |",
        "|---|---:|---:|",
    ])
    for episode in c["episodes"]:
        lines.append(f"| {episode['id']} | {episode['covered']}/{episode['identified']} | {episode['unresolved']} |")
    lines.extend(["","## Acessos independentes","","| Acesso | NPC/objeto | Monstros | Itens | Mapas | Ocorrências sem ID |","|---|---:|---:|---:|---:|---:|"])
    for a in plan["standaloneAccesses"]:
        lines.append("| "+" | ".join([a["name"],*(cell(counts(a["entities"],kind)) for kind in KINDS[1:]),str(len(a["unresolved"]))])+" |")
    populations=q.get("illusionMapPopulations",{})
    if populations:
        population_rows=[r for r in plan["identified"] if any(x.get("role")=="population" for x in r["contexts"])]
        covered=sum(r["historicalLocal"] or r["coveredByPack"] for r in population_rows)
        combat_profiles={p["id"]:p for p in [*q["monsterProfiles"].values(),*q["campaignMonsterProfiles"].values()]}
        profile_ids=set(combat_profiles)
        population_ids={v["id"] for pop in populations.values() for v in pop["entries"]}
        combat_covered=len(population_ids & profile_ids)
        skill_covered=sum(bool(combat_profiles[i].get("skills")) for i in population_ids & profile_ids)
        skills_unpublished=sum(combat_profiles[i].get("skillsStatus")=="unpublished" for i in population_ids & profile_ids)
        reward_covered=sum(all(isinstance(combat_profiles[i].get(f),int) for f in ("expBase","expJob")) and bool(combat_profiles[i].get("classification")) for i in population_ids & profile_ids)
        spawn_rows=sum(bool(v.get("groups")) for p in populations.values() for v in p["entries"])
        lines.extend(["", "## População documentada das Ilusões", "",
                      f"- {len(populations)} mapas; {sum(len(p['entries']) for p in populations.values())} registros de população, {spawn_rows} com grupos de respawn; {covered}/{len(population_rows)} IDs distintos com imagem. {combat_covered}/{len(population_ids)} IDs com ficha de combate; {reward_covered}/{len(population_ids)} com EXP base, EXP classe e classificação; {skill_covered} com habilidades registradas e {skills_unpublished} sem publicação de habilidades. A fila inclui os novos IDs sem imagem. Quantidades cadastradas, não população em tempo real ou meta de caçada."])
    drops=q.get("illusionMonsterDrops",{})
    if drops:
        drop_rows=[r for r in plan["identified"] if any(x.get("role")=="drop" for x in r["contexts"])]
        drop_covered=sum(r["historicalLocal"] or r["coveredByPack"] for r in drop_rows)
        lines.extend(["","## Drops individuais das Ilusões","",
                      f"- {len(drops)}/{len(population_ids)} monstros pesquisados; {sum(len(r['entries']) for r in drops.values())} registros normais, {sum(len(r['mvp']) for r in drops.values())} MVP; {drop_covered}/{len(drop_rows)} IDs distintos de item com imagem. Os itens faltantes entram na fila de IDs estruturados, sem alterar o recorte direto das placas. Drops específicos de mapa são contabilizados separadamente."])
    map_drops=q.get("illusionMapDrops",{})
    if map_drops:
        map_drop_rows=[r for r in plan["identified"] if any(x.get("role")=="map-drop" for x in r["contexts"])]
        map_drop_covered=sum(r["historicalLocal"] or r["coveredByPack"] for r in map_drop_rows)
        lines.extend(["","## Drops adicionais de mapa","",
                      f"- {len(map_drops)}/{len(populations)} mapas, {sum(len(r) for r in map_drops.values())}/{sum(len(p['entries']) for p in populations.values())} pares monstro/mapa pesquisados ({sum(r.get('status')=='notPublished' for rs in map_drops.values() for r in rs.values())} sem publicação); {sum(len(r['entries']) for rs in map_drops.values() for r in rs.values())} combinações de item; {map_drop_covered}/{len(map_drop_rows)} IDs distintos com raster. Taxas alternativas não somadas. {len(q.get('illusionMapDropUnmatched',[]))} linhas de divergência com a população excluídas da busca."])
    bosses=[b for rows in q.get("illusionSpecialBosses",{}).values() for b in rows]
    if bosses:
        lines.extend(["","## Encontros especiais das Ilusões","",
                      f"- {len(bosses)} encontros fora da população regular, {sum(len(b['drops']['entries']) for b in bosses)} drops normais, {sum(len(b['drops']['mvp']) for b in bosses)} recompensas MVP, {sum(len(b['mapDrops']['entries']) for b in bosses)} combinações adicionais. Condições comunitárias sem confirmação no Nidhogg; não entram nas médias. IDs e itens incluídos na fila."])
    baseline = repo / "docs/inventario-visual-lote-02.json"
    if baseline.is_file():
        keys = set(json.loads(baseline.read_text())["baseline"]["keys"])
        candidates = Counter(r["kind"] for r in plan["pending"] if r["key"] in keys)
        lines.extend(["", "## Acervo pessoal conhecido (metadados)", "",
                      f"- {sum(candidates.values())} IDs da fila coincidem com o inventário do acervo anterior: " +
                      ", ".join(f"{k}: {v}" for k, v in sorted(candidates.items())) +
                      ". Candidatos, não imagens instaladas. Nenhum dado privado é incluído neste relatório."])
    lines.extend(["", "## Fila detalhada", "",
                  "Regere localmente com `python3 scripts/visual-pipeline.py plan --direct --board '1–39' --next 30` (substitua a placa). O JSON `.visual-cache/queue.json` contém `missionsByBoard`, `pending` e `unresolved`. Não é necessário reconstruir a lista pelo chat.", ""])
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo", type=Path, default=ROOT)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    target = args.repo / "docs/STATUS_VISUAL.md"
    expected = render(args.repo.resolve())
    if args.check:
        if not target.is_file() or target.read_text() != expected:
            parser.exit(1, "STATUS_VISUAL.md desatualizado; execute python3 scripts/visual-status.py\n")
        print("Status visual atualizado.")
    else:
        target.write_text(expected, encoding="utf-8")
        print(f"Gerado: {target}")


if __name__ == "__main__":
    main()

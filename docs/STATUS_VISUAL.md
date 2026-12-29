# Status visual — gerado automaticamente

> Não editar manualmente. Execute `python3 scripts/visual-status.py` após alterar o catálogo, as imagens ou a fila. Consulte [RETOMADA.md](RETOMADA.md) para a próxima ação.

- Catálogo: **1.27.18** · **343** missões.
- Placas: **7/7**; pontos NPC/objeto cadastrados: **150/311**.
- Monstros nomeados em missões e acessos: **314/365**; itens: **43/77**; mapas: **245/245**.
- Arquivos raster locais/agrupados: **726**; imagens por índice Git: **0**; bundle público: **0**.
- Manifesto: **254/300** arquivos · **5,705,080** bytes / 32 MiB.
- Envelope: **empty**. Conteúdo privado sem chave não é contabilizado.

## Prioridade: somente entidades diretas das placas

Entidades diretas das missões, sem pré-requisitos de mapa: placas, NPCs/objetos, alvos, itens e mapas de caça/entrega. Imagens disponíveis / total distinto; fontes de drop e exemplos de mapa são referências complementares.

| Grupo | Missões | Placas | NPC/objeto | Monstros | Itens | Mapas | Sem ID |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1–39 | 12 | 1/1 | 7/11 | 14/14 | 3/3 | 11/11 | 0 |
| 40–69 | 34 | 1/1 | 38/52 | 53/53 | 15/15 | 30/30 | 3 |
| 70–99 | 47 | 1/1 | 1/24 | 62/62 | 2/2 | 41/41 | 3 |
| 100–110 | 40 | 1/1 | 1/14 | 42/42 | 7/7 | 24/24 | 3 |
| 120–140 | 44 | 1/1 | 1/10 | 53/53 | — | 25/25 | 3 |
| 130+ | 33 | 1/1 | — | 14/14 | — | 35/35 | 0 |
| Entrega | 20 | — | 1/1 | — | 20/20 | 1/1 | 0 |
| Especiais | 74 | 1/1 | 1/1 | 74/74 | — | 72/72 | 0 |

## Cobertura geral (inclui acessos, etapa posterior)

Imagens disponíveis / total distinto. Inclui cadeias de acesso e grupos complementares; pontos sem ID podem ser portais. Links e imagens privadas não verificadas não contam.

| Grupo | Missões | Placas | NPC/objeto | Monstros | Itens | Mapas | Sem ID |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1–39 | 12 | 1/1 | 7/11 | 14/14 | 3/3 | 11/11 | 0 |
| 40–69 | 34 | 1/1 | 38/53 | 53/53 | 15/15 | 31/31 | 3 |
| 70–99 | 47 | 1/1 | 2/47 | 66/67 | 2/20 | 54/54 | 13 |
| 100–110 | 40 | 1/1 | 3/30 | 42/43 | 7/10 | 37/37 | 27 |
| 120–140 | 44 | 1/1 | 3/26 | 53/54 | 0/3 | 44/44 | 35 |
| 130+ | 33 | 1/1 | 79/149 | 14/32 | 0/17 | 78/78 | 113 |
| Entrega | 20 | — | 1/1 | — | 20/20 | 1/1 | 0 |
| Especiais | 74 | 1/1 | 3/18 | 74/75 | 0/3 | 89/89 | 31 |
| SJM | 22 | — | 0/22 | — | — | 23/23 | 23 |
| Diárias | 17 | — | 0/9 | 3/34 | — | 6/6 | 8 |

## Fila de IDs estruturados

- **495** IDs distintos sem imagem: NPC/objeto: 177, Monstros: 97, Itens: 221.
- **0** mapas diretos sem imagem (códigos exatos); aparecem em mapPending e no recorte directPending. Referências sem ID estão na tabela por grupo.
- Itens Éden sem identidade: 0; ocorrências sem identidade nos episódios: 772.

## Episódios e acessos

| Episódio | IDs com imagem / identificados | Ocorrências sem ID |
|---|---:|---:|
| 17-1 | 1/29 | 4 |
| 17-2 | 0/51 | 0 |
| 16-1 | 1/106 | 6 |
| 16-2 | 27/165 | 46 |
| novo-mundo | 0/2 | 1 |
| outra-dimensao | 2/8 | 10 |

## Acervo pessoal conhecido (metadados)

- 60 IDs da fila coincidem com o inventário do acervo anterior: item: 36, mob: 24. Candidatos, não imagens instaladas. Nenhum dado privado é incluído neste relatório.

## Fila detalhada

Regere localmente com `python3 scripts/visual-pipeline.py plan --direct --board '1–39' --next 30` (substitua a placa). O JSON `.visual-cache/queue.json` contém `missionsByBoard`, `pending` e `unresolved`. Não é necessário reconstruir a lista pelo chat.

# Status visual — gerado automaticamente

> Não editar manualmente. Execute `python3 scripts/visual-status.py` após alterar o catálogo, as imagens ou a fila. Consulte [RETOMADA.md](RETOMADA.md) para a próxima ação.

- Catálogo: **1.29.2** · **343** missões.
- Placas: **7/7**; pontos NPC/objeto cadastrados: **324/388**.
- Monstros nomeados em missões e acessos: **364/365**; itens: **77/77**; mapas: **245/245**.
- Arquivos raster locais/agrupados: **1158**; imagens por índice Git: **0**; bundle público: **0**.
- Manifesto: **256/300** arquivos · **9,850,659** bytes / 32 MiB.
- Envelope: **empty**. Conteúdo privado sem chave não é contabilizado.

## Prioridade: somente entidades diretas das placas

Entidades diretas das missões, sem pré-requisitos de mapa: placas, NPCs/objetos, alvos, itens e mapas de caça/entrega. Imagens disponíveis / total distinto; fontes de drop e exemplos de mapa são referências complementares.

| Grupo | Missões | Placas | NPC/objeto | Monstros | Itens | Mapas | Sem ID numérico |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1–39 | 12 | 1/1 | 11/11 | 14/14 | 3/3 | 11/11 | 0 |
| 40–69 | 34 | 1/1 | 49/52 | 53/53 | 15/15 | 30/30 | 3 |
| 70–99 | 47 | 1/1 | 24/24 | 62/62 | 2/2 | 41/41 | 0 |
| 100–110 | 40 | 1/1 | 14/14 | 42/42 | 7/7 | 24/24 | 0 |
| 120–140 | 44 | 1/1 | 10/10 | 53/53 | — | 25/25 | 0 |
| 130+ | 33 | 1/1 | — | 14/14 | — | 35/35 | 0 |
| Entrega | 20 | — | 1/1 | — | 20/20 | 1/1 | 0 |
| Especiais | 74 | 1/1 | 1/1 | 74/74 | — | 72/72 | 0 |

## Cobertura geral (inclui acessos, etapa posterior)

Imagens disponíveis / total distinto. Inclui cadeias de acesso e grupos complementares; pontos sem ID podem ser portais. Links e imagens privadas não verificadas não contam.

| Grupo | Missões | Placas | NPC/objeto | Monstros | Itens | Mapas | Sem ID numérico |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1–39 | 12 | 1/1 | 11/11 | 14/14 | 3/3 | 11/11 | 0 |
| 40–69 | 34 | 1/1 | 50/53 | 53/53 | 15/15 | 31/31 | 3 |
| 70–99 | 47 | 1/1 | 31/47 | 67/67 | 20/20 | 54/54 | 10 |
| 100–110 | 40 | 1/1 | 23/30 | 42/43 | 10/10 | 37/37 | 7 |
| 120–140 | 44 | 1/1 | 19/26 | 53/54 | 3/3 | 44/44 | 15 |
| 130+ | 33 | 1/1 | 128/154 | 31/32 | 17/17 | 78/78 | 79 |
| Entrega | 20 | — | 1/1 | — | 20/20 | 1/1 | 0 |
| Especiais | 74 | 1/1 | 11/18 | 74/75 | 3/3 | 89/89 | 14 |
| SJM | 22 | — | 11/22 | — | — | 23/23 | 1 |
| Diárias | 17 | — | 5/9 | 34/34 | — | 6/6 | 1 |

## Fila de IDs estruturados

- **83** IDs distintos sem imagem: NPC/objeto: 78, Monstros: 2, Itens: 3.
- Objetos regionais sem ID numérico: **3/3** ainda sem imagem. Chaves locais documentadas, não IDs do jogo. Contam em NPC/objeto do recorte direto.
- **0** mapas diretos sem imagem (códigos exatos); aparecem em mapPending e no recorte directPending. Referências sem ID estão na tabela por grupo.
- Ocorrências com imagem por classe de NPC/objeto scriptado, sem ID LATAM de navegação: **66** (separadas da contagem de IDs).
- Destas ocorrências sem imagem, **16** são pontos de interação sem sprite próprio documentados; continuam sem captura de cenário.
- Itens Éden sem identidade: 0; ocorrências ainda sem ID e sem imagem (episódios e rotas): 89.

## Episódios e acessos

| Episódio | IDs com imagem / identificados | Ocorrências sem ID e sem imagem |
|---|---:|---:|
| 17-1 | 30/32 | 2 |
| 17-2 | 51/51 | 0 |
| 16-1 | 100/107 | 4 |
| 16-2 | 167/194 | 13 |
| novo-mundo | 3/3 | 0 |
| outra-dimensao | 9/17 | 0 |

## Acervo pessoal conhecido (metadados)

- 0 IDs da fila coincidem com o inventário do acervo anterior: . Candidatos, não imagens instaladas. Nenhum dado privado é incluído neste relatório.

## Fila detalhada

Regere localmente com `python3 scripts/visual-pipeline.py plan --direct --board '1–39' --next 30` (substitua a placa). O JSON `.visual-cache/queue.json` contém `missionsByBoard`, `pending` e `unresolved`. Não é necessário reconstruir a lista pelo chat.

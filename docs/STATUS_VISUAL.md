# Status visual — gerado automaticamente

> Não editar manualmente. Execute `python3 scripts/visual-status.py` após alterar o catálogo, as imagens ou a fila. Consulte [RETOMADA.md](RETOMADA.md) para a próxima ação.

- Catálogo: **1.27.13** · **343** missões.
- Placas: **7/7**; pontos NPC/objeto cadastrados: **109/295**.
- Monstros nomeados em missões e acessos: **178/365**; itens: **5/77**; mapas: **11/245**.
- Arquivos raster locais/agrupados: **274**; imagens por índice Git: **0**; bundle público: **0**.
- Manifesto: **225/300** arquivos · **3,633,136** bytes / 32 MiB.
- Envelope: **empty**. Conteúdo privado sem chave não é contabilizado.

## Cobertura por placa/grupo

Cada célula corresponde a imagens disponíveis / entidades distintas no grupo. NPCs incluem rótulos regionais sem ID e os pontos de acesso com identidade cadastrada; monstros, itens e mapas incluem as cadeias de acesso estruturadas; um mesmo sprite pode atender mais de um ponto. Sem ID inclui também pontos de acesso ainda não identificados, que podem ser portais. Links, fixtures e imagens privadas não verificadas não contam. Estes números não comprovam download no Android.

| Grupo | Missões | Placas | NPC/objeto | Monstros | Itens | Mapas | Sem ID |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1–39 | 12 | 1/1 | 1/11 | 14/14 | 3/3 | 11/11 | 0 |
| 40–69 | 34 | 1/1 | 1/53 | 38/53 | 2/15 | 1/31 | 3 |
| 70–99 | 47 | 1/1 | 1/47 | 49/67 | 0/20 | 0/54 | 13 |
| 100–110 | 40 | 1/1 | 3/30 | 26/43 | 0/10 | 0/37 | 37 |
| 120–140 | 44 | 1/1 | 3/26 | 37/54 | 0/3 | 0/44 | 42 |
| 130+ | 33 | 1/1 | 79/149 | 14/32 | 0/17 | 0/78 | 113 |
| Entrega | 20 | — | 1/1 | — | 3/20 | 0/1 | 0 |
| Especiais | 74 | 1/1 | 3/18 | 2/75 | 0/3 | 4/89 | 31 |
| SJM | 22 | — | 0/22 | — | — | 0/23 | 23 |
| Diárias | 17 | — | 0/9 | 3/34 | — | 0/6 | 8 |

## Fila de IDs estruturados

- **694** IDs distintos sem imagem: NPC/objeto: 202, Monstros: 233, Itens: 259.
- Mapas e referências sem ID estão na tabela por grupo, não no total de IDs numéricos.
- Itens Éden sem identidade: 0; ocorrências sem identidade nos episódios: 772.

## Episódios e acessos

| Episódio | IDs com imagem / identificados | Ocorrências sem ID |
|---|---:|---:|
| 17-1 | 1/29 | 4 |
| 17-2 | 0/51 | 0 |
| 16-1 | 1/106 | 6 |
| 16-2 | 26/165 | 46 |
| novo-mundo | 0/2 | 1 |
| outra-dimensao | 2/8 | 10 |

## Acervo pessoal conhecido (metadados)

- 60 IDs da fila coincidem com o inventário do acervo anterior: item: 36, mob: 24. Candidatos, não imagens instaladas. Nenhum dado privado é incluído neste relatório.

## Fila detalhada

Regere localmente com `python3 scripts/visual-pipeline.py plan --board '1–39' --next 30` (substitua a placa). O JSON `.visual-cache/queue.json` contém `missionsByBoard`, `pending` e `unresolved`. Não é necessário reconstruir a lista pelo chat.

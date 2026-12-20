# Auditoria: missões especiais, entregas e acesso a mapas
**Data:** 20/12/2026 — Ragnarok Online LATAM / Nidhogg.

## Escopo

- 74 caçadas especiais e 20 entregas ao Estoquista (94 registros, 100% deste subconjunto).
- Conferência da tabela de níveis, nomes e EXP de caçadas: 74/74 registros correspondem à tabela comunitária bROWiki LATAM, revisão indicada 17/10/2026, antes de aplicar ajustes de mapa. A única divergência de mapa já presente no app era Pesadelo Sombrio Feroz (`mag_dun02`), confirmada pelo banco LATAM atual em vez do mapa histórico `mag_dun01`.
- Conferência de presença do campeão nos mapas: 72/74, com links registrados individualmente em `special.json`. A base LATAM RO Database aponta coleta do cliente/spawn do patch de 11/12/2026 (consultas atuais, algumas páginas de índices mais antigas); RagnaPlace LATAM também confirma Rochoso Ágil e Roween Brutal.
- 20/20 itens de entrega confirmados pelo ID e nome em banco LATAM. Os valores de EXP, a entrega de 30 unidades ao Estoquista e a repetição horária permanecem referência comunitária; não houve acesso direto ao NPC do Nidhogg.
- 55 códigos de mapa receberam requisitos ou orientação de acesso em `access.json` (mistura de notas oficiais e guias comunitários, identificados nas fontes). 23 registros especiais receberam atualização de acesso, incluindo 2 rotas não confirmadas, cuja sugestão foi retirada.
- 72 rótulos de mapa foram obtidos nas páginas de mapas e spawns, em português. Em caso de divergência, o código de mapa deve permanecer a referência inequívoca; rótulos de cliente podem não coincidir com nomes históricos.

## Correções de mapa relevantes

| Caçada | Antes | Depois, com evidência |
|---|---|---|
| Salgueiro Ancião Ágil | pay_fild10 | **prt_fild10** — Arredores de Prontera (10), 3 exemplares registrados; [monstro LATAM](https://latamro.com/monstro/2839/) |
| Pesadelo Sombrio Feroz | mag_dun02 | Mantido **mag_dun02**, 2 exemplares registrados; [mapa LATAM](https://latamro.com/mapa/mag_dun02/) |
| Conforto Fugaz | tha_t09 | **Sem mapa atual confirmado**. O mapa histórico indica monstros novos; [monstro LATAM sem spawn](https://latamro.com/monstro/2650/) |
| Observação Alfa | tha_t12 | **Sem mapa atual confirmado**. [Monstro LATAM sem spawn](https://latamro.com/monstro/2726/) |

A [nota oficial de 28/04/2026](https://ro.gnjoyamericas.com/pt/news/notice/321) confirma a reforma da Torre de Thanatos, incluindo a mudança dos requisitos de acesso: 7º e 8º pisos a partir de 95, 9º e acima somente 180+; a população de monstros dos pisos altos foi substituída. O banco de dados de dezembro lista criaturas acima de nível 200 em [tha_t09](https://latamro.com/mapa/tha_t09/) e [tha_t12](https://latamro.com/mapa/tha_t12/). RagnaPlace ainda possui dados antigos de Conforto Fugaz em 4º/9º e de Observação Alfa em 5º/12º, porém as páginas do cliente LATAM atuais não confirmam spawn desses campeões em nenhuma localização. Não se deve afirmar que as missões foram desativadas, apenas que o mapa e disponibilidade de cumprimento não foram confirmados; os IDs históricos continuam no catálogo. A wiki indicada é posterior à reforma mas mantém referências anteriores.

## Acessos e versões

- [03/02/2026](https://ro.gnjoyamericas.com/pt/news/notice/259): confirma atalhos condicionados dos solicitantes Taíssa, Eduardo, Laura, Lígia e Mingmin; não implica acesso incondicional a todo mapa nem que aceitar somente a caçada especial abra o atalho.
- [28/04/2026](https://ro.gnjoyamericas.com/pt/news/notice/321): atualiza contrato, acesso à torre e elevadores. Aplicar esta fonte em preferência a coordenadas pré-reforma.
- [Abril/2026](https://ro.gnjoyamericas.com/pt/news/notice/308): entradas e níveis mínimos do Lago do Abismo 4 (190), Mina de Einbech 3 (180), Antigo Templo de Odin (180).
- [01/09/2026](https://ro.gnjoyamericas.com/pt/news/notice/408): liberação permanente de **Portal do Abismo / Hall of Abyss**, ligado a calabouços de castelos. Não confundir com **Lago do Abismo**, a caverna dos dragões em Hugel, de códigos abyss_01–04.
- [30/09/2026](https://ro.gnjoyamericas.com/pt/news/notice/435): reforma das antigas missões de recebimento de equipamentos do Éden. As 20 entregas deste catálogo são de **itens** ao Estoquista e não de obtenção de equipamento. Não foram suprimidas automaticamente.

A lista `access.json` também referencia os guias LATAM de Scaraba, Kamidal, Brasilis, Juperos, Círculo de Fogo, Ilha da Tartaruga, Novo Mundo, Ayothaya, Amatsu, Moscóvia e Lago do Abismo. Esses guias descrevem as rotas de história/tradicionais; atalhos, requisitos especiais, eventos e estado de desbloqueio de cada personagem podem alterar o caminho adequado.

## Limites

- As contagens de spawn consultadas não são a quantidade de abates exigida pela missão. Mantido `count: null` nas 74 especiais, em vez de assumir 1 monstro com base em versões privadas ou estrangeiras.
- As 74 caçadas são o conjunto da tabela pública de referência, não prova de que todas estejam ainda ativas no NPC do servidor Nidhogg. Duas possuem aviso explícito de ausência de spawn registrado. A EXP do monstro no database não é a recompensa da missão: não substituir os valores por XP da criatura.
- O mapa do Estoquista (`moc_para01`) é local de entrega, não drop. Cada entrega agora inclui link do item no database LATAM; os locais de farm dependem dos monstros que derrubam os itens e do nível do personagem.
- Rótulo de mapa, criatura e acesso foram checados em bases LATAM, mas não houve teste em cliente conectado nem verificação oficial individual de recompensas e quantidades. A fonte específica de cada ficha é rastreável.

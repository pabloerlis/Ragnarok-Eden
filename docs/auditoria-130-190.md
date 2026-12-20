# Auditoria de dados — Quadro avançado 130–190

**Data:** 20/12/2026 · **Escopo:** Ragnarok Online LATAM/Nidhogg.

## Método e cobertura

- 33/33 nomes das missões cotejados com os registros pares de 19000 a 19064 da localização português LATAM no Divine Pride (texto do cliente). Esse banco é independente, não uma publicação oficial da Gravity. Os nomes coincidem com o catálogo anterior.
- 33/33 quantidades, faixas, moedas e EXP cotejadas com a tabela comunitária do Éden em RagnaPlace/bROWiki; não houve divergência na transcrição. O anúncio oficial de setembro confirma a existência das faixas de dez níveis 130–190, mas não enumera contadores, XP ou moeda por missão. Por isso não é possível prometer confirmação oficial individual desses valores.
- 35 códigos de mapa efetivamente recomendados revisados usando mapas, monstros e spawns publicados por LatamRO DB, RagnaPlace LATAM/laRO PT, Varmunt DB e textos de quest do cliente. A base LatamRO informa que os dados de diversas páginas são extraídos do cliente do patch de 11/12/2026, com conferência de 15/12; outras páginas trazem datas anteriores. Os exemplos de monstros ficam separados das metas da missão.
- 33/33 acessos revistos por fonte comunitária, guia do respectivo episódio ou anúncio oficial. Foram acrescentadas coordenadas com formato `mapa x/y` quando a fonte indicou o local.
- Sem teste presencial no servidor. As instruções de acesso de fontes comunitárias podem diferir de atalhos, eventos ou ajustes recentes. Nos mapas cuja fonte não lista a quest, isso não é evidência de entrada irrestrita.

## Correções de maior impacto

| Missão | Antes | Correção e fundamento |
|---|---|---|
| Torre Distorcida I | c_tower1_ e c_tower2_ sugeridos | Apenas c_tower2_: texto LATAM da quest 19028 identifica o 2º andar e o DB LATAM confirma Neo Punk e Marca-Tempo nesse mapa. |
| Torre Distorcida II | c_tower3_ sugerido | c_tower3_ confirmado pelo patch oficial de 03/02/2026, que nomeia o Despertador nesse mapa; localização da quest 19032 também coincide. |
| Cidade de Verus | verus02 e verus01; não incluía o Robô Explorador comum | verus03 para o Robô Explorador (3156); verus02 para o Turbo (3249). Dados recentes do LatamRO mostram que o normal só aparece em verus03; não confirmam o spawn do Turbo em verus03 indicado no RagnaPlace. Turbo também em verus01, alternativa descrita no acesso. |
| Campo Florescente | Garoto Sonhador sem instrução | A placa comunitária cita Garoto Sonhador, mas a missão de cadastro começa *dentro* de ecl_fild01; o acesso físico ao campo não pode ser inferido como bloqueado. |
| Sauna/Corredor | Legado do Sábio genérico | Guias apontam as duas missões auxiliares específicas, Mistério na Sauna e Silêncio na Biblioteca, após a cadeia do episódio. |
| Estação de Esgoto/Usina Mágica I | Legado do Sábio genérico | A manutenção de março confirma a abertura progressiva via Lukie, na 1ª e 2ª etapas do episódio 17.2. |
| Prisão de Prontera | Patrulha Prisional sem coord. | Ellond Lawrence na carceragem, após Banquete Real (fonte comunitária). |
| Prontera Destruída | Ritual de Coroação sem coord. | Camareiro Belle, após Banquete Real; guia comunitário aponta Salão de Ymir e Mago Nillem. |
| Armazém Tártaro II | Segredo no Armazém sem coord. | Iniciar com Sibila no andar 1; as chaves da missão permitem entrar no andar 2. |
| Profundezas da Mina | Acesso desconhecido | Anúncio oficial: entrada em ein_dun02 16/250, nível 180+. |
| Passado do Templo | Acesso desconhecido | Anúncio oficial: entrada em odin_tem03 275/237, nível 180+, embora a placa seja 190+. |
| Profundezas do Lago | Acesso desconhecido | Anúncio oficial: entrada em abyss_03 91/110, nível 190+. |
| Mapas de caça por área | Nome genérico da missão reaproveitado como mapa | Nomes e andares revisados (Ninho do Dragão 2/3, Rudus 2/3, etc.); exemplos distintos das metas de abater qualquer monstro elegível. |

## Fontes primárias consultadas

- [Reestruturação do Éden — 30/09/2026](https://ro.gnjoyamericas.com/pt/news/notice/435)
- [Missões avançadas e Despertador — 03/02/2026](https://ro.gnjoyamericas.com/pt/news/notice/259)
- [Episódio 17.1 — 20/01/2026](https://ro.gnjoyamericas.com/pt/news/notice/242)
- [Episódio 17.2 e entradas dos três mapas novos — 31/03/2026](https://ro.gnjoyamericas.com/pt/news/notice/308)
- [Episódio 18 — 25/06/2026](https://ro.gnjoyamericas.com/pt/news/notice/344)
- [Fusão com manutenção do nome Nidhogg — 17/03/2026](https://ro.gnjoyamericas.com/pt/news/notice/291)

## Limitações e pendências

- A tabela comunitária é referência das quantidades e recompensas, e não resultado de uma captura em tempo real da placa. Preservados contadores/EXP/coins porque a transcrição coincide e não há evidência suficiente para modificá-los.
- O texto de cliente de Cidade de Verus cita Instituto WISH, mas o objetivo específico do Robô Explorador comum exige verus03 segundo o banco de spawns. Isso é explicado na missão.
- A fonte comunitária lista Antigo Livro Danificado (ID 2366). RagnaPlace LATAM também apresenta o nome abreviado Antigo Livro; Varmunt DB confirma o nome completo utilizado no catálogo e a ocorrência em ecl_tdun02.
- Mapas Noggroad e Ruína Oeste de Juperos têm caminho/warp mas não conseguimos confirmar a exigência total de entrada. Mantidos como desconhecidos.
- Os mapas Ninho do Dragão e Arredores de Rachel não têm quest listada nos guias consultados; indicação de acesso normal não significa que o servidor tenha sido testado presencialmente.
- Os nomes de monstros por mapa são exemplos de spawns baseados em bases de dados, sem alegação de que todo spawn necessariamente conta para uma missão genérica (p.ex. planta, MVP, variante especial). Para essas missões, o objetivo continua sendo “Monstros do mapa” com o contador da tabela.
- A fonte oficial anuncia Estufa de Pitayas como instância, enquanto o banco da quest e mapa especifica ba_lost como o mapa de caça. A nota diferencia ambos para evitar que o usuário tente completar o quadro na instância errada.
- Não foram alterados IDs estáveis, XP, quantidade de objetivos, nomes de quests ou de alvos quando não havia evidência de erro. O patch é incremental e mantém progresso local compatível.

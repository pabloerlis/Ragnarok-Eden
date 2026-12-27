# Continuidade do Ragnarok Eden

> Ponto de retomada para humanos e IAs. Este arquivo é a fonte de verdade operacional do trabalho pendente. Leia-o no início de qualquer nova tarefa e atualize-o no mesmo commit que concluir ou interromper uma etapa. Se houver divergência, consulte os arquivos efetivos e o histórico da branch `main`; não trate a documentação como prova de uma alteração que ainda não foi publicada.

## Estado confirmado — 27/12/2026

- Repositório: [pabloerlis/Ragnarok-Eden](https://github.com/pabloerlis/Ragnarok-Eden), branch `main`.
- Pacote web: **1.20.0**; o commit-base 1.16.2 foi [918ba6d1](https://github.com/pabloerlis/Ragnarok-Eden/commit/918ba6d1d8f78f53ed44ed0e707827d341c2d12a). Consulte o histórico da main para o SHA desta atualização.
- 343 missões (304 do Éden + 39 caçadas complementares); 345 alvos de caça nomeados distintos no catálogo inteiro: 159 PNGs locais existentes, 186 fichas individuais LATAM. Nas placas regulares são 237 alvos distintos, 159 PNGs e 78 fichas.
- A versão 1.15.0 adicionou 20 imagens: 14 na placa 130+ e 6 pendências das placas anteriores. Todas foram baixadas de páginas oficiais do Ragnarok Online de PC, convertidas para PNG estático e conferidas visualmente; não são imagens de Ragnarok Mobile.
- Manifesto da versão anterior 1.15.0: 169 arquivos, 1.882.054 bytes. Índice de miniaturas e manifesto foram verificados no GitHub após a publicação. Validador e as cinco suítes JavaScript passaram; não houve teste em dispositivo Android físico.
- Sessão de 26/12: documentado o protocolo de retomada, o fluxo técnico e o planejamento. Alterações somente de documentação não mudam a versão web nem requerem APK ou manifesto novo.
- **1.16.0:** 23 fichas externas verificadas por nome e ID LATAM (três da placa 1–39 e vinte da 40–69). Quando não existe PNG local, a missão expandida oferece “Ficha e imagem online”. Não são miniaturas offline: nenhum arquivo de imagem novo foi publicado. O catálogo mantém as 159 miniaturas anteriores. Referências são links por ação do usuário, não hotlinks de imagens e não são carregadas automaticamente.
- Manifesto 1.16.0: 169 arquivos, 1.885.545 bytes. Validador e cinco suítes JS passaram, inclusive todos os 23 links, deduplicação, objetivos genéricos e prioridade do PNG local. Teste em navegador headless iniciado, mas o executável Chromium estava ausente; não houve validação visual em navegador nem em Android físico.
- **1.16.1:** corrigido o título da caçada especial nível 130 para “Laurell Weinder Alfa — Cobaia Mago”. O objetivo preserva o nome do campeão, distinto da versão regular (RAWREL / 1657); a variante Alfa (C3_RAWREL / 2692) foi confirmada na [ficha LATAM](https://ragnaplace.com/pt/ro/latam/mob/2692). Incluídos aliases de busca “Laura Wendell Alfa” e “Laura Wendel Alpha”. IDs, quantidade, mapa, recompensas e progresso permanecem intactos. Manifesto: 169 arquivos, 1.885.648 bytes; validador e cinco suítes JS passaram, inclusive regressão específica de título, identidade e busca. Sem teste em Android físico.
- **1.16.2:** na caçada especial nivel 130 Laurell Weinder Alfa — Cobaia Mago, o objetivo informa separadamente a população de 3 indivíduos Alfa em lhz_dun02 e respawn de 3 min, corroborados por [RagnaPlace LATAM](https://ragnaplace.com/pt/ro/latam/mob/2692) e [Database RO LATAM](https://latamro.com/monstro/2692/). A quantidade exigida pelo contador da missão não está publicada na [tabela de caçadas especiais do Éden](https://browiki.org/wiki/grupo_do_%C3%89den#Ca%C3%A7ada); permanece `count: null`, sem confundir população com meta. A missão regular Cobaia Mago tem meta 30. Manifesto 169 arquivos, 1.885.790 bytes; validador e cinco suítes JS passaram. Sem teste em Android físico. Aguardar o contador em jogo para preencher o valor exato da especial.
- **1.17.0 / APK-base 2:** implementado painel fixo de progresso da atualização, com animação, fase, bytes recebidos/total, arquivos verificados, arquivo atual e resultado. APK-base 1 mantém barra indeterminada; protocolo web continua minShell 1. APK-base 2 no código Android reporta eventos e snapshot, mantém hashes/limites/staging e a origem/formatos existentes. Manifesto: 169 arquivos, 1.891.565 bytes. Validador e seis suítes JS passaram. Gradle/SDK Android ausentes localmente; [compilação e publicação Android por Actions](https://github.com/pabloerlis/Ragnarok-Eden/actions/runs/51932129656) concluídas com sucesso; ainda não há verificação de assinatura compatível ou teste físico. A [regressão de navegador da 1.17.0](https://github.com/pabloerlis/Ragnarok-Eden/actions/runs/51932129645) falhou: o contrato anterior esperava também o toast de falha; corrigido em 1.17.1. O log do job não pôde ser recuperado pelo conector; a regressão identificada foi localizada no teste de browser existente.
- **1.17.1:** toast legado restaurado junto do painel persistente, regressão da ponte integrada ao test-web e teste de navegador ampliado para a barra real e ausência de overflow. Manifesto 169 arquivos, 1.891.583 bytes; validador de catálogo, 17 cenários de pacote inválido e as sete suítes JS unitárias passaram localmente. Nova regressão de navegador disparada ao publicar; verificar conclusão no Actions.
- **1.18.0:** adicionada a seção Episódios e quests, começando pelo 17.1 Ilusión (nível 110; Terra Gloria ou passe). Seis fases da campanha, 40 passos, 5 passos de Procurando Patrick, 2 de Ocupação OS (entrada e conclusão de referência, sem roteiro interno confirmado), quatro diárias e Memorial COR repetível, quatro guias de troca/encantamento (Ilusión A/B, armas OS, módulos, Grácil). Progresso por personagem no backup, totalmente separado de 343 missões Éden/caçadas. Consultadas [notas oficiais 17.1](https://ro.gnjoyamericas.com/pt/news/notice/242) e fontes LATAM listadas em `web/episodes.json`. Testes unitários e validador passaram; Chromium não está instalado no ambiente local, teste de navegador incluído no Actions. Sem teste físico Android. A troca e as recompensas não são verificadas no personagem real.
- **1.19.0:** completadas as 163 fichas que faltavam (55 de placas regulares, 108 de especiais/diárias); somadas às 23 já cadastradas, todas as 186 lacunas de PNG têm consulta externa por ID. Adicionadas as sete placas (seis regulares e especiais) com ficha e /navi no menu expandido e 27 locais de NPC/quadros vinculados ao mapa/coord, abrangendo 120 registros de missão e 21 dos 55 pontos /navi do 17.1 (incluindo as cinco diárias/repetíveis). Não incorporados novos arquivos de imagem nem alterados os objetivos, recompensas ou progresso. Manifesto: 171 arquivos, 1.956.096 bytes. Validador estrutural, 17 cenários inválidos de empacotamento e todas as oito suítes unitárias passaram; Chromium local ausente, regressão do navegador será executada no Actions; teste Android físico segue pendente.
- **1.20.0:** Episódio 17.2 Legado do Sábio (nível 130 e 17.1 concluído): seis fases, 41 passos da campanha, cinco missões complementares com 30 passos, 16 cartões de diárias/repetíveis (quatro de instâncias) e cinco guias de equipamentos. Automatron comum nível 160 e armas do Pecado nível 150; diferença entre itens normais e do Booster explicitada. Níveis por atividade no checklist; não assume desbloqueio real no jogo. As fontes divergem nos preços de evolução (630/1.050 contra 900/1.500 Vales); ambas ficam registradas, confirmação em jogo pendente. Adicionados 59 links de NPC/objeto por coordenada e ID (86 pontos totais, 59/89 comandos distintos do 17.2); nenhuma imagem nova incorporada. Manifesto: 171 arquivos, 2.008.104 bytes. Validador, 17 casos inválidos de pacote e oito suítes unitárias passaram localmente. Chromium local não inicia (executável /usr/lib/chromium/chromium ausente); a [regressão de qualidade/navegador da 1.20.0](https://github.com/pabloerlis/Ragnarok-Eden/actions/runs/52173354089) passou no GitHub Actions; Android físico não testado. A [regressão 1.19.0](https://github.com/pabloerlis/Ragnarok-Eden/actions/runs/52171987028) concluiu com sucesso.
- **Bloqueio de imagens:** todos os alvos nomeados foram identificados, mas não foi encontrada permissão específica para distribuir seus PNGs no repositório público. Ver as [diretrizes do jRO](https://ragnarokonline.gungho.jp/support/play-manner/copyright.html) e o [aviso Gravity Game Hub de 18/12/2026](https://www.gnjoy.asia/news/detail.php?id=215) sobre uso de IP, IA e guias. Esse aviso anuncia diretrizes futuras, não constitui autorização de redistribuição. Não baixar/copiar novas imagens sem comprovar a autorização pertinente; revisar também a permissão das miniaturas existentes separadamente.
- Layout intencionalmente compacto; dados, filtros combináveis, seleção em lote, rota, progresso por personagem, guias de evolução e sincronização por HTTPS devem ser preservados.

## Cobertura atual das miniaturas

| Placa | PNG local | Espécies/alvos por nome | Pendências de PNG | Referência online dos pendentes |
|---|---:|---:|---:|---:|
| 1–39 | 11 | 14 | 3 | 3/3 |
| 40–69 | 33 | 53 | 20 | 20/20 |
| 70–99 | 39 | 62 | 23 | 23/23 |
| 100–110 | 26 | 42 | 16 | 16/16 |
| 120–140 | 37 | 53 | 16 | 16/16 |
| 130+ | 14 | 14 | 0 | — |
| Especiais | 0 | 74 | 74 | 74/74 |
| Diárias | 0 | 34 | 34 | 34/34 |
| **Total distinto** | **159** | **345** | **186** | **186/186** |

As contagens por placa não devem ser somadas para obter o total geral (um alvo pode ocorrer em mais de uma placa). A expressão “Monstros do mapa” na placa 130+ não identifica espécie e **não** entra no denominador desta tabela; nenhum sprite genérico deve ser inventado.

### Fila de alvos pendentes de PNG local

Todos os 186 alvos pendentes de PNG têm ficha externa cadastrada em `web/quests.json` (`monsterReferences`), documentada em [miniaturas.md](miniaturas.md). São uma solução de consulta, não conclusão das miniaturas. A lista inclui também os 74 campeões e os 34 alvos de diárias; consulte o dicionário por nome exato. Nenhum PNG adicional deve ser incorporado sem autorização.

- **1–39 (3):** Megalodon, Muka, Sapo de Thara.
- **40–69 (20):** Arenoso, Caranguejo, Crocodilo, Estrela do Mar, Golem Estalactítico, Grove, Isis, Lontra, Magnólia, Marinheiro Ágil, Megalith, Metaller, Minorous, Molusco, Múmia, Réquiem, Sohee, Trilobita, Verit, Zerom.
- **70–99 (23):** Alarme, Aquecedor, Batedor, Breeze, Coelho, Congelador, Esqueleto Prisioneiro, Fornalha Velha, Holden, Injustiçado, Kikimora, Lavadeira, Punk, Relógio, Rideword, Roween, Rybio, Sacerdote Maldito Feroz, Shinobi, Siroma, Solidificador, Zumbi Atirador, Zumbi Prisioneiro.
- **100–110 (16):** Barão Coruja, Carat, Cornus, Gazeti, Larva de Centopeia, Leão de Vinhas, Muscipular, Naga, Nepenthes, Palavra Morta, Pinguicula, Pinguicula Sombria, Sting, Titã de Gelo, Vespa Vagalume, Yeti.
- **120–140 (16):** Arenoso de Fogo, Armeyer Dinze, Centopeia, Condor de Fogo, Dolomedes, Egnigem Cenia, Errende Ebecee, Frilldora de Fogo, Hodremlin, Isilla, Kavach Icarus, Laurell Weinder, Plagiador, Tatacho, Vanberk, Wickebine Tres.

## Plano de etapas

Cada lote deve ser independente, verificável e publicado atomicamente. Não interrompa um lote com um manifesto desatualizado na main. As etapas abaixo são uma ordem proposta; uma nova solicitação explícita do proprietário tem prioridade. Se uma imagem não tiver identidade/permissão confirmada, registre a lacuna, avance para outra e volte a ela posteriormente, sem inventar substitutos.

| Etapa | Escopo | Critério de conclusão | Estado |
|---|---|---|---|
| 0 | Registrar instruções e plano do projeto | AGENTS.md, manual e continuidade na main | Concluída |
| 1 | Placa 1–39 | Buscar Megalodon, Muka e Sapo de Thara; completar os três com imagem correta/permitida ou registrar bloqueios por alvo | IDs e referências 3/3; PNG bloqueado |
| 2 | Placa 40–69 | Resolver as 20 lacunas em lotes de 5–15, deduplicando por nome exato; atualizar cobertura e fontes | IDs e referências 20/20; PNG aguardando autorização |
| 3 | Placa 70–99 | Resolver as 23 lacunas, com atenção às variantes e identificação de cada Tartaruga, Relógio e Prisão; cadastrar fichas verificadas quando não houver PNG autorizado | 23/23 fichas; PNG aguardando autorização |
| 4 | Placa 100–110 | Resolver as 16 lacunas, priorizando Novo Mundo, Caverna de Gelo e monstros de Thanatos/Relógio | 16/16 fichas; PNG aguardando autorização |
| 5 | Placa 120–140 | Resolver as 16 lacunas, priorizando BioLab 2 e as variantes de fogo; não usar imagens de outro monstro semelhante | 16/16 fichas; PNG aguardando autorização |
| 6 | Verificação integral | Recalcular cobertura de espécies distintas; investigar todas as lacunas restantes permitidas; checar correspondência visual, origem, duplicação, desempenho e fallback sem imagem | 345/345 alvos com PNG ou ficha; auditoria visual e autorização ainda pendentes |
| 7 | Revisão web/Android | Testar expansão, rota, filtros, busca, atualização, carregamento offline e persistência; registrar testes em navegador/dispositivo realmente realizados | Pendente |
| 8 | Episódios e quests | 17.1, 17.2, 16.1/16.2, quests variadas e equipamentos | 17.1 e 17.2 implementados; 16.1 a iniciar |
| 9 | Próxima evolução | Reavaliar dados LATAM/Nidhogg, mapas/acessos e caçadas; planejar novos guias de classe quando a cobertura estiver estabilizada ou o proprietário solicitar outra prioridade | Proposta |

## Registro de sessões

Acrescente uma entrada a cada sessão significativa, inclusive se abortada. Registre data, objetivo, alterações, fontes, validações executadas (e as que não foram), bloqueios, versão/commit publicado quando conhecido e resultado. A atualização de estado e o próximo passo devem ser incluídos junto às mudanças; não invente o SHA do próprio commit que ainda será criado. O histórico Git registra o SHA exato.

- **25/12/2026 — 1.15.0:** 20 novas referências visuais; placa 130+ com 14/14 alvos nomeados. Manifesto e cinco suítes JS validados, publicação confirmada. Ver [miniaturas.md](miniaturas.md).
- **26/12/2026 — documentação:** criada a convenção permanente de retomada e planejamento; nenhuma mudança de conteúdo web nem de camada nativa. Cobertura recalculada com o catálogo e o manifesto do GitHub.

- **26/12/2026 — 1.16.0:** confirmou referências LATAM por nome e ID dos 23 alvos pendentes das placas 1–39 e 40–69; implementou links externos somente quando não existe miniatura, com validação de domínios e ID correspondente; preservou os 159 PNGs e todas as missões. Sem permissão específica para novos arquivos, não houve download/publicação de sprites. Testes automatizados passaram; Chromium não estava executável e Android não foi testado.

- **26/12/2026 — 1.16.1:** correção solicitada pelo proprietário na nomenclatura da caçada especial Laurell Weinder Alfa, mantendo o padrão Cobaia Mago e a identidade do campeão. Validação automatizada concluída. Etapas das miniaturas e próximo passo da placa 70–99 preservados.

- **26/12/2026 — 1.16.2:** adicionou população e respawn do campeão sem inventar meta da caçada; a quantidade de abates da especial ainda é pendência de evidência do contador em jogo. Testes automatizados passaram.

- **26/12/2026 — 1.17.0:** implementada a visualização de progresso de sincronização solicitada pelo proprietário; teste de contrato novo passou junto com os demais testes. A progressão de bytes depende do APK-base 2. O shell 1 continua atualizando normalmente e exibe estado indeterminado após receber a interface.

- **26/12/2026 — 1.18.0:** priorizado o pedido de incorporar quests de episódio. Implementado o primeiro lote 17.1, preservadas as placas e a fila de miniaturas. Regressão unitária nova inclui níveis, progressão, backup, troca de personagem, diárias e dados inválidos. Regressão real de navegador incluída na pipeline, execução local bloqueada por executável ausente. Não é necessário novo APK.

- **27/12/2026 — 1.19.0:** concluída a cobertura de fichas individuais, com conferência das variantes, nomes alternativos, placas e primeiro lote de referências de NPC. Testes de cobertura e de URLs incluídos. Preservados os episódios, catálogo e IDs de progresso. Nenhum PNG adicional redistribuído.

- **27/12/2026 — 1.20.0:** adicionou 17.2 após confirmar os requisitos nas notas oficiais de 31/03/2026 e de desenvolvimento, complementadas pelos guias e fichas LATAM (31 referências no episódio). Implementou níveis individuais e regressão dos checklists de dois episódios, preservou todo o 17.1 e o catálogo de 343 missões. Divergência de preços Automatron documentada; referências externas, não novos sprites. Validação de dados/pacote/JS concluída; regressão de navegador concluída com sucesso no GitHub Actions (run 52173354089).

## Próximo passo

**Episódio 16.1 — Banquete Real:** pesquisar requisitos oficiais LATAM, entrada na história e acesso ao palácio, famílias reais, campanha, extras, diárias e instâncias, Moedas de Honra e equipamentos relacionados. Cadastrar fases e passos com IDs estáveis no mesmo catálogo, coordenadas exatas, níveis por atividade, desbloqueios e referências individuais de NPCs quando confirmadas; validar e publicar. Depois, seguir pelo 16.2 (Terra Gloria), incluindo equipamentos e a rota necessária para iniciar 17.1.

A regressão de qualidade/navegador da 1.20.0 passou; continuar executando a pipeline a cada versão. A Ocupação OS ainda precisa de roteiro interno e recompensa confirmados; não copiar dados de bRO sem validação LATAM. Em paralelo à expansão dos episódios por etapas, completar a identificação dos NPCs ainda sem referência no catálogo e 17.1, usando coordenadas exatas. A fonte de Vestígios (lighthalzen 328/202) redirecionou a outro NPC e foi excluída; Monstrólogo/placa especial têm duas posições distintas documentadas. Reavaliar permissões dos 159 PNGs existentes e dos 186 pendentes, sem redistribuir novos arquivos até confirmação. Verificar assinatura do APK-base 2 e manter a lacuna de quantidade na caçada Laurell Weinder Alfa.

# Continuidade do Ragnarok Eden

> Ponto de retomada para humanos e IAs. Este arquivo é a fonte de verdade operacional do trabalho pendente. Leia-o no início de qualquer nova tarefa e atualize-o no mesmo commit que concluir ou interromper uma etapa. Se houver divergência, consulte os arquivos efetivos e o histórico da branch `main`; não trate a documentação como prova de uma alteração que ainda não foi publicada.

## Estado confirmado — 26/12/2026

- Repositório: [pabloerlis/Ragnarok-Eden](https://github.com/pabloerlis/Ragnarok-Eden), branch `main`.
- Pacote web vigente: **1.15.0**; commit de conteúdo: [cdb4de15](https://github.com/pabloerlis/Ragnarok-Eden/commit/cdb4de15b1fc8607704ca45597c893e4cf33b2f2).
- 343 missões (304 do Éden + 39 caçadas complementares); 159 miniaturas distintas de 237 espécies/alvos nomeados distintos nas placas.
- A versão 1.15.0 adicionou 20 imagens: 14 na placa 130+ e 6 pendências das placas anteriores. Todas foram baixadas de páginas oficiais do Ragnarok Online de PC, convertidas para PNG estático e conferidas visualmente; não são imagens de Ragnarok Mobile.
- Manifesto da versão 1.15.0: 169 arquivos, 1.882.054 bytes. Índice de miniaturas e manifesto foram verificados no GitHub após a publicação. Validador e as cinco suítes JavaScript passaram; não houve teste em dispositivo Android físico.
- Sessão de 26/12: documentado o protocolo de retomada, o fluxo técnico e o planejamento. Alterações somente de documentação não mudam a versão web nem requerem APK ou manifesto novo.
- Layout intencionalmente compacto; dados, filtros combináveis, seleção em lote, rota, progresso por personagem, guias de evolução e sincronização por HTTPS devem ser preservados.

## Cobertura atual das miniaturas

| Placa | Com imagem | Espécies/alvos por nome | Pendentes |
|---|---:|---:|---:|
| 1–39 | 11 | 14 | 3 |
| 40–69 | 33 | 53 | 20 |
| 70–99 | 39 | 62 | 23 |
| 100–110 | 26 | 42 | 16 |
| 120–140 | 37 | 53 | 16 |
| 130+ | 14 | 14 | 0 |

As contagens por placa não devem ser somadas para obter o total geral (um alvo pode ocorrer em mais de uma placa). A expressão “Monstros do mapa” na placa 130+ não identifica espécie e **não** entra no denominador desta tabela; nenhum sprite genérico deve ser inventado.

### Fila de alvos pendentes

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
| 1 | Placa 1–39 | Buscar Megalodon, Muka e Sapo de Thara; completar os três com imagem correta/permitida ou registrar bloqueios por alvo | A iniciar |
| 2 | Placa 40–69 | Resolver as 20 lacunas em lotes de 5–15, deduplicando por nome exato; atualizar cobertura e fontes | Pendente |
| 3 | Placa 70–99 | Resolver as 23 lacunas, com atenção às variantes e identificação de cada Tartaruga, Relógio e Prisão | Pendente |
| 4 | Placa 100–110 | Resolver as 16 lacunas, priorizando Novo Mundo, Caverna de Gelo e monstros de Thanatos/Relógio | Pendente |
| 5 | Placa 120–140 | Resolver as 16 lacunas, priorizando BioLab 2 e as variantes de fogo; não usar imagens de outro monstro semelhante | Pendente |
| 6 | Verificação integral | Recalcular cobertura de espécies distintas; investigar todas as lacunas restantes permitidas; checar correspondência visual, origem, duplicação, desempenho e fallback sem imagem | Pendente |
| 7 | Revisão web/Android | Testar expansão, rota, filtros, busca, atualização, carregamento offline e persistência; registrar testes em navegador/dispositivo realmente realizados | Pendente |
| 8 | Próxima evolução | Reavaliar dados LATAM/Nidhogg, mapas/acessos e caçadas; planejar novos guias de classe quando a cobertura estiver estabilizada ou o proprietário solicitar outra prioridade | Proposta |

## Registro de sessões

Acrescente uma entrada a cada sessão significativa, inclusive se abortada. Registre data, objetivo, alterações, fontes, validações executadas (e as que não foram), bloqueios, versão/commit publicado quando conhecido e resultado. A atualização de estado e o próximo passo devem ser incluídos junto às mudanças; não invente o SHA do próprio commit que ainda será criado. O histórico Git registra o SHA exato.

- **25/12/2026 — 1.15.0:** 20 novas referências visuais; placa 130+ com 14/14 alvos nomeados. Manifesto e cinco suítes JS validados, publicação confirmada. Ver [miniaturas.md](miniaturas.md).
- **26/12/2026 — documentação:** criada a convenção permanente de retomada e planejamento; nenhuma mudança de conteúdo web nem de camada nativa. Cobertura recalculada com o catálogo e o manifesto do GitHub.

## Próximo passo

**Etapa 1: preencher as três lacunas da placa 1–39 — Megalodon, Muka e Sapo de Thara.** Leia [AGENTS.md](../AGENTS.md) e [MANUAL_IA.md](MANUAL_IA.md), confirme a main, verifique os nomes/IDs LATAM, pesquise os equivalentes clássicos no catálogo e em páginas oficiais de atualização, confira a autorização específica, obtenha uma referência estática por espécie, registre a fonte, regenere o índice e o manifesto, execute os testes e publique um lote validado. Se houver bloqueios, registre-os individualmente, siga com alvos confirmados da placa 40–69 e deixe a fila atualizada neste arquivo.

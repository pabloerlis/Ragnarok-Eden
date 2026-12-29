# Retomada operacional — Ragnarok Eden

**Quando Pablo disser apenas “Continue”, execute este documento.** Não peça que repita requisitos nem recomece a pesquisa. Este é o único plano operacional vigente; [CONTINUIDADE.md](CONTINUIDADE.md) é o histórico, [STATUS_VISUAL.md](STATUS_VISUAL.md) é o inventário atual gerado automaticamente.

## 1. Onde paramos

- Repositório: [pabloerlis/Ragnarok-Eden](https://github.com/pabloerlis/Ragnarok-Eden), branch `main`. Catálogo **1.27.12**; APK-base 5 com atualização incremental. CI 1.27.11 anterior aprovado: web 52527203659 e ZIP 52527203709; releases base 5 e web-update confirmados. Android físico ainda não verificado.
- Meta vigente: cada missão, de cada placa e episódio, exibe as imagens dos NPCs, monstros, objetos, itens e mapas diretamente no app. Git é a origem central; atualização pelo botão **Atualizar**, sem novo APK. Link não conta como imagem.
- Etapa atual (prioridade explícita do proprietário em 29/12): **concluir as placas do Éden e todas as imagens das cadeias necessárias para acessar suas missões e mapas**, começando por 1–39 e 40–69. Acesso é parte da placa, incluindo NPCs de transporte/desbloqueio, objetos interativos, itens exigidos, monstros e mapas das etapas necessárias. Episódios apenas quando pré-requisito de uma placa; Booster e conteúdo avulso ficam para depois. Aproveitamento de mapa foi implementado na 1.27.5; a base de drops é parcial (32/43 itens, 87 associações), ampliar quando novas fontes forem verificadas. Consulte o status gerado para números, não copie totais antigos do histórico.
- A primeira placa já tem todos os monstros, itens e mapas de caça; restam 10 NPCs individuais, incluindo Churrasqueiro, Seravi e Bunny (Comodo). A referência regional sem identidade foi resolvida. A segunda tem 15 monstros, 13 itens, 29 mapas, 48 NPCs/objetos com ID e 3 objetos sem ID pendentes (Quadro de Caça já com imagem). Alguns IDs ocorrem em ambas: [fila de 56 IDs distintos](pendencias-npc-placas-1-2.json). As classes de sprite já pesquisadas não têm doador no Git: não repita a mesma pesquisa sem nova evidência.
- 60 IDs (36 itens, 24 monstros) do inventário pessoal coincidem com pendências atuais. São apenas candidatos. O envelope está vazio. Para preparar lote protegido compatível, falta a chave **pública** RSA do app: Ajustes → Chave de criptografia → Gerenciar chave → Copiar chave pública. Não solicite chave privada e não reutilize o TXT simétrico legado. Se ainda faltar a chave, avance nas outras tarefas; não pare para pedir a mesma informação a cada chat.

## 2. Próxima ação — executar

**Fila complementar, adiada até concluir Éden e seus pré-requisitos:** o guia Booster RG não estava abrangido pela fila numérica de `visual-pipeline.py`. O [inventário complementar](inventario-visual-booster.json) lista 23 mapas com código (um raster existente), um rótulo sem código, 22 IDs de itens/cartas fora do inventário anterior (zero arquivos encontrados) e 28 rótulos sem ID na própria entrada, alguns genéricos ou repetidos. Ainda não cobre texto livre, NPCs, monstros, encantos e consumíveis. A imagem correspondente no dispositivo não foi confirmada. Integrar esse escopo ao inventário e ao renderizador somente depois da prioridade do Éden.

**Bloqueio da integração integral:** `docs/visual-sources.json`, `web/git-visuals.json` e o bundle público estão vazios; o envelope privado está vazio, e o acervo anterior só é conhecido como candidato. A Biblioteca contém o lote pessoal histórico, sem registro de autorização de distribuição; não publicar esses bytes novamente nem fabricar equivalências. Para usar novas imagens, é necessário o acervo com direitos de uso documentados; para lote privado, também a chave pública RSA do app. Checkout local restaurado usando o certificado de proxy fornecido pelo ambiente; seguir fluxo de validação completo no clone. Não confundir inventário complementar com progresso de instalação.

**Escopo prioritário de acessos:** [inventario-prioridade-eden-acessos.json](inventario-prioridade-eden-acessos.json) cruza 304 missões das placas/Entrega/Especiais, 127 com acesso explícito em 46 grupos por tipo/título/ponto (grupos podem corresponder à mesma cadeia), 55 marcadas com acesso desconhecido (não significa necessariamente bloqueio). Sete pontos iniciais da 70–99 foram incorporados a quests.json em 1.27.10, ainda sem raster; quatro cadeias de acesso foram parcialmente inventariadas. **1.27.10 corrigiu a exibição dos cinco retratos existentes nos acessos e nos detalhes de 11 missões da placa 130+** (Esfriga, Lukie, Camareiro Belle, Elly, Sibila), e miniaturas de mapas disponíveis na tela Acessos. A fila por placa inclui agora pontos de acesso com ID e os pontos ainda não identificados. Testes unitários e pacote aprovados; teste Chromium local não iniciou (binário ausente), teste de regressão offline adicionado ao CI. Nenhum raster novo, não confundir reutilização com arquivo novo. **1.27.11:** oito missões 130+ agora exibem o painel expansível Etapas de acesso, com 18 IDs de NPC/objeto já ilustrados (40 ocorrências nas etapas, 15 IDs adicionais na cobertura da placa), usando as etapas de 17.2 já registradas em episodes.json; a rota inicial de Legado do Sábio não pressupõe liberação dos destinos avançados. Tamarin corrigido para 70/145. A fila das etapas contabiliza também mapas e pontos sem identidade. Nenhum novo raster. **1.27.12:** adicionadas as etapas de Amatsu, Ilha da Tartaruga (somente liberação da chegada), Ayothaya e Moscóvia em nove missões 70–99, o ponto de Paul para as cinco 40–69 do Navio Fantasma e o acesso de Rudus em duas 130+. Ademais, Chave para o Subterrâneo da Torre do Relógio. 17 novos pontos de NPC/objeto, incluindo o Primeiro Ministro Dimitri (mesmo sprite do Camareiro 5987; recibo visual-reuso-sprites-1.27.12.json). 26 IDs de itens/monstros nos acessos, quatro imagens de monstros locais exibidas em Moscóvia; cinco retratos de NPC/objeto já existentes nas etapas de Rudus. Contagem de mapas inclui comandos dos pontos iniciais, não apenas mapas de caça. Catálogo e fila consideram agora também access.visuals; os links não são imagens. Próxima ação: confirmar os pontos não estruturados das quatro cadeias (em especial Carta e inscrições de Ayothaya); ampliar as rotas de 16.1 Ritual de Coroação e 16.2 Terra Gloria apenas nos acessos que as exigem, além de Para o Novo Mundo / El Dicastes. Conferir as referências ainda faltantes da 70–99. Não refazer a pesquisa dos 17 pontos já cadastrados. Não tratar a fila como completa, em especial NPCs e objetos em texto livre.

APK-base 5 e ZIP opcional publicados e confirmados. Não exigir novo APK nas próximas versões de conteúdo. Retomar a fila abaixo; quando houver teste no Android real, conferir duração, contagem de reaproveitamento e atualização da versão anterior sem perda de dados.

1. Obtenha a main atual e leia AGENTS.md, este arquivo e STATUS_VISUAL.md.
2. Retomar cobertura visual da placa 1–39 e 40–69 com os comandos:
   ```bash
   python3 scripts/visual-pipeline.py plan --board '1–39' --next 30
   python3 scripts/visual-pipeline.py plan --board '40–69' --next 30
   ```
   A fila JSON em `.visual-cache/queue.json` contém todas as missões. Use também `python3 scripts/visual-pipeline.py plan --board '70–99' --next 30`. Comodo, Izlude, Alberta, Hugel, Prontera, Morroc e Payon já foram identificados; a resolução de Comodo introduziu `regionalNpcCoords` e `regionalNote` nas missões: use essas propriedades para os demais grupos regionais, confirmando história e NPCs por duas fontes (wiki LATAM + mapa LATAM); não inventar solicitante da diária. As referências regionais da placa 40–69 estão todas identificadas. A placa 70–99 ganhou 20 referências de NPCs em 1.27.11 e nove missões com pontos da história regional de Al De Baran e Einbroch; a fila passou de 18 para 3 rótulos sem ID (Teodoro, Leno e Caetano). Não registrar os IDs antigos de Teodoro/Leno: as fichas indexadas 3890 e 3893 hoje redirecionam para Laura e Miya sem as coordenadas de missão confirmadas. Conferir os três pontos pelo mapa atual. Cruzar o ID de sprite com doadores locais pelo URL fonte job-ID, confirmar ambos na ficha de sprite. Não repetir busca de rótulos já resolvidos. Alberta: Caixas Antigas e Objeto Suspeito permanecem sem ID; Payon: Poço sem ID. Oferenda aos Espíritos tem 16 pontos do objeto Espírito Maligno (sprite 10042 sem doador) em pay_dun03, agrupados em regionalTargetCoords; preservar o mapa corrigido. Use regionalObjects para os objetos sem identidade; registre nome, nota, coordenada somente se documentada. Confira IDs na ficha LATAM atual, pois a lista indexada pode conter IDs anteriores. Prossiga pelos NPCs faltantes e por itens/mapas (incluindo mapas das histórias regionais). Não repita a mesma busca de sprite sem novo acervo.
3. Quando receber a chave pública compatível, verificar o lote pessoal existente, cruzar os 60 IDs com a fila atual e preparar somente o envelope protegido pelo pipeline. Não publicar conteúdo pessoal em claro. Não declare cobertura do envelope sem confirmação da chave e instalação.

## Aproveitamento de mapa (implementado)

- `web/filter-engine.js`: `relationIndex(db)` e `relatedMissions(q,index,maps)` usam índices por mapa, alvo e item, sem comparar todos os cartões repetidamente. O filtro antigo de caçadas extras continua independente.
- `web/quests.json`: `dropRelations` associa o nome exato do item/ID a nomes exatos de alvos e URL LATAM. Só cadastrar associação confirmada; nomes duplicados em resultados exigem evidência de ficha individual (`extraEvidence`). Não inferir por alias, quantidade de abates ou variantes. Não precisa incluir chance de drop. Mapas de entrega não são mapas de caça.
- 1.27.5: 255/343 missões têm alguma sugestão; 221 por mapa, 91 com drop confirmado (categorias sobrepostas). Caverna de Gelo (2) adicionada como alternativa à missão Cristais são Duros? com presença de Gazeti e Titã comprovada pela base LATAM; conferir contador no jogo. O painel exibe prévia de dois alvos e expande o restante; botão só inclui missão nova elegível, sem marcar objetivos.
- Testes: `node scripts/test-filter-engine.js`, `node scripts/test-web.js`, `QUALITY_RELATED_ONLY=1 node scripts/test-quality.js` (Chromium instalado) e CI completo. Para expandir a base, consultar páginas `https://latamro.com/item/ID/`, guardar somente nomes exatos presentes no catálogo que não sejam ambíguos; confirmar duplicados na ficha do monstro. Regenerar manifesto e status.

## 3. Procedimento repetível por lote

- Identidade: use `web/quests.json`, `web/episodes.json`, referências LATAM e a fila. Verifique a variante e as coordenadas quando aplicável. Pesquise a edição clássica, não Mobile. Registre identidade e fonte verificadas; nenhuma imagem genérica ou link como substituto.
- Reuso de sprites: use `scripts/reuse-npc-sprites.py --help` e os recibos `docs/visual-reuso-sprites-*.json` como exemplo de formato; informe arquivo de entrada, nova versão e recibo. Não duplique bytes nem vincule sprites por semelhança.
- Novo lote: siga [PIPELINE_VISUAL.md](PIPELINE_VISUAL.md). Cadastre uma vez em `docs/visual-sources.json` (ID, arquivo/URL direto, SHA-256, origem, créditos, condições de uso). `python3 scripts/visual-pipeline.py build` prepara o pacote e usa cache; consulte `--help` para opções de registro, saída, chave pública e aplicação.
- Entrega: preserve os PNGs históricos do manifesto. Para novos arquivos locais, prefira agrupamento em `visuals/packed/assets/{npcs,mobs,items,boards,maps,episode-visuals}/` conforme formatos/índices existentes; mapas locais são WebP. Para fluxo Git por ID, consulte `scripts/prepare-git-visuals.py --help`. **Não reativar transporte diferido dos 159 PNGs históricos até comprovar download/cache real no Android**; houve falha anterior. Git continua a origem dos arquivos agrupados. Não ultrapasse 300 arquivos/32 MiB no manifesto; não recompilar APK sem necessidade.
- Versão e validação (se alterar web):
   ```bash
   # incrementar version em web/quests.json antes de executar
   python3 scripts/manifest.py
   python3 scripts/validate.py
   python3 scripts/test-package.py
   python3 scripts/test-static-visuals.py
   python3 scripts/test-visual-pipeline.py
   python3 scripts/test-git-visual-index.py
   python3 scripts/visual-status.py
   python3 scripts/visual-status.py --check
   ```
   Execute também suítes JS unitárias e browser conforme [MANUAL_IA.md](MANUAL_IA.md) e workflow CI. Se faltar navegador ou aparelho, declare a limitação. Para documentação apenas, mantenha a versão web.
- Publicar: mudanças e documentação no mesmo commit/PR. Conferir base, diff, hashes, CI e arquivos na main. Nunca sobrescrever progresso do usuário ou alterar IDs de missão. Não declare download no aparelho com base apenas em CI.

## 4. Ordem das próximas etapas

- [x] Implementar sugestões de missões relacionadas por objetivos e mapa, aproveitando o deslocamento (1.27.5).
- [ ] Completar placa 1–39 (10 NPCs com ID, incluindo Comodo).
- [ ] Completar placa 40–69.
- [ ] Completar 70–99, 100–110, 120–140, 130+, Entrega e Especiais, uma de cada vez; completar, junto à respectiva placa, todos os NPCs, monstros, objetos, itens e mapas dos acessos necessários. Priorizar Novo Mundo/Outra Dimensão e as etapas necessárias dos episódios 16.1, 16.2, 17.1, 17.2 e 18 quando forem dependência real; não tornar conteúdo opcional pré-requisito.
- [ ] Só após a conclusão do Éden e seus acessos, completar SJM, Diárias/caçadas complementares, demais etapas de episódios e guias de evolução/Booster.
- [ ] Ampliar gradualmente as relações de drop ainda pendentes, sem inventar dados.
- [ ] Verificar funcionamento com atualização, cache offline, download em lote, falhas de rede e chave global no Android real. Só então validar transporte Git sob demanda e considerar cobertura final.
- [ ] Após cobertura visual, avançar acessos Biolaboratório 2/3/4 e Santuário de Rachel e demais lacunas históricas.

Uma placa só está concluída quando toda missão tem cobertura real ou quando uma exceção explícita é registrada; a exceção não conta como imagem. Não fechar um item por causa de link, teste fictício ou pesquisa inconclusiva.

## 5. Ao terminar cada sessão (obrigatório)

1. Execute `python3 scripts/visual-status.py` e `--check`. O relatório é determinístico e o CI rejeita versão desatualizada.
2. Atualize **este arquivo**: versão, fase efetiva, bloqueios, primeira tarefa específica e checklist. Remova etapas superadas da seção de próxima ação; não acumule instruções concorrentes.
3. Acrescente uma entrada em [CONTINUIDADE.md](CONTINUIDADE.md) com data, mudanças, testes, arquivos/recibos e lacunas. Preserve o histórico; o próximo passo fica apontado para este documento.
4. Publique tudo no Git no mesmo lote e confirme a main. Se não publicar, diga exatamente por quê.
5. Responda ao proprietário de forma curta: o que mudou, cobertura factual, validação e **Próximo passo**. Não confundir melhoria de ferramentas/documentação com novos arquivos de imagem.

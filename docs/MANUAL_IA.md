# Manual técnico para IAs e manutenção

Este documento ensina o procedimento prático. Antes de executar, leia [AGENTS.md](../AGENTS.md) e [RETOMADA.md](RETOMADA.md), [STATUS_VISUAL.md](STATUS_VISUAL.md) e o histórico [CONTINUIDADE.md](CONTINUIDADE.md). Não trate tarefas antigas ou esta documentação como autorização para publicar fora do escopo solicitado.

## 1. Acessar a versão certa

Repositório público: https://github.com/pabloerlis/Ragnarok-Eden. Branch de distribuição: `main`.

Com Git e credenciais autorizadas:

```bash
git clone https://github.com/pabloerlis/Ragnarok-Eden.git
cd Ragnarok-Eden
git status --short
git branch --show-current
git log -1 --oneline
```

Se já houver checkout, conserve alterações locais do proprietário; faça fetch e compare a main remota, sem reset destrutivo. Leia o histórico recente, AGENTS.md e docs/CONTINUIDADE.md. Se o ambiente não tiver acesso ao clone, use o conector GitHub para ler os arquivos e obter um checkout/materialização por um canal autorizado. Não presuma que um diretório de uma sessão anterior é a versão atual.

## 2. Arquitetura e invariantes

| Arquivo/caminho | Papel |
|---|---|
| `web/quests.json` | Catálogo versionado, objetivos, nomes, mapas, fontes, acessos, conexões, EXP. |
| `web/index.html`, `web/styles.css`, `web/app.js` | Apresentação, filtros, placas expansíveis, personagens, rota, persistência e navegação. |
| `web/filter-engine.js` | Filtros combináveis, pesquisa, elegibilidade de missão e caçadas. |
| `web/route-engine.js` | Ordenação, agrupamento e planejamento por conexões documentadas. |
| `web/booster-guides.json`, `web/booster-engine.js`, `web/booster-ui.js` | Guias de classe, roteiros e associação de missões por código exato de mapa. |
| `web/episodes.json`, `web/episode-ui.js` | Campanhas em ordem, checklist de passos, extras/diárias, equipamentos e fontes LATAM. |
| `web/assets/mobs/*.png` | Miniaturas estáticas locais, com nomes normalizados. |
| `web/monster-sprites.js` | Índice gerado automaticamente de nomes de alvo para arquivos. |
| `web/manifest.json` | Versão do catálogo, tamanho e SHA-256 de todos os arquivos de conteúdo web. |
| `scripts/prepare-sprites.py`, `scripts/manifest.py`, `scripts/validate.py` | Registro das imagens, empacotamento e validação. |
| `scripts/test-*.js` | Regressões do catálogo, filtros, rotas, aceitação/fluxo e guias. |
| `android/` | Casca nativa WebView com atualização por manifesto; não modificar por atualizações apenas web. |
| `docs/miniaturas.md` | Inventário histórico de miniaturas, URLs e condições. |
| `docs/RETOMADA.md` | Etapa atual, roteiro e próxima ação concreta. |
| `docs/STATUS_VISUAL.md` | Relatório de cobertura gerado por visual-status.py. |
| `docs/CONTINUIDADE.md` | Histórico das sessões. |

### Regras de dados e UX

- LATAM / Nidhogg é a referência de dados. Dados de bRO, kRO, jRO ou servidores privados não devem ser importados como EXP, mapa, requisito, nível ou nome LATAM sem verificação. O visual oficial clássico publicado no jRO é uma referência visual, não uma fonte de balanceamento LATAM.
- Identifique monstros pelo nome exato, alias e ID/código quando possível. Preserve IDs de missões: eles sustentam o progresso do usuário. Distinguir objetivo, nome da missão e monstro real (por exemplo, BioLab 2 tem títulos de cobaia e nomes específicos).
- Mantenha busca por monstro, mapa e missão, nível do personagem, filtros combináveis (OU dentro da categoria, E entre categorias), lotes e ordenação de rota consistentes. Filtro na rota é visual e não elimina progresso; limpar rota exige confirmação.
- Não invente distância física, tempos, portais, XP/hora ou requisitos de acesso. Os comandos /navi são copiáveis, não enviados ao jogo. Caçadas complementares são associadas por código exato de mapa; progresso é manual.
- Prefira menus expansíveis, poucas informações visíveis por vez e layout responsivo, evitando rolagem longa desnecessária. Teste estado vazio, busca sem resultados, objetivos sem imagem, textos longos e uso em tela pequena.
- Não mude o contrato de sincronização, esquema ou persistência sem necessidade documentada; não coloque dados de usuário ou credenciais no GitHub.

### Aproveitamento contextual do mapa (1.28.0)

- `F.mapOpportunity(q,db,origin,level,status)` em filter-engine.js é o motor de contexto: mapa de referência com evidência de fonte, missões de todo o catálogo, vizinhos a até duas conexões dirigidas do inicial, paradas ordenadas pelo menor número de conexões conhecidas entre paradas e elegibilidade. Não confundir distância de grafo com tempo ou acesso livre. Relações de drop/entrega sem mapa comum ficam em outro bloco.
- `relatedHuntPanel` da missão expandida mostra diretamente os grupos; o seletor de mapa alternativo é contextual e não muda filtros. A inclusão de grupo ou sequência recomputa candidatos do catálogo, aceita só missões disponíveis no nível, grava uma vez e preserva progresso. O checklist contextual só modifica o objetivo explicitamente marcado; não automatiza jogo, entregas ou contadores relacionados.
- Cores semânticas `--tone-*` e painéis `--op-*` no fim de styles.css têm variantes claro/escuro. Novas ações contextuais devem ter contraste e área de toque adequados; manter nomes e status visíveis sem depender de cor. Testar com test-filter-engine.js, test-web.js, test-quality.js e test-package.py.

### Navegação em janelas (1.29.0)

- Padrão `prefs.missionPresentation="sheets"` para novos e antigos estados sem a preferência; `"inline"` reativa o comportamento anterior. Não mudar o schema do progresso. O limite de missões/etapas abertas continua aplicável ao modo inline e às etapas.
- `openSheet`, `sheetGoTo`, `renderSheet`, `sheetFrameValid` em app.js mantêm uma pilha de quadros de sessão e uma única superfície `dialog#mission-sheet`. Tipos `mission`, `map`, `details`; o catálogo fica ao fundo e só o quadro atual é renderizado. Nunca montar IDs HTML duplicados. Ações de progresso são as mesmas que o catálogo e renderizam novamente apenas a superfície lógica atual; retornar restaura rolagem e foco.
- Histórico de mesmo documento, protegido por sessão, evita duplicação de quadros; controles internos funcionam sem History API. O botão físico do Android depende da WebView/shell, sem alteração de APK nesta versão. Testar abertura, ancestral, navegação rápida, retorno de foco, fechar tudo, movimento reduzido e lista/filtro preservados. `QUALITY_SHEETS_ONLY=1 node scripts/test-quality.js` roda o cenário da nova interface em desktop/mobile.
- CSS da versão 1.29 ao fim de styles.css define camadas e geometria. Não aplicar animação às imagens do jogo nem alterar o inventário visual.

### Episódios e quests

- Adicione novos episódios ao array `episodes` de `web/episodes.json` (schema 1). Cada entrada tem ID fixo, requisitos, níveis, notas e listas `main`, `side`, `daily`, `equipment`, `sources`. Fases e passos têm IDs estáveis; os comandos de NPC devem utilizar código de mapa e coordenadas confirmadas (`mapa x/y`). Não invente valores ou traduções. Indique explicitamente lacunas, opcionais e sequência de pré-requisitos. Os dados de 17.1 são a referência de estrutura, não a fonte dos dados de outros episódios.
- Desde 1.20.0, fases, diárias e equipamentos podem declarar `minLevel` inteiro entre o nível de acesso do episódio e 300. Ausente, a fase/diária usa o nível geral; o nível de uso do conjunto permanece em `equipmentLevel`. O nível por equipamento é informativo. O nível por fase/diária bloqueia marcação tanto no HTML quanto no handler; não automatize a validação de requisitos de história.
- Desde 1.21.0, use `visuals` nas entradas de passo, diária e equipamento: `{"kind":"mob|item|npc","name":"nome","id":123,"url":"https://ragnaplace.com/pt/ro/latam/mob/123"}`. O tipo e ID devem corresponder à URL; entradas de identidade ainda pendente têm apenas tipo/nome. Referências de NPC por `/navi` devem apontar à coordenada efetiva; se o guia indica posição de aproximação diferente (ex.: prisão), preserve o comando e coloque o NPC em `visuals` com ID confirmado, sem ligar uma coordenada incorreta ao NPC. Opcional `image` com `path: assets/episode-visuals/KIND-ID.png`, `source` e `permission`; o validador verifica arquivo, PNG e metadados. Miniaturas existentes de monstro só são reutilizadas pelo nome exato e ID registrado; uma referência de NPC já com imagem local pode ser reutilizada pelo ID. Não copie imagem de variante similar. O validador imprime contagens por episódio, separadas do catálogo, e explicitamente parciais; continue o inventário de entidades que não foram estruturadas.
- O progresso fica em `profile.episodeChecks`, incluído pelo backup e sanitizado por `cleanState`. IDs são montados com episódio, fase e passo; as diárias usam fase `daily`. Não mude IDs de etapas existentes. O progresso de campanhas não é apagado por limpar a rota do Éden. Reiniciar as diárias afeta somente as atividades do episódio selecionado; não supor reset de servidor.
- Valide os dados com `node scripts/test-episode-flow.js` e a interface com `node scripts/test-episode-browser.js`. Os testes de navegador cobrem largura mobile e desktop, offline, comandos, marcações e restauração. Preserve a apresentação em seções expansíveis e o próximo passo pendente. Fontes aparecem em links explícitos; não use assets copiados do jogo.
- Para o próximo episódio, consulte primeiro anúncios oficiais LATAM e depois guias comunitários LATAM para NPCs, coordenadas e detalhes. Quando fontes divergirem (ex.: preço de Grácil ou de Automatron comum), mostre a divergência e requeira confirmação no jogo.

### Atualizador e progresso (APK-base 2)

- Preserve `EdenHost.sync()` e `window.edenSyncResult(msg)` para o shell anterior. A ponte do APK-base 2 disponibiliza `getSyncProgress()` (snapshot JSON) e emite `window.edenSyncProgress(snapshot)` com as fases checking, manifest, downloading, verifying, validating, installing, installed, current e error.
- Contadores: `bytes`, `totalBytes`, `files` (confirmados por hash e gravados), `totalFiles`, `file`, `message`. Só calcule percentual com total de bytes validado. Validação/instalação não equivalem a download; mantenha a fase visível. Não use relógio simulado para percentual.
- A interface antiga usa resultado final; a interface nova em shell 1 deve manter a barra indeterminada com explicação. Não aumentar minShell em releases web comuns. Preserve os limites, hash SHA-256, staging, origem `eden.local` e dados dos perfis.
- Em toda alteração no atualizador, execute `node scripts/test-sync-progress.js` e as demais suítes. Em dispositivo real, teste shell 1 (indeterminado), shell 2 (etapas e bytes), falha de rede, atualização já instalada, atualização bem-sucedida, recarga, modo offline, persistência, toque duplicado e troca de telas. Uma mudança nativa requer novo APK; valide mesma assinatura/applicationId para instalação sobre o anterior. Não declarar APK compilado ou homologado sem evidência.

## 3. Procedimento para os sprites

**Fluxo preferido para todas as novas imagens:** execute o [pipeline visual incremental](PIPELINE_VISUAL.md), primeiro com `plan --next 15`. Ele calcula a fila e registra os contextos sem chamadas externas. Alimente o registro de fontes apenas com imagens de identidade e autorização conferidas; `build` baixa/cacheia, valida e empacota, evitando tarefas repetidas e preservando os IDs. Use `--apply` para atualizar o checkout antes de validar no CI e publicar.

O usuário solicitou uma representação visual por monstro, não uma folha de animações. A preferência é pelo visual 2D do Ragnarok Online clássico de PC, nunca derivados mobile. Não é necessário GIF animado no aplicativo; um quadro estático é suficiente.

### Critério obrigatório de entrega visual

A solicitação de 27/12/2026 estende a cobertura a **todos** os elementos identificáveis: monstros (inclusive caçadas especiais e repetíveis), NPCs, placas, objetos, chefes, itens e equipamentos de acesso/troca, nos episódios e nas demais telas. Levante cada entidade com a missão, nome, ID e, quando relevante, coordenada. Para episódios, as entidades em texto livre precisam de inventário estruturado; coordenadas de passagem não são personagens. Para cada entidade, registre uma imagem incorporada, somente ficha externa ou lacuna de identificação/autorização. O status "completo" exige arquivo ou região de atlas de imagem efetivamente visível, correto, com origem e uso autorizado; não basta uma ficha online.

Desde 1.20.1, `npcReferences` e `boardReferences` aceitam opcionalmente o campo `image`: `{"path":"assets/npcs/ID.png","source":"origem verificável","permission":"evidência de permissão e escopo"}` (para placas, `assets/boards/ID.png`). Use o ID exato numérico do registro; ambos os campos de procedência são obrigatórios quando existir imagem. O validador rejeita caminho/ID incorreto, PNG ausente ou inválido e arquivos soltos sem registro. O app mostra a miniatura compacta ao lado do link em missões e episódios ou placa expandida, sem dependência de rede; não exibe imagem se os dados forem inválidos. A validação dos campos não comprova a autorização legal: verificar e registrar evidência antes da incorporação. O gerador de monstros agora aceita as especiais/diárias além das placas regulares.

Quando a quantidade de imagens ultrapassar a capacidade do shell (300 arquivos, 32 MiB), projetar atlas com índices de recorte por ID, tamanhos moderados, carregamento sob demanda e validação de cada região. Não exceder os limites atuais nem usar atlas como justificativa para redistribuir sprites não autorizados. Reaproveite a miniatura do mesmo ID quando apropriado; não confunda variantes nem conte transparência, ícone genérico, ligação ou placeholder como imagem. A [orientação preliminar da Gravity de 18/12/2026](https://www.gnjoy.asia/news/detail.php?id=215) admite guias baseados em capturas próprias do usuário ou materiais aos quais tenha direito de uso; não é uma autorização geral para extrair ou redistribuir sprites de terceiros.

### 3.1. Descobrir o lote

Use a lista do próprio gerador; substitua a placa pelos nomes literais `1–39`, `40–69`, `70–99`, `100–110`, `120–140`, `130+`.

```bash
python3 scripts/prepare-sprites.py --list '1–39'
# Listar somente pendências (Bash):
python3 scripts/prepare-sprites.py --list '1–39' |
  while IFS=$'\t' read -r monstro arquivo; do
    if [ "$monstro" != 'Monstros do mapa' ] && [ ! -f "web/assets/mobs/$arquivo" ]; then
      printf '%s\t%s\n' "$monstro" "$arquivo"
    fi
  done
```

O comando imprime nome exato e nome ASCII esperado. O gerador sem argumentos abrange todas as categorias de caçadas nomeadas, inclusive especiais, SJM e diárias. Conte alvos nomeados por faixa e no conjunto das placas, eliminando duplicatas no total. “Monstros do mapa” e objetivos genéricos não representam espécie e não devem receber imagem. Se um monstro já tem uma miniatura correta, reutilize-a automaticamente; não duplique o PNG por placa.

### 3.2. Confirmar identidade e permissão

1. Confirme a espécie LATAM por nome, ID interno/Aegis e mapas relevantes. Para variantes de fogo, turbos, BioLab e monstros semelhantes, exija identificação individual. Busque nomes em inglês ou japonês quando necessário.
2. Procure a imagem em páginas de dados, episódios ou atualizações oficiais do Ragnarok Online clássico; use a imagem associada ao nome/ID confirmado, não uma ilustração de carta, wallpaper, arte de outro jogo ou ícone de item.
3. Confira os termos/licença da imagem e a possibilidade de uso no guia público, incluindo o pacote local/offline e repositório. A publicação de uma imagem na web ou no GitHub, inclusive em Ragnarok Offline, **não** concede automaticamente direito de redistribuição. O código do projeto não licencia imagens de terceiros. Não extraia arquivos proprietários do cliente nem copie pacotes não autorizados. Se a autorização não estiver clara para a finalidade, mantenha a lacuna ou obtenha uma referência devidamente autorizada.
4. Faça a correspondência visual individual. Compare nome, silhueta, arma, cor ou variante com a fonte. Nunca use placeholder de outra espécie para preencher a contagem.

### Referências já utilizadas ou úteis

- [Ragnarok LATAM oficial](https://ro.gnjoyamericas.com/pt/) — anúncios de placas, acessos, episódios e mudanças no servidor.
- [RagnaPlace LATAM](https://ragnaplace.com/pt/ro/latam/) — base comunitária de monstros/mapas; confirmar dados e evidências.
- [Grupo do Éden](https://ragnaplace.com/pt/ro/wiki/browiki/Grupo_do_%C3%89den) — catálogo comunitário, não confirmação ao vivo do servidor.
- [Catálogo oficial japonês de monstros](https://ragnarokonline.gungho.jp/navi/gamedata/monster/) — referência visual clássica.
- [Diretrizes oficiais de direitos autorais do jRO](https://ragnarokonline.gungho.jp/support/play-manner/copyright.html) — ler e verificar escopo vigente antes de incluir novas imagens; respeitar condições e atribuição.
- [Memory Record / Verus](https://ragnarokonline.gungho.jp/special/episode/memory-record/databook/) (aba monstros), [Torre do Relógio nightmare](https://ragnarokonline.gungho.jp/special/clocktower-in-nightmare/), [Glast Heim](https://ragnarokonline.gungho.jp/special/episode/glastheim/databook/monster.html), [Awakening](https://ragnarokonline.gungho.jp/special/awakening-update/data/etc.html), [Direction of Prayer](https://ragnarokonline.gungho.jp/special/episode/direction-of-prayer/), [atualização 1702](https://ragnarokonline.gungho.jp/news/information/map-adjustment1702.html), [atualização 1609](https://ragnarokonline.gungho.jp/news/information/map-adjustment1609.html). Essas páginas foram consultadas na etapa 1.15.0; as imagens incorporadas e URLs individuais estão listadas em miniaturas.md.

Procure primeiro em fontes oficiais do titular. Quando a busca textual localizar páginas mas não retornar os arquivos, abra a página pública de referência em um navegador permitido e confira o nome junto à imagem, a URL real do elemento, dimensões e formato. Baixe a mídia pelo recurso de download do navegador, se o ambiente permitir; importe somente o arquivo baixado real no checkout. Não suponha URLs, não contorne bloqueios de rede/anti-bot, não use fontes duvidosas nem declare download por ter encontrado uma URL. Registre bloqueios e fontes consultadas quando não conseguir obter o arquivo.

### 3.3. Fallback quando não houver PNG autorizado

Em `web/quests.json`, `monsterReferences` é um dicionário por nome de alvo exato: cada registro tem `id` (número inteiro do monstro LATAM) e `url` (a ficha individual que foi efetivamente verificada, não a URL de um arquivo de sprite). Adicione apenas alvos de caça nomeados que ocorrem no catálogo (placas, especiais e diárias) e URLs HTTPS nos formatos aceitos pelo validador: RagnaPlace LATAM `/pt/ro/latam/mob/ID` (ou idiomas en/es, slug opcional) e Database RO LATAM `/monstro/ID/`. O ID da URL precisa corresponder ao registro. Não confunda um resultado de variante com o monstro da missão. A ficha é um link explícito, não uma imagem local, e o app não faz requisição externa até o usuário clicar. Não conte links como PNGs e não os apresente como imagens offline. A função `monsterReferenceLinks(q)` prioriza PNG local, suprime objetivos genéricos e deduplica alvos. Para cada lote, atualize `miniaturas.md`, cobertura e continuidade.

`npcReferences` mapeia coordenadas normalizadas `mapa x/y` para `{id,name,url}`, de ficha individual RagnaPlace LATAM. Nunca associar por nome semelhante ou por proximidade sem confirmação. A interface usa o nome verificado da ficha, preservando os rótulos e coordenadas do catálogo. `boardReferences` mapeia as sete placas físicas por chave do catálogo para `{id,name,coord,url}`; use a posição no primeiro ambiente do Éden. Os links são voluntários, não sprites incorporados. A função `npcReferenceLink` atua nos detalhes das missões e nos comandos do guia de episódios; `boardReferenceLink` atua na expansão do menu. Os casos de coordenadas ou nomes divergentes devem ser registrados, nunca forçar uma associação. O validador exige cobertura de todos os alvos nomeados por miniatura/ficha e impede IDs ou URLs inconsistentes. Inclua novos alvos e seus recursos no mesmo lote.

As diretrizes do jRO e o [aviso de 18/12/2026 da Gravity Game Hub](https://www.gnjoy.asia/news/detail.php?id=215) merecem análise antes de qualquer nova incorporação de arquivos de terceiros. O fallback é uma forma de continuar a identificação sem presumir autorização. Não retire imagens existentes nem reescreva histórico Git automaticamente; registre dúvidas de escopo e peça decisão sobre medidas de manutenção, caso necessário.

### 3.4. Empacotar a referência

- Empregue somente o quadro estático selecionado de uma imagem autorizada. Limite: 512×512 px, 512 KiB por PNG. Preserve transparência, proporções, cores, pixel art e enquadramento; não reconstrua arte. Não use nomes arbitrários.
- Exemplo de conversão de imagem comprovadamente autorizada e baixada, com ImageMagick (instalado no ambiente):

```bash
# Substituir caminho e nome pelo resultado confirmado do gerador.
entrada="/caminho/da/imagem-baixada.gif"
saida="web/assets/mobs/nome-exato.png"
test ! -e "$saida" && magick "${entrada}[0]" -trim +repage "PNG32:$saida"
magick identify "$saida"
```

- Se a origem já for PNG, a mesma conversão pode remover apenas margens externas, respeitando o conteúdo e sua permissão. Não estique ou aplique interpolação que descaracterize o sprite.
- Inspecione todos os arquivos individualmente e, para lotes grandes, visualize também uma montagem de conferência local. Não confunda montagem de validação com recurso final a distribuir.
- Registre em `docs/miniaturas.md` as novas referências com: nome LATAM exato, arquivo, link da página de origem, link direto da imagem quando disponível, identidade/variantes relevantes, créditos, autorização/escopo e versão. Registre os alvos não atendidos em CONTINUIDADE.md.
- O gerador `scripts/prepare-sprites.py` valida assinatura PNG, tamanho, dimensões, final do arquivo, rejeita APNG, nomes desconhecidos e colisões; gera `web/monster-sprites.js`. A aplicação reutiliza os arquivos entre placas e carrega sob demanda, inclusive em Minha rota. Não introduza hotlinks nem dependência de Internet para usar imagens sincronizadas.

## 4. Atualizar catálogo e preparar pacote

Para qualquer alteração em `web/`:

1. Confirme a versão atual de `web/quests.json` e incremente de forma coerente; lotes de imagens como os anteriores podem avançar o próximo minor da série 1.x (após 1.15.0, 1.16.0), correções pontuais podem avançar patch. Preserve `schema` e `minShell` quando não houver alteração de contrato. Atualize a data do catálogo, se pertinente, no formato ISO local.
2. Atualize a seção pertinente do README, as fontes e a continuidade. Documentação exclusiva fora de web/ não altera o pacote nem a versão.
3. Execute, a partir da raiz:

```bash
python3 scripts/manifest.py
python3 scripts/validate.py
for teste in scripts/test-*.js; do node "$teste" || exit 1; done
```

O primeiro comando chama o gerador de miniaturas e escreve o manifesto SHA-256; não edite esses arquivos gerados à mão. O validador confere a consistência da estrutura e os hashes. As cinco suítes JS existentes são test-web, test-mission-flow, test-route-engine, test-filter-engine e test-booster-engine. Se forem adicionados testes, execute-os também. Não pule falhas ou masque resultados.

Para inspeção web local (quando há checkout e servidor):
```bash
python3 -m http.server 8080 --directory web
```
Abra http://localhost:8080, confira placa/objetivos expandidos, lista/rota, filtros, busca, estado sem miniatura, responsividade, erros JS e carregamento dos arquivos. Se houver ambiente Android autorizado, teste sincronização, conservação de progresso e abertura offline após atualização. Declare explicitamente quais testes foram de fato executados; passar testes automatizados não prova que funcionou no dispositivo.

Não recompile o APK para alterações exclusivamente web. Somente para mudanças nativas/segurança/protocolo requeridas, siga as instruções de build do README (Java 17, Gradle 8.9, SDK 35 e Build Tools 35.0.0, conforme versão atual).

## 5. Publicação Git e verificação

- Antes de publicar, compare seu diff com a main verificada. Inclua apenas arquivos de escopo e as documentações atualizadas. Confirme que o manifesto corresponde explicitamente ao conteúdo do pacote. Não exponha dados locais de progresso ou imagens que não possam ser distribuídas.
- Com checkout, revise `git status --short` e `git diff --stat`, adicione explicitamente os arquivos envolvidos, faça um único commit descritivo (versão e escopo), publique via push normal para a main quando autorizado. Nunca use force push, reset destrutivo ou escreva sobre mudanças concorrentes.
- Sem Git CLI, o conector permite ler arquivo/base, criar blobs em UTF-8 (texto) ou base64 (binários), conferir SHA dos blobs, criar uma árvore sobre o commit/árvore base, criar um commit filho, comparar o diff, atualizar ref main sem force e com SHA esperado e verificar o novo head. Evite commits separados por arquivo. O cliente pode tentar sincronizar a qualquer instante.
- Após publicar, confira via leitura remota da main o commit, versão do manifesto, índice, arquivos e documentação de continuidade; compare SHA(s) e confirme que a referência mudou como esperado. Se o head tiver avançado, reconcilie sem sobrescrever.
- Ao usuário: informe versão, mudanças, cobertura, validações, lacunas reais e orientação de atualização dentro do APK (sem APK novo quando apenas web). Não diga que enviou ao dispositivo se apenas publicou no GitHub.

## 6. Protocolo de continuidade entre chats

Ao receber apenas “Continue”, siga AGENTS.md. Leia `docs/RETOMADA.md` e `docs/STATUS_VISUAL.md`, execute a próxima ação registrada e planeje as etapas seguintes. Ao concluir uma sessão:

1. Recalcule o estado com os arquivos reais e registre a versão atual, alterações, confirmação/limitações de testes, fontes, bloqueios e pendências.
2. Atualize as etapas realizadas e previstas. Escolha a próxima tarefa de forma específica: placa/arquivos/alvos, objetivo, modo de validação e critério de conclusão. Não escreva apenas “continuar melhorando”.
3. Acrescente uma entrada ao histórico, atualize RETOMADA.md com a única próxima ação e execute `python3 scripts/visual-status.py` e `python3 scripts/visual-status.py --check`.
4. Inclua a documentação no mesmo commit de trabalho; se for uma sessão apenas de planejamento, publique a documentação sem modificar o catálogo. Se a publicação não puder ocorrer, indique isso e mantenha as alterações recuperáveis.
5. Repita o próximo passo na resposta ao proprietário.

### Instrução de projeto ChatGPT para garantir a descoberta do Git

Caso o projeto ChatGPT não tenha uma orientação de retomada, acrescente este texto nas instruções do próprio projeto:

> O repositório oficial deste projeto é https://github.com/pabloerlis/Ragnarok-Eden (branch main). No início de cada chat de trabalho e sempre que eu disser apenas “Continue”, leia AGENTS.md, docs/RETOMADA.md e docs/STATUS_VISUAL.md na branch main. Execute o Próximo passo registrado, usando docs/MANUAL_IA.md. Ao concluir, mantenha estado, plano, pendências e Próximo passo atualizados no Git no mesmo commit e termine a resposta com o próximo passo. Use o Git como fonte de verdade, não a memória do chat. Preserve o fluxo de atualização sem recompilar o APK.

A instrução acima é uma ponte adicional para chats que não estejam automaticamente associados ao repositório; estes arquivos não alteram, por si sós, as configurações externas do ChatGPT.


### Importação de imagens privadas (1.22.0 / 1.22.1)
- A sincronização Git do conteúdo publicado é independente do importador: o proprietário toca apenas em **Atualizar**; nenhuma importação manual é exigida. O importador e o assistente são opcionais para arquivos locais extras.
- O importador em `web/private-visuals.js` aceita `{"schema":1,"images":[{"key":"npc:4541","name":"…","source":"https://ragnaplace.com/pt/ro/latam/npc/4541","imageSource":"https://render.ragnaplace.com/…","mime":"image/png","data":"BASE64"}]}`. As chaves começam por npc, mob ou item e seguem ID LATAM numérico; placas também são NPC. Valida origem por ID, assinatura raster e decodificação/dimensões. O formato não contém HTML/SVG executável.
- Importação transacional, cumulativa por chave, com progresso separado. IndexedDB `eden.visuals.v1` nunca integra manifesto web ou backup do personagem. Nenhuma consulta remota automática. Limpar apenas imagens por comando explícito. Manter cópia JSON privada dos lotes. No APK sem seletor, use os botões de copiar os lotes do assistente HTML (cada texto abaixo de 250 mil caracteres).
- Após a atualização, testar importação em navegador e telefone quando possível. Uma imagem só conta como disponível no dispositivo depois de importada; medir cobertura por alvos/IDs reais e distinguir os PNGs históricos.

### Auditoria e preparação incremental (lote 02)

- `scripts/audit-visual-inventory.py` lê somente o catálogo, episódios, índice histórico e as chaves dos lotes privados já existentes. Não exporta bytes de imagens. Para atualizar a fila, informe todos os pacotes anteriores, repetindo `--pack`:

```sh
python3 scripts/audit-visual-inventory.py --pack /caminho/lote-01.json --commit $(git rev-parse HEAD) --out docs/inventario-visual-lote-02.json --helper /caminho/assistente-local.html
```

- O HTML é gerado a partir de `scripts/visual-lot-helper.template.html`, funciona localmente e só prepara um JSON depois de receber um arquivo raster local, a ficha por ID e a procedência compatível com o importador 1.22.1. Não faz downloads de imagens nem instala no app. Não confundir chaves identificadas, chaves existentes num JSON e imagens efetivamente instaladas. A fila deduplica por tipo:ID e mantém os contextos de todas as missões.
- A partir de 1.22.1, o mesmo esquema 1 aceita fichas Database LATAM apenas para chaves `mob:ID`, com URL exatamente `https://latamro.com/monstro/ID/` (barra final opcional); as fichas RagnaPlace continuam aceitas por tipo/ID. URLs forjadas, IDs divergentes e domínios parecidos são rejeitados. `imageSource` permanece uma URL de origem registrada, sem requisição de rede, nas origens render/game.ragnaplace.com ou latamro.com.
- Para arquivo local ou captura própria, substituir o campo `imageSource` por `"provenance":{"type":"local","filename":"captura.png","description":"captura própria no Nidhogg","confirmed":true}`. Não usar ambos; não inventar URLs. `source` ainda identifica a ficha exata, `mime` e `data` mantêm o mesmo formato. A confirmação é uma declaração do usuário, não prova independente de identidade/permissão. O basename não deve incluir caminho; a descrição é obrigatória. Os limites e a transação IndexedDB são mantidos.
- A tela de importação contém a seção opcional **Preparar imagem avulsa (navegador)**, com busca de referências do catálogo e episódios, prévia raster, procedência e confirmação. Ela produz um JSON de uma imagem; a inclusão só ocorre com o botão Importar. O HTML de lote agora embute o mesmo módulo validador usado pelo app, processa múltiplos arquivos selecionados individualmente e exporta partes para colagem. Atualizar o app para 1.22.1 antes de importar o novo formato; manter o lote 01 e os anteriores.
- `EdenVisuals.stats().local` conta registros de procedência local efetivamente carregados; não se confunde com as imagens incorporadas no manifesto. Importação, atualização e remoção não alteram o backup dos personagens. Não baixar imagens automaticamente.


### Pacote visual offline incorporado (1.25.0)

`web/visual-bundle.json` segue schema 1 com `images` no formato do importador, mais `permission` obrigatório por registro publicado. O manifesto sincroniza o pacote com os demais arquivos; o WebView lê somente o JSON local, valida os dados, decodifica os rasters e exibe por tipo:ID. Não depende de URLs de imagens externas. Limite de 8.000.000 bytes (compatível com o shell), no máximo 1800 IDs únicos e 350.000 caracteres base64 por imagem. A ausência ou corrupção de um pacote não apaga o progresso nem os PNGs anteriores. Dados privados em IndexedDB têm prioridade e o botão de remover imagens privadas não remove o bundle. Validar origens e direitos antes de incorporar; não incluir lotes pessoais no Git.

A cópia pessoal HTML é gerada com `python scripts/build-personal-offline.py --pack ARQUIVO_PRIVADO.json --output /caminho/fora/do/repo/guia.html`. O gerador incorpora JSONs, JS, CSS e PNGs do pacote web, e o lote pessoal fornecido por parâmetro, com CSP sem requisições externas. Não publicar nem colocar o HTML no repositório. O teste de navegador utiliza imagens sintéticas, não o pacote pessoal. A cópia não compartilha automaticamente o armazenamento de personagens com o APK; usar backup JSON se for necessário transferir progresso. O botão Atualizar fica desabilitado na cópia pessoal.

## Pacote visual criptografado — APK-base 3

- Desde 1.26.1, **Configurações → Chave de criptografia → Carregar chave** é a entrada única, fora de Imagens. O callback de sucesso do APK-base 3 dispara a sincronização normal após recarregar o cache local; erro, cancelamento, cópia e remoção não iniciam atualização. Não criar uma chave por funcionalidade: novos formatos protegidos devem usar o mesmo cofre, preservando o protocolo e a chave pública do proprietário. O único formato protegido implementado hoje é o visual. Autenticação de Git privado é independente da chave de decifração.

- Formato separado do bundle público: `web/visual-encrypted.json` com
  schema 1, algoritmo `RSA-OAEP-256+A256GCM`, `wrappedKey` (RSA-3072,
  OAEP SHA-256/MGF1 SHA-256), `nonce` (12 bytes) e `ciphertext` (AES-GCM,
  tag de 16 bytes concatenada), todos Base64. AAD UTF-8
  `Ragnarok-Eden:visual-pack:v1`. Envelope inicial: `empty: true`.
- O proprietário gera e guarda o TXT privado PEM/PKCS#8 pelo seletor
  Android, ou importa um TXT nesse formato. O Android Keystore envolve
  a chave privada armazenada em preferências; a ponte nunca retorna essa
  chave ao JavaScript. O arquivo TXT externo é uma cópia de recuperação,
  não criptografada: deve permanecer sob controle do proprietário.
- A chave PÚBLICA (PEM/SPKI) pode ser copiada e usada por quem prepara um
  pacote. `python scripts/encrypt-visual-pack.py --pack PACK.json
  --public-key PUBLIC.txt --output ENVELOPE.json` gera ciphertext com uma
  chave de conteúdo aleatória por execução. Requer `cryptography`; apenas
  registros com autorização de publicação documentada são aceitos.
  Não incluir chave privada ou arquivos pessoais no Git e não tratar
  criptografia como autorização para distribuir recursos.
- Após decifrar, o bundle usa o validador raster e registro de permissão
  existente. Não é gravado em IndexedDB. Chave incorreta, pacote adulterado
  ou ausência da chave não prejudicam o catálogo e progresso. A prioridade
  é importação local, bundle criptografado e, por fim, bundle público.
- Limite do plaintext: 5.900.000 bytes; envelope até 8.000.000 bytes. O
  manifesto continua minShell 1; APKs antigos ignoram a função criptográfica.
  O Git público ainda permite baixar ciphertext; não promete ocultar
  imagens já públicas, confidencialidade contra root/debugger ou
  segurança se o próprio código confiável de atualização for comprometido.
- Antes de distribuir o APK-base 3, verificar CI, assinatura do APK anterior,
  testes físicos de geração/importação, decifração offline, chave errada,
  reinício e remoção. O backup do progresso não contém chave nem imagens.

## Atualizador incremental (APK-base 5)

Protocolo web permanece esquema 1 / minShell 1. `IncrementalUpdate.java` valida bytes locais, reaproveita por hard link ou cópia, procura fallback nos assets, baixa apenas faltantes com até oito workers e valida ZIP opcional por manifesto e SHA-256. A ativação continua por diretório staging e preferência ativa; arquivos anteriores não são modificados. O ZIP é gerado automaticamente em `.github/workflows/web-update-zip.yml` após push web na main, sem commitar uma segunda cópia binária. Imagens Git sob demanda continuam independentes. Nunca editar o manifesto manualmente; execute `scripts/manifest.py`. Para alterações do atualizador, execute `python3 scripts/test-incremental-update.py`, `node scripts/test-sync-progress.js` e acompanhe o workflow Android. Não simule resultado de teste físico. O release-base 5 é único; futuras alterações web não recompilam APK. A quantidade final é tamanho lógico, não bytes de tráfego da rede. Se Git tornar-se privado, reavaliar transporte autenticado: este fluxo usa origem pública atual.

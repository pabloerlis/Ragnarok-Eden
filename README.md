# Ragnarok Eden · Lab

Guia independente do Grupo do Éden para Ragnarok Online LATAM / Nidhogg, em português. Interface web responsiva e APK-base Android com dados locais.

## Retomada do projeto por IA

- [AGENTS.md](AGENTS.md): instruções permanentes, incluindo o comando **Continue**.
- [docs/RETOMADA.md](docs/RETOMADA.md): etapa atual, comandos e próximo passo (comece aqui ao receber “Continue”).
- [docs/STATUS_VISUAL.md](docs/STATUS_VISUAL.md): cobertura por placa e pendências, gerada automaticamente.
- [docs/CONTINUIDADE.md](docs/CONTINUIDADE.md): histórico das sessões.
- [docs/MANUAL_IA.md](docs/MANUAL_IA.md): procedimentos para pesquisa de alvos, miniaturas, dados, testes, publicação e atualização sem recompilar o APK.

A cada sessão, a IA deve ler esses arquivos no GitHub e atualizar a continuidade no mesmo commit das mudanças. Se o proprietário disser apenas **Continue**, a próxima etapa registrada deve ser executada. Ao final de cada sessão, deixe o próximo passo explícito tanto no Git quanto na resposta.

## Guias de acesso na caçada (v1.30.22)

Toque em **Quest indicada**, **Entrada por NPC** ou **Item de acesso** na ficha ou no mapa. O guia de desbloqueio documentado abre uma janela interna da mesma pilha, incluindo o roteiro/NPC e comandos de navegação disponíveis. Confirme o mapa depois de liberá-lo no jogo; o registro fica no personagem atual e não conclui a caçada. **Voltar** restaura a caçada ou mapa anterior. O comparador também abre o guia sem modificar seus filtros.

## Filtro por intervalo de níveis (v1.30.34)

Em **Placas → Nível → Intervalo de níveis**, informe o mínimo e/ou máximo (por exemplo, 160 e 190). Todos os níveis entre os limites, inclusive, aparecem imediatamente. Deixe um campo vazio para não impor aquele limite. A faixa combina com busca e demais filtros, é salva nas preferências/presets e não modifica o progresso. Missões acima do nível do personagem podem ser consultadas; aceitar em lote continua restrito às elegíveis.

## Atividades (v1.30.48)

Na barra principal, **Atividades** abre Liga dos Desbravadores, Instâncias, missões diárias, semanais e Episódios e quests. A página de instâncias lista apenas as quatro instâncias documentadas, com os mesmos registros da rota.

## Liga dos Desbravadores (v1.30.47)

Acesse **Atividades → Liga dos Desbravadores** ou **Minha rota → Liga dos Desbravadores**. 50 missões por ID LATAM (níveis 30–220), com objetivos de abate, EXP base/classe, moedas, retorno da instância, nível e requisitos disponíveis. Filtros por quadro, nível e busca; ordenação por XP/moedas/nível; adição individual ou em lote. Controle local separado de objetivos e entrega por personagem, com novo ciclo manual. Não confunde EXP da Liga com a recompensa original da instância; Ortus tem uma modalidade por ciclo. 54 IDs de monstros com fichas elementais, três alvos sem ID confirmado. Quadro D e NPCs ainda pendentes; 20 missões adicionais não têm quadro confirmado.

## Instâncias 17.2 (v1.30.46)

Em **Atividades → Instâncias** (ou Episódios → 17.2 → Extras e diárias), as quatro instâncias repetíveis têm roteiros, requisitos, recompensas, fichas de combate por modalidade e referências LATAM. Fazenda distingue a primeira recompensa da diária; Sweety exige 10 Núcleos após a vitória; Jardim Secreto apresenta o prêmio normal e o conteúdo aleatório H- do difícil; Ortus Aqua apresenta um modo por dia e a missão adicional de Jardineiras uma vez por ciclo. As recompensas não são somadas entre modos. Escolha a modalidade e adicione à Minha rota; a rota e o episódio compartilham o mesmo registro por personagem. Jardineiras tem marcação independente. Novo ciclo é manual; remover da rota não apaga as entregas. Recompensas de instância são exibidas separadamente, sem misturar com a EXP de campo ou a primeira entrega. Os códigos de mapas internos LATAM não foram confirmados; use os comandos de entrada. Identificadas 23 variantes de monstros com fichas de elemento, HP e EXP; suas imagens ainda não estão instaladas.

## Diárias da Estufa e Sauna (v1.30.44)

Em **Placas → Diárias → 17.2 · Mansão de Varmunt**, Brincando com Pitayas (150+) tem um único contador de 20 abates, da cor sorteada no jogo; as cinco fichas de combate são alternativas, não metas cumulativas. Entre Água Quente e Fria (130+) exige 10 Empregadas de cano, 10 Auxiliares de balde e 5 Peças de Autômata Quebrada inseridas no inventário (guia: 30%, taxa ativa não confirmada). Peixe de Água Fervida (130+) exige 15 Marc e 15 Carpa Escaldados. Links internos no episódio, pré-requisitos, EXP e recompensas por missão. Imagem dos Sais de Banho B ainda pendente.

## Transmissores e Biblioteca (v1.30.43)

Quatro diárias de nível 130 no grupo **17.2 · Mansão de Varmunt**: Transmissor sem Sinal (10 Comunicadores de Autômato), Limpeza na Biblioteca (20 Traças-de-Livro), Organizando Livros (20 Grimórios Errantes) e Coletando Sucata (20 Partes de Guardião). O comunicador é um item de missão que entra diretamente no inventário; a ficha da quest #17340 aponta 50%, enquanto o guia comunitário aponta 30%. Ambas as taxas são exibidas como divergentes, sem inventar uma quantidade de abates. Todos os recursos visuais diretos dessas quatro tarefas estão no acervo existente. Acesso aos pré-requisitos, links no episódio e buscas pela fonte dos itens na rota.

## Diárias da Mansão de Varmunt (v1.30.42)

Em **Placas → Diárias → 17.2 · Mansão de Varmunt**, as duas faxinas (130+) possuem três objetivos de 44 abates, mas apenas uma recompensa por conjunto. Interferência Bioeletrônica (180+) exige 10 Chips de Batata; a ficha da Sanare Viciada informa chance de drop base de 20%, sem meta de abates. Links no episódio preservam o checklist independente. Corrigido o alvo Bellare Elite #20688 (não #20699); as imagens exatas de Bellare, Sanare e da Faxineira ainda estão pendentes. As fichas de combate estão disponíveis.

## Diárias do Armazém Tártaro (v1.30.41)

Em **Placas → Diárias → 17.2 · Armazém Tártaro**, estão Limpeza do Armazém (160+, 20 Caçadores de Coração, 4.431.108 EXP base) e Vigiar o Subsolo (170+, 20 Almoxarifes, 5.974.540 EXP base). Aceite e entregue com Sibila no primeiro piso. Conclua Segredo no Armazém até o retorno final. O guia do episódio fornece acesso direto a cada ficha, sem alterar o checklist do episódio. A página específica informa dois Vales Varmida pelo Subsolo, a tabela geral informa um; confirme no jogo. Reutilizadas as imagens de ID exato do acervo já instalado.

## Purificação semanal do Labirinto (v1.30.40)

Em **Placas → Semanais** ou no guia de acesso do Labirinto, abra Purificação semanal (nível 170). Escolha o alvo recebido de Agnes, nunca as quatro opções juntas. A seleção define uma meta de abate, ficha de combate e recompensa de três itens específicos; EXP base 2.500.000 e EXP classe 1.625.000 por missão. A entrega é com Silvano. A escolha é salva por personagem, fica bloqueada após o abate e é limpa ao iniciar manualmente outro ciclo. Não há dia de reinício confirmado. A rota soma a EXP apenas uma vez por ciclo.

## Agência Ilusional (v1.30.39)

Em **Placas → Diárias**, filtre o grupo Agência Ilusional, ou abra a caçada diretamente no guia de acesso da Ilusão. As nove tarefas de nível 100–180 têm uma única meta de 100 abates no mapa indicado e EXP de missão. Cadastre-se com Joel em Prontera (47, 228). A fonte comunitária LATAM indica reinício às 4h; confirme no servidor antes de reiniciar manualmente o checklist. O segundo piso do Mar exige nível 180, e o segundo piso da Tartaruga exige 150. Fichas dos monstros do mapa ajudam a escolher munição e elemento, sem acrescentar objetivos. As diárias locais relacionadas são sugeridas separadamente; nenhum progresso é completado automaticamente.

## Diárias de Ursinho, Mar e Labirinto (v1.30.38)

Revisadas as 15 diárias: três do Ursinho, quatro do Mar e oito do Labirinto. **Amostra de Essências** acrescenta a coleta de 10 Essências Abismais com Jeremias no primeiro piso (140+). As recompensas de todas as 15 são exibidas, e o Labirinto indica Andrea para a retirada e Silvano para a entrega. Em **Acessos → Ilusão do Labirinto → Purificações semanais**, consulte as quatro alternativas, fichas de combate e recompensas; Agnes sorteia somente uma por semana. A seleção semanal entrou no planejador em 1.30.40, separada das diárias.

## Diárias de Lua, Gelo, Vampiro e Tartaruga (v1.30.37)

Treze diárias novas: 3 da Lua (nível 100), 1 do Gelo (120), 6 do Vampiro (130) e 3 da Tartaruga (150). O Gelo tem dois objetivos: reunir 10 Galhos Mortos, depois caçar 10 de **uma única espécie sorteada**; as quatro fichas são alternativas de consulta, não quatro objetivos. As caçadas de campanha usam o ID LATAM, preservando variantes e os multiplicadores corretos. A missão de diálogo da Tartaruga inclui o comando para Leiphen no segundo piso. Divergências das coordenadas de Antônio e Jojo estão indicadas; confira no jogo. As diárias do Vampiro e Lua têm reinício às 4h segundo guia comunitário; horário local do Gelo/Tartaruga não confirmado.

## Diárias de Luanda e Gêmeas (v1.30.36)

Em **Placas → Diárias**, cada uma destas Ilusões tem quatro missões de nível 160. As cinco novas coletas indicam os itens, quantidades, monstros com drop documentado e suas chances sem bônus. Luanda: solicitação no Quadro de Tarefas em `com_d02_i 238 266`; a história dos vórtices é opcional e as tribos alternam. Gêmeas: Mirko em `anthell02 177 190`, após completar a história. As oito diárias mostram EXP e uma Pedra Ilusional de recompensa.

## Monstros da placa avançada 130–190+ (v1.30.35)

Abra a missão e expanda **Monstros do mapa** para ver as fichas individuais, com elemento defensivo, fraquezas, resistências, imunidades e os dez multiplicadores. A janela do mapa também lista essas fichas. Nas missões de abates genéricos, os filtros de monstros e elementos consultam a população documentada; espécies presentes no mapa não são garantidas como alvos pelo servidor. O contador original permanece intacto. A auditoria encontrou 158 IDs em 35 mapas; 41 imagens existentes foram vinculadas por ID exato. Os 117 IDs restantes aparecem como pendentes e podem receber imagens pela importação privada.

## Comparador das Ilusões (v1.30.34)

Em **Acessos → Comparar mapas das Ilusões**, escolha o nível de acesso, elemento ofensivo e faixa de dano. Ordene os onze mapas pela população elegível, EXP base/classe média ponderada por abate, HP médio ou nível de entrada. Chefes/MVPs são excluídos por padrão; EXP não publicada é sinalizada e não entra na média. Os totais são dados documentados, não uma leitura ao vivo; não representam EXP/hora. Abra cada mapa para conferir a composição, EXP individual, grupos de respawn, fonte, acesso e comando /navi. Todos os 74 registros têm grupos documentados; divergências são mantidas separadamente. O tempo cadastral de MVP não confirma o intervalo real de surgimento. Em Luanda, as duas fases alternadas são exibidas separadamente para população simultânea, sem somá-las; médias agregadas são identificadas. As preferências do comparador não alteram o progresso. Em **Experiência**, alterne EXP bruta ou ajustada ao nível do personagem ativo. Dez mapas têm isenção de penalidade pelas notas oficiais; a tabela geral LATAM não é aplicada indiscriminadamente. Faixas de bônus positivo, Lua e chefes/MVPs não têm ajuste confirmado e ficam fora da média ajustada; EXP bruta e cobertura permanecem visíveis. Não considera bônus externos nem EXP/h.

Nos detalhes de cada monstro das onze Ilusões, expanda **Drops base** para consultar item, ID LATAM e chance cadastrada; valores de fontes divergentes, registros repetidos por slot, taxas desconhecidas e recompensas MVP separadas são sinalizados. Em **Acessos → Buscar drops das Ilusões**, use a barra fixa para pesquisar item, ID, monstro ou código de mapa. Resultados com correspondência exata do item primeiro, depois chance decrescente; acesse o guia sem perder a busca. As listas de drops nas fichas só são montadas quando abertas. 70 IDs de monstro, 504 registros normais e 9 MVP. Não estima bônus, preços, EXP ou drops por hora; drops adicionais específicos dos onze mapas também aparecem separadamente nas fichas e na busca, com 74/74 pares pesquisados (9 sem publicação). Divergências de população ficam fora dos resultados. Taxas alternativas, incluindo as duplicidades do Ursinho, são exibidas sem soma nem hipótese de taxa ativa.

### Encontros especiais (v1.30.34)

As fichas de 14 encontros especiais (oito MVPs, Bomi, Veritas e quatro Noviços do Caos) aparecem em **Encontros especiais** no mapa e no comparador, separadas da população regular. Consulte atributos, fraquezas, habilidades, drops e condições de invocação documentadas (não confirmadas no Nidhogg). O Bafomé Caótico lista os quatro Noviços por ID de combate; a classificação, alcance e comportamento publicados em segunda fonte LATAMRO são exibidos; lacunas não são presumidas. Eles também aparecem na busca de drops, sem quantidade ou respawn presumido. Nenhum entra nos totais nem nas médias de EXP por abate, inclusive com a opção de chefes regulares ligada.

## Imagens offline (v1.22.1)

A importação privada é opcional: para o conteúdo publicado no Git, basta **Atualizar** no APK. Não é preciso preparar ou importar manualmente imagens para receber uma atualização. Para incluir arquivos locais adicionais, em **Configurações → Imagens → Importar pacote de imagens**, selecione o JSON ou cole o texto de um lote. Desde 1.22.1, são aceitas fichas de monstros do Database LATAM por ID exato e arquivos locais com procedência explícita; os pacotes 1.22.0 continuam válidos. No navegador, abra **Preparar imagem avulsa**, busque a entidade pelo nome/ID, selecione o arquivo raster, informe sua procedência, confira a prévia e toque em Preparar JSON e depois Importar. O app usa somente fichas já cadastradas e não consulta imagens pela rede. Para capturas, recorte primeiro para os limites de 1024 × 1024 e 262.500 bytes. O assistente externo de lote pode preparar vários arquivos e exportar partes JSON para colagem no APK. A importação associa o ID LATAM exato à miniatura, mantém os lotes anteriores e armazena os dados separadamente do progresso. A interface mostra a cobertura neste dispositivo. O APK existente aceita atualização web; quando o seletor de arquivos não funcionar, use a colagem. Mantenha cópias dos lotes; limpar dados/desinstalar o aplicativo pode apagar as imagens. Em seguida, as imagens aparecem nas placas, missões e episódios, mesmo offline.

## Imagens offline (v1.25.0)

As imagens presentes no dispositivo são exibidas diretamente ao lado dos NPCs, monstros e itens. Quando ausentes, a UI informa "Imagem não instalada"; a ficha externa não representa cobertura visual. `web/visual-bundle.json` é o pacote visual local do atualizador, carregado automaticamente do mesmo pacote verificado do Git; cada imagem publicada exige identidade exata, raster e registro de autorização. A versão inicial contém zero imagens adicionais neste bundle. Os 159 PNGs históricos continuam no manifesto. Os pacotes pessoais existentes continuam em IndexedDB, separados do progresso, e têm prioridade sobre o bundle.

O script `scripts/build-personal-offline.py` oferece uma cópia HTML **privada e independente do APK** para um pacote visual pessoal existente, sem publicar o pacote. Não colocar entradas ou saídas pessoais no Git. Na cópia pessoal a interface, catálogo, guias e imagens são incorporados no único arquivo, sem requisições externas; o armazenamento de progresso é do navegador, separado do aplicativo Android.

## Episódios e quests (v1.24.0)

- **Episódios → 17.1 · Ilusión**: seis fases da história, 40 passos individuais marcáveis, níveis de acesso/equipamento, NPCs, comandos /navi copiáveis, instruções das três instâncias da campanha e liberações.
- **Extras e diárias**: Procurando Patrick (cinco passos, 20 Núcleos COR), Ocupação OS (seis passos de história, recompensa e liberação da repetível), quatro diárias, Memorial COR e Missão OS repetível. A marcação das diárias é manual por ciclo e pode ser reiniciada sem apagar a campanha.
- **Equipamentos**: Ilusión normal A/B, Armas OS, módulos e Grácil, custos e NPCs. Ilusión normal e de Apoio do Booster são conjuntos distintos. A campanha (nível 110, Terra Gloria ou passe) é separada do nível de uso das peças Ilusión/OS (130).
- **17.2 · Legado do Sábio**: nível 130 após 17.1, seis fases e 41 passos da campanha, cinco missões complementares (30 passos), 16 cartões de atividades repetíveis, incluindo as quatro instâncias. Os níveis específicos das atividades e dos equipamentos aparecem no guia; passos e diárias ficam indisponíveis abaixo do nível exigido.
- **Automatron**: evolução dos equipamentos Ilusión comuns, Automódulos, refinadores, armas do Pecado (150) e distinção das peças de Apoio. O conjunto comum requer nível 160. As duas tabelas comunitárias de preços em Vale Varmida divergem e ficam identificadas; confirme o menu de troca no Nidhogg.
- **16.1 · Banquete Real**: nível 100 e visita ao Novo Mundo; 27 passos de campanha, sete missões complementares (44 passos), 16 cartões repetíveis e instâncias, incluindo Salão de Ymir e Fortaleza Voadora. Equipamentos Nobres por 10 Marcas de Honra, 36 opções de armadura por habilidade/classe, capas, botas, anéis e ticket de refino.
- **Acessos independentes**: Novo Mundo (nível 80, 50.000 zenys, quatro passos) ou Outra Dimensão (nível 70, materiais, 18 passos). Basta uma rota; cada checklist tem progresso próprio, sem abas de equipamento ou diárias vazias.
- **16.2 · Terra Gloria**: nível 100 após Banquete Real; seis fases, 33 passos, quatro missões complementares (20 passos), 18 cartões de diárias/instâncias e seis cartões de equipamentos, incluindo a Base Militar, Laboratório Werner, códigos dos aparatos e 36 opções de armadura Ilustre. Uso dos Ilustres no nível 125; 10 Brasões de Honra por peça. A conclusão encaminha para Ilusión no nível 110.
- Os passos têm IDs estáveis e ficam em `profiles[personagem].episodeChecks` no backup local; não são misturados à rota de caçadas do Éden. O catálogo de 343 missões permanece intacto. Tudo funciona com o pacote web local; links de referência são abertos somente por ação do usuário.
- O arquivo `web/episodes.json` permite ampliar o seletor com novos episódios, sem alterar o catálogo de placas ou o APK. As indicações são pesquisadas em fontes LATAM, não consultam a conta do jogo.

## Progresso de atualização (v1.17.1 / APK-base 2)

- O cabeçalho exibe a etapa atual, uma barra de progresso e o ícone de atualização animado. O APK-base 2 informa bytes recebidos, total do manifesto, arquivos verificados e arquivo corrente; o percentual mede a transferência, **não** o tempo total. Validar e instalar continuam sendo etapas distintas mesmo com os dados em 100%.
- No APK-base 1, a interface usa uma barra indeterminada sem inventar percentual; a camada nativa antiga só informa o resultado final. O pacote web mantém `minShell: 1`. Para progresso completo, é necessário instalar o APK-base 2 uma única vez, disponível em [Actions](https://github.com/pabloerlis/Ragnarok-Eden/actions/runs/51932129656), desde que a assinatura seja compatível. Exporte o backup antes; não desinstale o APK anterior sem backup. Depois, as atualizações apenas web continuam pelo botão Atualizar.
- O protocolo preserva a origem WebView, as verificações SHA-256, o armazenamento local e a instalação em staging. A interface bloqueia o botão durante a operação, mostra falhas/versão atual e restaura o último resultado após recarregar a WebView.

## Voltar do Android (v1.30.2 / APK-base 6)

- No APK-base 6, o voltar do sistema (botão ou gesto) espelha o botão **Voltar** das janelas: fecha primeiro o diálogo aberto (novo personagem, backup, importar imagens, limpar rota), depois volta uma janela de missão pela mesma navegação do aplicativo e só sai quando não há mais nada aberto. Nas bases anteriores, o voltar do Android sai do aplicativo; o botão interno segue funcionando em todas as versões.
- O mecanismo é o histórico do próprio WebView (mesmo documento, `pushState`/`popstate`) mais o gancho `window.edenAndroidBack` do conteúdo; o pacote web 1.30.2 é compatível com as bases antigas — o comportamento novo aparece ao instalar o APK-base 6 (release `v6.0.0-lab`), com o mesmo botão **Atualizar** para o conteúdo.

## Correção de nomenclatura de BioLab (v1.16.1–1.16.2)
- A caçada especial nível 130 exibe **Laurell Weinder Alfa — Cobaia Mago**; buscas pelos nomes alternativos Laura Wendell Alfa e Laura Wendel Alpha também encontram a missão. O objetivo exato, o ID e o progresso permanecem inalterados.
- A variante Alfa tem 3 exemplares cadastrados no BioLab 2, com respawn de 3 min nas bases LATAM; a nota do objetivo diferencia a população do mapa da meta da caçada especial, que ainda depende de confirmação em jogo. A Cobaia Mago regular exige 30 abates.

## Regra de cobertura visual (v1.20.1)

- O objetivo é exibir a imagem correta de cada NPC, monstro, variante, placa, chefe, item e equipamento relevante no próprio guia, não somente um link externo.
- O app aceita miniaturas locais autorizadas de NPCs e placas por ID exato. A cobertura atual permanece 159/345 monstros, 0/149 pontos de NPC/objeto e 0/7 placas com imagem local. Desde 1.21.0, episódios também têm inventário estruturado de entidades em texto livre (23 referências 17.1, 51 referências 17.2, 112 entidades 16.1 incluindo um PNG existente, 101 fichas e 10 identificações pendentes). O 16.2 adiciona 192 entidades estruturadas (3 PNGs existentes, 122 fichas e 67 identificações pendentes). Inventário parcial: não representa todos os NPCs, itens e objetos mencionados. Links são fallback, não imagens incorporadas.
- Recursos adicionais dependem de identificação e autorização compatível com o guia; o pacote mantém o uso offline, e a expansão total deve respeitar os limites do shell (300 arquivos/32 MiB).

## Referências visuais complementares (v1.19.0)
- Todos os 345 alvos de caça nomeados do catálogo têm recurso de consulta: 159 miniaturas existentes offline e 186 fichas LATAM online com IDs específicos. Inclui placas regulares, campeões e caçadas diárias. Objetivos genéricos não recebem imagem inventada.
- As sete placas regulares/especial têm link para ficha visual e comando /navi no menu expandido. As missões e o episódio 17.1 exibem links online para NPCs em 27 posições verificadas até a versão 1.19.0, incluindo os pontos das cinco diárias/repetíveis do episódio. A versão 1.20.0 adiciona 59 pontos para o 17.2 (86 posições totais).
- Links são voluntários; exigem Internet e não embutem imagens externas. Nenhum novo PNG foi publicado. As missões, IDs, filtros e progresso permanecem intactos. Fontes e bloqueios em [Miniaturas de referência](docs/miniaturas.md).

## Miniaturas de monstros (v1.15.0)
- Uma miniatura 2D do visual clássico de PC por alvo, exibida ao expandir a missão nas placas e na rota, com carregamento local após sincronizar.
- Placas 1–39: 11/14; 40–69: 33/53; 70–99: 39/62; 100–110: 26/42; 120–140: 37/53; 130+: 14/14 monstros identificados (objetivo genérico sem imagem). Total: 159 imagens clássicas distintas, 20 novas nesta versão. Fontes, créditos e condições em [Miniaturas de referência](docs/miniaturas.md).

## Busca em tempo real na rota (v1.10.2)
- Campo próprio em **Minha rota**: filtra somente missões aceitas por nome da missão, monstro/alias ou nome/código do mapa; combina termos parciais sem distinguir acentos e maiúsculas.
- O filtro é visual e temporário (na sessão): não altera o catálogo, os objetivos, a seleção manual nem o progresso. Pode ser limpo com ×; preserva o estado da busca ao trocar entre checklist, expedição e guia.
- A expedição, o guia e a cópia da sequência de mapas usam as missões pendentes que correspondem à busca.
## Nomes dos alvos de BioLab (v1.10.1)
- As 12 missões regulares de caça de BioLab 2 e 3 exibem o nome exato do monstro LATAM antes do título antigo da missão (Cobaia...). Os IDs e objetivos não foram alterados, preservando o progresso.
- Nomes conferidos nos mapas LATAM [lhz_dun02](https://ragnaplace.com/pt/ro/latam/map/lhz_dun02) e [lhz_dun03](https://ragnaplace.com/pt/ro/latam/map/lhz_dun03).

## Seleção múltipla e organização de rota (v1.10.0)
- Use **Selecionar placas** para combinar várias placas e os demais filtros. Adicione as missões elegíveis em lote; o nível mínimo e o progresso anterior são respeitados.
- **Minha rota → Organizar rota** vale para o checklist, expedição e guia. Opções por XP de missão individual, XP por mapa, placa, nível, alfabética, XP/abate, elemento e proximidade.
- O modo de menor deslocamento usa o grafo dirigido de portais, solução exata para conjuntos pequenos inteiramente conectados e busca heurística para os demais. Caminhos conhecidos, quantidade de conexões e lacunas são separados; isto não é uma garantia de tempo real, acesso nem trajeto fisicamente mínimo.
- Placas e XP são os dados já existentes no catálogo; não foram criados novos mapas ou portais.

## Como usar

- **Placas:** abra as pequenas placas da lista e expanda apenas as missões que desejar. Por padrão, a lista usa o nível base do personagem; a busca por texto inclui missões acima desse nível, destacadas como indisponíveis, sem ignorar os filtros explícitos. Escolha “Todos os níveis” ou um nível exato para planejar o futuro. Aceite em lote por placa, por nível em todas as placas ou por filtros; a elegibilidade indica nível mínimo atingido. Em “Mais filtros”, combine níveis, elementos, monstros-alvo, mapas, região, tipo, acesso, estado, evidência de mapa, XP mínimo e proximidade de um mapa de referência.
- **Minha rota:** planeje as missões aceitas por proximidade documentada/agrupamento, XP base/classe por etapa ou elementos. Copie a sequência de /navi, marque os objetivos e entregas. O progresso permanece no dispositivo por personagem. Para começar do zero, use “Limpar toda a rota” no início da tela Minha rota e confirme; isso apaga as missões, objetivos e entregas locais do personagem ativo, sem alterar os demais personagens ou filtros. “Reiniciar objetivos” mantém as missões na rota.
- **Acessos:** consulte requisitos documentados, NPCs e comandos de navegação copiáveis. A Ilusão da Tartaruga (nível 150) tem roteiro independente, com 11 etapas e dois andares, pesquisável sem adicionar missões às placas.
- **Atualizar:** no Android, baixa do GitHub os arquivos da aplicação e do catálogo, valida SHA-256 e só ativa a versão depois da validação. Se a conexão falhar ou o pacote estiver inconsistente, preserva a versão anterior.
- Sem conexão, o APK usa o pacote local instalado. O aplicativo-base (Java/WebView) só precisa recompilar se houver alteração da camada nativa, da segurança ou do protocolo de atualização.

## Builds e guias de evolução (v1.9.1)

- **Builds**, na navegação principal (ou Placas → Ferramentas → Guias de evolução): primeiro guia de classe, Guardião Real (RG) / Guardião Imperial mágico com Booster (níveis 1–240), baseado no vídeo de Tavitto Aqui de 23/12/2026.
- Ao abrir o guia, a aba Build exibe imediatamente a prioridade de atributos e habilidades para o nível do personagem e permite abrir a distribuição completa. Na aba Rota, a etapa inicial é selecionada pelo nível do personagem; escolha qualquer faixa para consultar o futuro sem alterar o perfil. As abas Rota, Build, Equipamentos e Dicas separam o conteúdo; detalhes são expansíveis.
- Quando um mapa recomendado tem código confirmado, o guia lista as missões do catálogo que compartilham exatamente esse código, incluindo caçadas repetíveis. Cada missão pode ser adicionada individualmente ou em lote, somente se for nova e elegível pelo nível do personagem. A ação é local e não executa nada no jogo. Conferir acesso e crédito dos objetivos continua sendo necessário.
- O guia inclui referências temporais ao vídeo e diferencia recomendações de terceiros de dados de missão documentados. Não é uma build universal, nem uma previsão de XP/hora ou garantia de preços.
- Dados em `web/booster-guides.json`, motor em `web/booster-engine.js`, interface em `web/booster-ui.js`. A arquitetura permite adicionar guias de outras classes sem alterar o catálogo ou o formato dos backups.

## Filtros combináveis (v1.5)

Selecione várias opções em cada categoria (OU) e combine categorias diferentes (E). Ao combinar monstro e elemento, ambos devem pertencer ao mesmo objetivo. Proximidade usa apenas conexões dirigidas cadastradas (0 = mesmo mapa); não estima distância física. Filtros ativos aparecem como chips removíveis e a aceitação filtrada inclui todos os resultados elegíveis, mesmo os não expandidos.

## Aproveitamento de mapa (v1.27.5)

Ao abrir uma missão, **Missões relacionadas** sugere objetivos de outras placas e caçadas no mesmo mapa exato, abates compartilhados e itens relacionados por drop confirmado. Os dois primeiros alvos aparecem na prévia; expanda para ver os motivos, nível, mapa e adicionar individualmente à rota. Entregas de itens permanecem separadas da caça e não consomem o mesmo item duas vezes. A base de drops é parcial e verificável em `quests.json/dropRelations`; confirme os contadores no jogo. O filtro de caçadas extras anterior permanece disponível.

## Caçadas complementares (v1.8.0)
- 22 caçadas da Sociedade de Monstros (80 monstros elegíveis por mapa, reinício diário ou por 3 Águas Minerais).
- 17 caçadas diárias documentadas nas Ilusões do Ursinho, Mar, Gêmeas, Luanda e Labirinto.
- Associação por código de mapa confirmado; indicador na missão do Éden, lista expansível de caçadas extras com NPC e botão para adicionar à rota.
- Filtro combinável por existência de caçada extra no mapa e pelo nível atual. Progresso de cada ciclo é manual; confirme a disponibilidade no jogo.
- Não é um inventário completo de todas as diárias do LATAM. Caçadas semanais aleatórias, eventos e objetivos de coleta não foram incluídos nesta expansão.

## Assistente de evolução (v1.7.0)

- **Placas → Ferramentas:** Planejar XP, seleção múltipla, favoritas e filtros salvos. A busca tolera pequenos erros quando não encontra correspondência exata e indica resultados aproximados. A lista contínua ou por placas, densidade compacta/padrão/confortável e tema escuro/claro/automático são escolhidos em Exibição. As preferências e favoritos ficam no dispositivo.
- **Planejar XP:** nível desejado delimita os níveis mínimos das missões; não é uma previsão de chegada ao nível. Priorize XP base/classe por abate solicitado, recompensa, proximidade registrada ou outros objetivos no mesmo mapa. Índice de XP/abate = recompensa da missão / total de abates solicitados, apenas para caçadas com contagens e recompensa conhecidas. Não estima XP/hora, tempo, bônus, densidade dos monstros nem XP de abates. Missões futuras estão sinalizadas e só podem ser planejadas explicitamente.
- **Minha rota → Guiada:** próxima etapa pendente, comandos /navi, objetivos individuais e recompensa. Agrupa objetivos de alvo idêntico em um único mapa, se eles existirem; exibe tanto a maior contagem (se houver crédito simultâneo) quanto a soma (se não houver). Nunca confirma automaticamente objetivos do jogo. Múltiplos mapas são tratados como ambíguos. Ao concluir os objetivos da etapa, o guia mostra outra etapa pendente ou oferece as entregas.
- **Rotas salvas:** modelos nomeáveis, duplicáveis e reutilizáveis em outros personagens. Adicionar modelo soma missões sem substituir progresso já registrado. Modelo guarda as IDs, não o progresso.
- **Acessos → Meus mapas liberados:** confirmação manual, independente por personagem. Guia e planejador podem limitar a recomendação aos mapas marcados; múltiplos mapas exigem confirmação de todos. Não consulta o servidor.
- **Desfazer remoções:** restaura a última remoção (inclusive limpeza total) deste personagem na sessão atual, sem sobrescrever registros existentes. Fechar/recarregar o aplicativo encerra esse histórico temporário; use backup para recuperação durável.

## Ordenação por placa (v1.6.1)

Dentro de cada placa aberta, selecione “Ordenar” para classificar as missões por XP base/classe (maior ou menor primeiro), nome A–Z/Z–A, nível ou mapa. Cada placa conserva sua preferência no dispositivo. “Ordem geral” reaplica a ordem selecionada nos filtros. A classificação acontece antes da paginação, não altera filtros, elegibilidade, lotes ou progresso e coloca recompensas desconhecidas no fim.

## Interface minimalista (v1.6)

O salão 3D foi removido; o catálogo abre direto nas placas. A interface usa divulgações progressivas: personagem, filtros combináveis, XP mínimo, proximidade e configuração da expedição são recolhíveis. Em Exibição, escolha 6, 12 ou 24 itens por página, ou todos; a paginação também vale para a expedição, e os lotes e a cópia de /navi incluem todas as páginas. A rota tem abas Checklist/Expedição, sem renderizar o conteúdo da outra aba. Acessos permite buscar por mapa, missão ou monstro entre os requisitos registrados. Aceitar todo o catálogo ou aceitar fora dos filtros solicita confirmação. O catálogo e o progresso não foram alterados.

## Interface compacta (v1.4)

Em **Expansões**, escolha quantas placas e quantas missões/etapas podem permanecer abertas simultaneamente. Ao atingir o limite, fechará o item aberto há mais tempo; “Sem limite” mantém todos os itens abertos. As preferências ficam no dispositivo e são preservadas durante atualizações.

## Estrutura

- `web/index.html`, `web/styles.css`, `web/app.js`, `web/route-engine.js`, `web/filter-engine.js`: aplicação web sem WebGL nem dependências externas.
- `web/quests.json`: catálogo de 381 entradas (304 do Éden e 77 missões complementares).
- `web/manifest.json`: arquivos, tamanho e hashes SHA-256 para atualização.
- `android/`: projeto Gradle do aplicativo-base Android.
- `scripts/manifest.py` e `scripts/validate.py`: geração e validação do pacote de conteúdo.

## Atualização sem novo APK

1. Edite os arquivos em `web/`. Para dados, mantenha IDs de missão estáveis para preservar progresso; incremente a versão do catálogo quando pertinente.
2. Execute `python3 scripts/manifest.py`, `python3 scripts/validate.py` e `node scripts/test-web.js`. Execute `node scripts/test-mission-flow.js` e `node scripts/test-route-engine.js` e `node scripts/test-filter-engine.js`. Execute também `node scripts/test-booster-engine.js` e a suíte de qualidade web em navegador antes de publicar.
3. Publique o pacote validado em um único commit na branch `main`, incluindo o manifesto. Evite atualizar arquivos remotamente um por um: clientes podem encontrar uma combinação de versões e rejeitar a instalação.
4. No APK, toque em **Atualizar**. O aplicativo valida e instala a nova versão em armazenamento privado, usando a mesma origem da WebView para preservar o progresso.

O APK consulta somente o conteúdo deste repositório público por HTTPS. Não há contas, senhas ou progresso de jogadores no GitHub.

## Build e teste

Requer Java 17, Gradle 8.9, Android SDK 35 e Build Tools 35.0.0.

```sh
python3 scripts/manifest.py
python3 scripts/validate.py
gradle -p android assembleDebug
```

A pipeline do GitHub Actions (quando autorizada) compila o APK inicial e disponibiliza um artefato e uma release. A compilação é acionada somente quando a camada Android ou o workflow muda. Não é necessária para mudanças de conteúdo.

Para abrir a versão web localmente:
```sh
python3 -m http.server 8080 --directory web
```
Acesse http://localhost:8080.

## Cobertura e qualidade dos dados

Referências: [catálogo comunitário Grupo do Éden](https://ragnaplace.com/pt/ro/wiki/browiki/Grupo_do_%C3%89den) e [atualização oficial LATAM de 03/02/2026](https://ro.gnjoyamericas.com/pt/news/notice/259). As entradas são informações de jogo — nomes, objetivos, quantidades, recompensas — e não uma reprodução de texto narrativo ou imagens do jogo.

A primeira versão importa as faixas documentadas de 1 a 190+, inclui especiais e entregas. Nem toda associação de monstro a mapa ou pré-requisito foi confirmada diretamente no servidor Nidhogg; sugestões e acessos não confirmados são marcados. Para caçadas especiais, a quantidade não consta da tabela consultada e não foi inventada. Os acessos são classificados como atalhos por NPC, quest, item, sem requisito indicado ou não confirmado — ausência de requisito na tabela não prova acesso livre. Mapas com evidência comunitária não equivalem a acesso garantido no personagem. A lista não é consultada ao vivo no servidor.

### Referências oficiais incorporadas na revisão de 20/12/2026

- [03/02/2026 — organização das missões avançadas e cinco atalhos de acesso](https://ro.gnjoyamericas.com/pt/news/notice/259).
- [01/09/2026 — opção de aceitar juntas as missões de uma placa](https://ro.gnjoyamericas.com/pt/news/notice/408).
- [30/09/2026 — novo quadro avançado 130–190, em intervalos de dez níveis](https://ro.gnjoyamericas.com/pt/news/notice/435).
- [28/04/2026 — reformulação da Torre de Thanatos e requisitos de andares](https://ro.gnjoyamericas.com/pt/news/notice/321).
- [10/12/2026 — encerramento do bônus sazonal de EXP do Éden](https://ro.gnjoyamericas.com/pt/news/notice/466).

As notas publicadas não enumeram todas as missões e contagens da interface do jogo. Elas são usadas junto com o catálogo comunitário e dados de monstros/mapas LATAM; divergências e rotas sem confirmação devem permanecer sinalizadas. Consulte o registro de revisão em `docs/`.

### Planejador de expedição (v1.3)
O app registra a aceitação **localmente**, sem automatizar comandos no jogo. O roteiro considera exclusivamente as missões em andamento, agrupadas por mapa(s) ou elementos conhecidos; as prontas permanecem no checklist de entrega. Não confunda agrupamento por região ou códigos de mapa com distância física. Conexões documentadas representam saltos conhecidos, não tempos de viagem ou uma rota ótima garantida. Mapas múltiplos exigem confirmação no jogo. Preferências elementais não excluem missões; propriedades não documentadas ficam sinalizadas.

### APK-base 5 — atualização incremental (1.27.9)

- A cada toque em **Atualizar**, compara os hashes SHA-256 reais dos arquivos locais ao novo manifesto. Reaproveita arquivos íntegros do pacote instalado ou do APK; na mesma partição, usa hard links para evitar cópia/gravação desnecessária. Arquivos ausentes, alterados ou corrompidos são baixados, até oito em paralelo.
- Quando faltam pelo menos 24 arquivos e metade do tamanho integral, tenta primeiro o ZIP comprimido publicado automaticamente no release `web-update`. Confere o manifesto incorporado e todos os hashes; se o ZIP estiver atrasado, indisponível ou inválido, usa arquivos individuais. O pacote é opcional e pode ser reconstruído com `python3 scripts/build-update-zip.py /tmp/web-package.zip`.
- O progresso mostra reaproveitamento, download e validação; a mensagem final informa quantidade e tamanho lógico dos arquivos reaproveitados e novos/alterados (não confundir com tráfego comprimido do ZIP). Versão em uso, rota, personagens, chave e cache de imagens ficam separados da preparação. Não há novo APK para alterações de conteúdo após migrar para o base 5.
- APK: [release 5.0.0](https://github.com/pabloerlis/Ragnarok-Eden/releases/tag/v5.0.0-lab). Exporte o backup e conserve o TXT privado fora do app antes da migração. Builds debug podem ter assinatura diferente; não desinstale sem preservar dados. O APK-base 4 continua aceitando o conteúdo, porém com o sincronizador antigo.

### Limites do atualizador Android

O atualizador verifica integridade (SHA-256), limites, protocolo HTTPS e arquivos obrigatórios antes de ativar uma versão. Isso não é uma assinatura criptográfica independente da conta GitHub; a confiança permanece na origem do repositório. A validação de regressões antes de publicar é indispensável, pois o shell atual não faz rollback automático após a ativação de um pacote cuja lógica web apresente erros. Melhorias da camada nativa exigem um novo APK. O manifesto mantém o esquema 1 e minShell 1; o APK-base 2 acrescenta eventos de progresso sem mudar os formatos de catálogo ou backup.

Não afiliado à Gravity. Ragnarok Online pertence aos respectivos titulares.

### Chave de criptografia do aplicativo (1.26.1 / APK-base 3)

Em **Configurações → Chave de criptografia → Carregar chave**, selecione uma única vez o TXT privado RSA-3072/PKCS#8 compatível com o APK-base 3. A importação bem-sucedida inicia **Atualizar** automaticamente e desbloqueia os pacotes compatíveis publicados para a mesma chave, inclusive nas próximas sincronizações. Não é preciso importar imagens manualmente nem repetir a chave. A seção opcional **Gerenciar chave** contém geração, cópia pública e remoção. Se a rede falhar, a chave permanece armazenada; basta tocar em Atualizar quando a conexão voltar.
O arquivo privado é escolhido pelo proprietário no seletor de documentos
do Android; guarde-o offline. O aplicativo envolve a chave localmente com
uma chave AES-256 do Android Keystore. Nunca envie o TXT privado ao Git.

Em **Gerenciar chave**, use **Copiar chave pública** para transferir exclusivamente a chave pública
ao responsável pelo empacotamento. Para imagens com autorização de
publicação documentada, `scripts/encrypt-visual-pack.py` cria um envelope
RSA-OAEP-SHA256 + AES-256-GCM para aquele dispositivo. O pacote é
`web/visual-encrypted.json`, incluído no manifesto normal; a partir do
APK-base 3, Atualizar baixa o envelope e a chave local permite a exibição
offline. O formato anterior de importação de imagens e o progresso
continuam separados. O envelope inicial é vazio. O primeiro tipo de conteúdo protegido é o pacote visual; futuras categorias devem reutilizar a mesma chave global, com suporte explícito de formato no atualizador.

O ciphertext pode ser baixado por qualquer pessoa se o Git for público,
mas a chave privada correspondente é necessária para decifrá-lo.
Criptografia não confere permissão para redistribuir recursos. O algoritmo
não autentica o editor do repositório; mantenha a conta e o fluxo de
atualização protegidos. Se as imagens já estavam publicadas em claro,
a criptografia posterior não remove cópias nem histórico. O shell atual
consulta o endpoint público; tornar o repositório privado exige resolver
a autenticação da sincronização separadamente.

### Pipeline visual incremental

A manutenção de miniaturas agora usa `python3 scripts/visual-pipeline.py plan --next 15` para obter a fila deduplicada, e `build` para preparar e validar os rasters aprovados em lote, com cache por SHA-256, mesclagem, opção de cifragem e atualização do manifesto. Veja [o procedimento completo](docs/PIPELINE_VISUAL.md). O registro de fontes começa vazio, sem novas imagens ou credenciais publicadas.

### APK-base 4 — imagens individuais no Git sob demanda (1.26.2)

PNG de uma entidade aparece diretamente ao abrir a missão, sem transferir todos os arquivos durante a atualização do catálogo. A camada nativa solicita o arquivo listado no GitHub, valida SHA-256 e conserva os bytes localmente para uso offline. Em **Configurações → Imagens → Baixar todas as imagens do Git**, faça o pré-download de todos os PNGs cadastrados, com andamento e falhas reais. As 159 miniaturas históricas continuam no Git; arquivos novos ficam em `visuals/`, identificados por tipo/ID, e o catálogo somente recebe o índice. O APK-base 4 não inclui miniaturas diferidas; o APK anterior segue compatível com o manifesto. Após o novo APK-base, não recompilar por adição de imagem: publicar bytes e índice juntos no Git. Nenhuma imagem é enviada do dispositivo.


### Recuperação de imagens — 1.26.3

O APK-base 4 apresentou falhas sistemáticas ao solicitar as miniaturas diferidas em um dispositivo real. Na versão 1.26.3, **Atualizar** instala os 159 PNGs existentes (aprox. 1 MB) pelo sincronizador normal, com tamanho e SHA-256 verificados. Não é preciso trocar o APK. Em Ajustes → Imagens → Verificar imagens baixadas, o app confere as respostas PNG locais e informa o resultado. A arquitetura por ID permanece para novas imagens, mas o modo diferido dos PNGs históricos só deve voltar após validação real da entrega nativa.

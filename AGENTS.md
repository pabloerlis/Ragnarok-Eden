# AGENTS.md — Ragnarok Eden

Instruções permanentes para agentes de IA, automações e desenvolvedores neste repositório. Aplicam-se a todo o projeto, salvo instruções específicas mais recentes do proprietário.

## Retomada automática: "Continue"

Quando a mensagem do proprietário for apenas **Continue**, **Continuar**, **Faça**, ou equivalente sem novo escopo:

1. Acesse `pabloerlis/Ragnarok-Eden` e verifique a versão atual da branch `main`, sem depender da memória de uma conversa anterior.
2. Leia este arquivo, [docs/RETOMADA.md](docs/RETOMADA.md), [docs/STATUS_VISUAL.md](docs/STATUS_VISUAL.md), [docs/MANUAL_IA.md](docs/MANUAL_IA.md) e o histórico recente de [docs/CONTINUIDADE.md](docs/CONTINUIDADE.md). RETOMADA.md é a única instrução operacional vigente.
3. Confira a seção de estado e o histórico Git mais recente. Reconcilie divergências com o código real. Não repita uma etapa concluída.
4. Execute o próximo passo até um lote útil, verificável e publicável. Não apenas descreva um plano. Avance autonomamente nas subtarefas documentadas; se um bloqueio impedir parte do lote, preserve o trabalho válido, registre o impedimento e siga com o que for possível. Não ultrapasse autorização nem escopo.
5. Ao concluir, atualize RETOMADA.md e regenere STATUS_VISUAL.md com `python3 scripts/visual-status.py`; registre o histórico em CONTINUIDADE.md no mesmo commit das mudanças. Registre o que realmente foi feito. Mesmo se não puder publicar o código, registre o status e a próxima ação no Git quando tiver acesso; caso contrário, informe o bloqueio.
6. Sempre termine a resposta ao proprietário com a seção **Próximo passo**, concreta e consistente com o arquivo atualizado no Git.

Se houver uma tarefa explícita diferente, ela tem prioridade: realize-a e atualize a continuidade, preservando pendências anteriores que ainda sejam pertinentes. Não peça ao proprietário para reexplicar a tarefa que está registrada no Git. Peça esclarecimento apenas quando faltar informação essencial, acesso, autorização ou uma decisão material.

## Uso estritamente pessoal — declaração do proprietário (29/12/2026)

O proprietário esclareceu que Ragnarok Eden é uma ferramenta de consulta exclusiva para seu próprio uso, para facilitar a visualização de informações das bases de dados de Ragnarok Online (por exemplo, Divine Pride) e acompanhar suas próprias missões. Não é destinado à comercialização, distribuição gratuita, compartilhamento com terceiros, publicação como produto ou exploração comercial. A intenção é praticidade na consulta, não reproduzir o jogo em si.

Leve essa finalidade em conta sem solicitar que o proprietário a explique novamente. Priorize execução efetiva: não repita discussões genéricas sobre a finalidade pessoal, nem apresente inventários como imagens integradas. Quando um insumo técnico ou recurso não estiver disponível, indique concretamente o que falta e prossiga com o trabalho possível. Preserve a privacidade do acervo pessoal; o fato de o projeto estar atualmente em um Git público não muda a finalidade declarada nem torna pública uma biblioteca privada.

## Prioridade vigente — placas primeiro (29/12/2026)

Completar primeiro as imagens diretas de todas as placas do Éden, incluindo Entrega e Especiais: monstros, mapas de caça e entrega, itens, NPCs/objetos e placas. **Deixar quests de acesso e suas imagens para depois de concluir as placas.** Não retomar campanhas de acesso enquanto houver trabalho direto das placas. Use `python3 scripts/visual-pipeline.py plan --direct --board '40–69' --next 30` (substitua a placa) e a primeira tabela de STATUS_VISUAL.md. O campo `directPending` contém os IDs pendentes do recorte; `missionsByBoard` contém também mapas e rótulos sem identidade. Não declarar uma imagem preenchida apenas por ter ficha ou imagem de uma variante parecida.

## Contexto do produto

- Guia independente, não comercial e de uso pessoal do proprietário, de missões do Grupo do Éden para Ragnarok Online **LATAM / Nidhogg**, em português (Brasil). Não é um cliente do jogo e não interage automaticamente com o servidor.
- WebView Android como laboratório: o conteúdo web é atualizado pelo GitHub sem recompilar o APK, com manifesto SHA-256 e cache local. Evite mudanças na camada Android ou protocolo de atualização sem motivo explícito.
- Preserve interface minimalista, menus expansíveis com baixa densidade visual, poucos elementos simultâneos, filtros combináveis e busca em tempo real. Preserve seleções de rota e progresso por personagem. Não introduza dependências sem necessidade.
- Mantenha IDs de missão e formatos compatíveis com progresso e backup. Não invente mapas, portais, quantidades, elementos, XP, requisitos ou nomes de monstros. Identifique dados inconclusivos.
- Não misture conteúdo de Ragnarok Mobile, Origins, M, etc. Use fontes da edição clássica para referências visuais, e LATAM para dados de missão. Não extraia nem redistribua recursos do cliente sem licença. Só incorpore imagens com permissão compatível com este guia público e sua distribuição; credite o titular, registre origem e escopo. A ausência de imagem é preferível a uma correspondência errada.

## Regra obrigatória de cobertura visual (27/12/2026)

- **Toda entidade visual relevante de uma missão ou guia deverá ter sua imagem correta incorporada e exibida ao lado do nome:** NPCs (inclusive troca/encantamento), monstros (inclusive campeões, MVPs e variantes), placas do Éden, objetos interativos, itens, equipamentos e chefes de instância. Aplica-se a episódios, quests diversas, diárias, guias de evolução, catálogo e rota. Não limitar a regra aos monstros das placas.
- Em cada lote, inventarie as entidades por tipo, nome/ID LATAM e posição do NPC/objeto; procure e confira o recurso visual junto aos respectivos dados. Use representação oficial do Ragnarok Online clássico, captura do próprio jogador com permissão compatível, ou arquivo cuja autorização de uso no guia e distribuição esteja documentada. Registre origem, créditos, autorização e versão. Não invente uma imagem, não associe por semelhança, não use sprite de Ragnarok Mobile ou de outra variante.
- Fonte indicada pelo proprietário: [Ragnarok Offline (Flux159)](https://github.com/Flux159/ragnarokoffline.app), para pesquisa de identidade e de materiais com licença compatível. O README do projeto separa código GPL-3.0 dos recursos gráficos da Gravity e declara que estes não são distribuídos junto ao aplicativo. A indicação do proprietário não altera os direitos de terceiros; não tratar o código aberto como autorização para redistribuir sprites do cliente. Aceitar recursos expressamente licenciados/capturas próprias autorizadas e registrar sua origem.
- O fluxo normal do proprietário para conteúdo publicado é somente tocar em **Atualizar**. A importação privada e o assistente são opcionais para materiais locais extras; não delegue ao proprietário a coleta ou importação como requisito para receber atualizações do Git.
- A imagem deve aparecer **no próprio aplicativo**, legível e compacta, preferencialmente offline; link de ficha é só fallback e **não conta como imagem**. Se não houver identidade ou permissão confirmada, marque a lacuna explicitamente na fila de cobertura; nunca declare o lote visualmente completo. Não bloquear informações de missão já validadas por uma lacuna de imagem. Retome as lacunas nos lotes seguintes, inclusive as dos episódios 17.1 e 17.2.
- Rode o validador a cada publicação e registre separadamente imagens locais, fichas externas e pendências. Antes de considerar concluída a cobertura, faça conferência visual dos arquivos e das variantes, teste mobile/desktop/offline e informe o resultado por categoria; para conteúdo de episódio, inventarie também entidades em texto livre, sem inferir que todo /navi seja um NPC.
- O shell existente limita o manifesto a 300 arquivos e 32 MiB: planeje um atlas de miniaturas autorizadas com índice/cortes validados antes de exceder os limites; o objetivo é manter compatibilidade com o APK. Não altere o shell ou empacote recursos não autorizados apenas para preencher a cobertura.

## Disciplina de implementação e publicação

- **Git sob demanda / APK-base 4:** o GitHub é o repositório central dos PNGs. Novos arquivos ficam em `visuals/`, identificados por tipo/ID e validados por `scripts/prepare-git-visuals.py`; use o pacote conferido com `--install-pack` para preparar os arquivos de uma vez. Não incorporar imagens novas ao APK ou ao pacote web integral. O aplicativo carrega de Git por SHA-256, guarda cópia local e oferece download em lote; não enviar arquivos do dispositivo ao Git. **Recuperação 1.26.3:** falha observada no APK 4; conservar os 159 PNGs históricos como arquivos normais do manifesto, sem deferred, até comprovar o transporte nativo em Android real/emulador. Atualização normal restaura os arquivos sem trocar o APK.

- **Automação visual (28/12/2026):** iniciar com `python3 scripts/visual-pipeline.py plan --next 15`, não reconstruir inventário ou tarefas mecânicas no chat. Registrar uma vez as fontes aprovadas por ID em `docs/visual-sources.json`; usar `build` para download com cache SHA-256, validação raster, mesclagem e, se solicitado, cifragem RSA com a chave pública existente. Usar `--apply --version X.Y.Z` somente depois de verificar o lote; publicar o pacote e manifesto juntos. O [manual do pipeline](docs/PIPELINE_VISUAL.md) detalha todo o processo, inclusive IDs ainda sem imagem e itens sem identidade. Não contabilizar uma ficha ou fixture de teste como imagem.

- Leia o manual de manutenção e o README antes de alterar arquivos. Faça mudanças pequenas e revisáveis. Confirme o branch e commit-base; nunca sobrescreva alterações concorrentes.
- Quando mudar conteúdo de `web/`, aumente a versão de `web/quests.json`, regenere `web/manifest.json` com `python3 scripts/manifest.py`, rode `python3 scripts/visual-status.py`, `python3 scripts/validate.py` e todas as suítes `scripts/test-*.js`. Teste a interface em navegador quando a mudança afetar a apresentação/interação. Não declare teste Android que não tenha feito.
- Para sprites de monstros, ponha PNGs estáticos válidos em `web/assets/mobs/` com os nomes exatos gerados por `scripts/prepare-sprites.py --list '1–39'` (substitua pela placa real). Não edite o índice gerado manualmente. Registre as URLs e créditos em `docs/miniaturas.md`. Imagens de NPCs/placas usam `web/assets/npcs/ID.png` ou `web/assets/boards/ID.png` e o registro `image` correspondente (manual).
- Alterações restritas a documentação não exigem novo manifesto, incremento de versão web ou recompilação.
- Publique mudanças relacionadas em um único commit validado, com a continuidade atualizada. Não use push force. Se a main mudou, releia e reconcilie antes de publicar. Verifique o SHA e os arquivos publicados na main. Não declare publicação ou conclusão baseada apenas em arquivos locais.
- Quando não houver shell com checkout, use o conector GitHub para inspecionar e publicar; não faça alterações de conteúdo que exijam validação impossível. Registre limitações.
- Não exponha tokens, credenciais, dados pessoais, salvamentos locais do jogo/app nem material de uso não autorizado.

## Arquivos de referência

- [RETOMADA.md](docs/RETOMADA.md): etapa atual, procedimento repetível e próximo passo obrigatório.
- [STATUS_VISUAL.md](docs/STATUS_VISUAL.md): cobertura real e fila, geradas por script.
- [CONTINUIDADE.md](docs/CONTINUIDADE.md): histórico de alterações e validações.
- [MANUAL_IA.md](docs/MANUAL_IA.md): arquitetura, procedimentos exatos, fontes, testes e publicação.
- [miniaturas.md](docs/miniaturas.md): fontes históricas dos PNGs, créditos e condições.
- [README.md](README.md): funcionalidades, instalação, versão de conteúdo e estrutura.

A próxima IA deve começar por `docs/RETOMADA.md`, executar a próxima etapa indicada e, antes de encerrar, atualizar o **Próximo passo** tanto no Git quanto na resposta.

# AGENTS.md — Ragnarok Eden

Instruções permanentes para agentes de IA, automações e desenvolvedores neste repositório. Aplicam-se a todo o projeto, salvo instruções específicas mais recentes do proprietário.

## Retomada automática: "Continue"

Quando a mensagem do proprietário for apenas **Continue**, **Continuar**, **Faça**, ou equivalente sem novo escopo:

1. Acesse `pabloerlis/Ragnarok-Eden` e verifique a versão atual da branch `main`, sem depender da memória de uma conversa anterior.
2. Leia este arquivo, [docs/CONTINUIDADE.md](docs/CONTINUIDADE.md), [docs/MANUAL_IA.md](docs/MANUAL_IA.md) e os arquivos relevantes da tarefa. O bloco **Próximo passo** de CONTINUIDADE.md é a instrução operacional a executar.
3. Confira a seção de estado e o histórico Git mais recente. Reconcilie divergências com o código real. Não repita uma etapa concluída.
4. Execute o próximo passo até um lote útil, verificável e publicável. Não apenas descreva um plano. Avance autonomamente nas subtarefas documentadas; se um bloqueio impedir parte do lote, preserve o trabalho válido, registre o impedimento e siga com o que for possível. Não ultrapasse autorização nem escopo.
5. Ao concluir, atualize o estado, o plano, a fila de pendências e o **Próximo passo** em CONTINUIDADE.md no mesmo commit das mudanças. Registre o que realmente foi feito. Mesmo se não puder publicar o código, registre o status e a próxima ação no Git quando tiver acesso; caso contrário, informe o bloqueio.
6. Sempre termine a resposta ao proprietário com a seção **Próximo passo**, concreta e consistente com o arquivo atualizado no Git.

Se houver uma tarefa explícita diferente, ela tem prioridade: realize-a e atualize a continuidade, preservando pendências anteriores que ainda sejam pertinentes. Não peça ao proprietário para reexplicar a tarefa que está registrada no Git. Peça esclarecimento apenas quando faltar informação essencial, acesso, autorização ou uma decisão material.

## Contexto do produto

- Guia independente e não comercial de missões do Grupo do Éden para Ragnarok Online **LATAM / Nidhogg**, em português (Brasil). Não é um cliente do jogo e não interage automaticamente com o servidor.
- WebView Android como laboratório: o conteúdo web é atualizado pelo GitHub sem recompilar o APK, com manifesto SHA-256 e cache local. Evite mudanças na camada Android ou protocolo de atualização sem motivo explícito.
- Preserve interface minimalista, menus expansíveis com baixa densidade visual, poucos elementos simultâneos, filtros combináveis e busca em tempo real. Preserve seleções de rota e progresso por personagem. Não introduza dependências sem necessidade.
- Mantenha IDs de missão e formatos compatíveis com progresso e backup. Não invente mapas, portais, quantidades, elementos, XP, requisitos ou nomes de monstros. Identifique dados inconclusivos.
- Não misture conteúdo de Ragnarok Mobile, Origins, M, etc. Use fontes da edição clássica para referências visuais, e LATAM para dados de missão. Não extraia nem redistribua recursos do cliente sem licença. Só incorpore imagens com permissão compatível com este guia público e sua distribuição; credite o titular, registre origem e escopo. A ausência de imagem é preferível a uma correspondência errada.

## Disciplina de implementação e publicação

- Leia o manual de manutenção e o README antes de alterar arquivos. Faça mudanças pequenas e revisáveis. Confirme o branch e commit-base; nunca sobrescreva alterações concorrentes.
- Quando mudar conteúdo de `web/`, aumente a versão de `web/quests.json`, regenere `web/manifest.json` com `python3 scripts/manifest.py`, rode `python3 scripts/validate.py` e todas as suítes `scripts/test-*.js`. Teste a interface em navegador quando a mudança afetar a apresentação/interação. Não declare teste Android que não tenha feito.
- Para sprites, ponha PNGs estáticos válidos em `web/assets/mobs/` com os nomes exatos gerados por `scripts/prepare-sprites.py --list '1–39'` (substitua pela placa real). Não edite o índice gerado manualmente. Registre as URLs e créditos em `docs/miniaturas.md`.
- Alterações restritas a documentação não exigem novo manifesto, incremento de versão web ou recompilação.
- Publique mudanças relacionadas em um único commit validado, com a continuidade atualizada. Não use push force. Se a main mudou, releia e reconcilie antes de publicar. Verifique o SHA e os arquivos publicados na main. Não declare publicação ou conclusão baseada apenas em arquivos locais.
- Quando não houver shell com checkout, use o conector GitHub para inspecionar e publicar; não faça alterações de conteúdo que exijam validação impossível. Registre limitações.
- Não exponha tokens, credenciais, dados pessoais, salvamentos locais do jogo/app nem material de uso não autorizado.

## Arquivos de referência

- [CONTINUIDADE.md](docs/CONTINUIDADE.md): estado real, registro, etapas, pendências e próximo passo obrigatório.
- [MANUAL_IA.md](docs/MANUAL_IA.md): arquitetura, procedimentos exatos, fontes, testes e publicação.
- [miniaturas.md](docs/miniaturas.md): fontes históricas dos PNGs, créditos e condições.
- [README.md](README.md): funcionalidades, instalação, versão de conteúdo e estrutura.

A próxima IA deve começar por `docs/CONTINUIDADE.md`, executar a próxima etapa indicada e, antes de encerrar, atualizar o **Próximo passo** tanto no Git quanto na resposta.

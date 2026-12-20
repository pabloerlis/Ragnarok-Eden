# Revisão de frontend, UX e design — 20/12/2026

A interface foi reestruturada sem dependências externas e mantém os quatro arquivos do pacote web (schema 1, compatível com o APK-laboratório existente).

## Correções implementadas

| Achado inicial | Correção |
|---|---|
| A tela móvel consumia um viewport inteiro em métricas e filtros antes da primeira ficha. | Catálogo mobile concentra perfil, busca, placas, nível/ordem; métricas continuam na rota, com filtros menos usados recolhíveis e limpar filtros na mesma linha. |
| A busca estava limitada silenciosamente à placa corrente e não indexava os rótulos dos mapas. | Escopo visível, atalho para buscar em todas as placas, índice dos nomes/códigos dos mapas, aliases dos alvos e notas. |
| Marcar todos os objetivos tinha um rótulo ambíguo; a rota ficava extensa. | Botão “Concluir todos”, confirmação quando há vários objetivos pendentes, estados explícitos, filtros de rota, feedback, contagem por estado. |
| A interface refazia o DOM sem restaurar foco. | Restauração de foco por ID/ação (incluindo checkbox específico), navegação com aria-current/aria-pressed, expansão com aria-controls. |
| Os objetivos e comandos de mapa tinham alvos de toque pequenos. | Objetivos e botões de ação com alvo próximo ou igual a 44 px, contraste reforçado, conteúdo quebra linhas sem overflow e texto ampliado. |
| O indicador “sem quest listada” era verde, parecendo confirmação de acesso livre. | Rótulo neutro “Sem quest documentada”, “Acesso a confirmar” e “Quest indicada”; diferenciação mapa citado/sugerido/não localizado e aviso sobre divergências. |
| Links de mapa eram construídos por padrão, sem prova de existir cada URL. | Somente links explícitos do catálogo auditado (mapLinks), sem links inventados; URLs externas HTTPS, abertura adequada ao APK. |
| As coordenadas /navi eram copiadas como x y. | Normalização para /navi mapa x/y; códigos de mapa sem coordenadas continuam /navi mapa. |
| Busca de missões em todas as placas renderizava o catálogo inteiro. | Paginação incremental por 48 fichas, total completo visível e ordenação determinística. |
| O progresso de objetivo armazenava apenas índices. | Mantida chave eden.state.v1, grava assinatura de ação/alvo/quantidade; usa legacyObjectives para migrar registros originais e não associa automaticamente marcações a alvos diferentes. Preserva entrega histórica e avisa quando marcas incompletas deixam de coincidir. |
| Backups grandes eram inseridos via prompt e a validação era incompleta. | Caixa de texto com retorno de erros, validação estrutural e limites, saneamento de checks, confirmação destrutiva, exportação local, exclusão de personagem com confirmação. |
| O botão secundário de sincronização podia ser acionado repetidamente e não refletia estado do topo. | Estado de carregamento compartilhado, indicador e feedback de resultado; preservada interface JavaScript EdenHost do APK. |
| Fonte exata, mapa e objetivo eram apresentados com pouca distinção. | Notas/aliases por quest e objetivo, origem da descrição do cliente quando presente, exemplos de monstros explicitamente não confundidos com objetivos, referências de mapa, ficha e atualizações. |

## Diretrizes visuais

- Mantida a identidade: verde-floresta escuro, ouro como chamada à ação, verde claro exclusivamente para estados concluídos e aviso âmbar para incerteza.
- Maior contraste de bordas, texto, estados e foco; informações não dependem exclusivamente da cor.
- Layout com navegação lateral no desktop, inferior em telas menores, áreas tocáveis, grids com largura mínima segura, respeito a safe-area e redução de movimento.
- Mantidos fluxos e informações essenciais existentes; sem imagens decorativas, serviços externos de UI ou fonte externa.

## Testes e limites

- `node --check web/app.js` e `node scripts/test-web.js`: aprovados com catálogo integrado.
- QA adicional em Chromium delegado ao agente de engenharia: desktop e mobile, busca/filtros, progresso, personagens, clipboard, importação, migração legacyObjectives, sincronização e verificação de overflow. Capturas finais e resultados ficam no relatório de engenharia.
- Não houve teste em um Android físico ou com leitor de tela real; contraste e responsividade são verificações de código/Chromium, não certificação formal de acessibilidade.
- Em backups anteriores sem assinatura nem legacyObjectives (quando o catálogo não registra que houve alteração), presume-se índice original; IDs permanecem estáveis. Um nome alvo alterado pode exigir nova marcação mesmo quando é uma correção de tradução: é uma opção conservadora para não registrar uma coleta/caçada incorreta.
- Fontes e notas de confiança representam evidência documental, não garantia universal de disponibilidade no jogo.

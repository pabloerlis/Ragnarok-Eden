# Ragnarok Eden 1.2.0 — Salão 3D (histórico)

O modo 3D foi removido na versão 1.6.0 a pedido do usuário. Esta página documenta somente a implementação anterior.

A página inicial é agora um salão navegável com oito placas. A câmera começa junto à faixa recomendada pelo nível do personagem. O cenário medieval é original, gerado por geometria local em WebGL, sem arquivos, mapas, personagens ou texturas extraídos do jogo.

## Controles

- **Celular:** arraste horizontalmente o cenário ou use as setas.
- **Desktop:** arraste com o mouse ou use setas, A/D, Home e End quando o cenário tiver foco.
- Toque ou clique na madeira da placa para abrir as missões; use **Voltar ao salão** ou **Placas** para retornar.
- O acesso rápido oferece as mesmas placas sem precisar deslocar a câmera. A busca global procura todas as missões.
- Em cada placa, permanecem o filtro de nível, acesso, status e nível atingido, a ordenação, objetivos, mapas, NPCs e comandos de navegação.

## Implementação e compatibilidade

`web/hall.js` usa WebGL 1, projeção em perspectiva, teste de profundidade, geometria procedural, sombreamento e controles laterais. Os rótulos são botões HTML projetados sobre a posição das placas 3D. Não existem bibliotecas, imagens, texturas ou serviços externos no salão; o pacote funciona offline.

A renderização é feita enquanto a câmera se move ou a tela redimensiona. A densidade do canvas é limitada para evitar gasto desnecessário de GPU. Em caso de WebGL indisponível ou perda de contexto, o catálogo continua acessível pela lista de placas. A preferência por movimento reduzido é respeitada.

O pacote continua usando schema 1/minShell 1 e a origem local do APK. Nenhuma mudança de ID, objetivo ou dado de progresso foi realizada nesta versão; apenas versão e interface foram atualizadas. O APK-base não precisa ser recompilado.

## Limitações

A navegação é lateral por câmera, não um mundo aberto com personagem, combate ou física do jogo. O modo 3D foi verificado em Chromium com WebGL e viewport móvel, mas não em um Android físico. O desempenho depende do WebView/GPU do aparelho; em aparelhos sem suporte, a lista de placas é a alternativa.

## Verificações

- Validação do manifesto, hashes e tamanho dos arquivos.
- Teste de renderização WebGL e navegação lateral (teclado/mouse/toque), abertura de placa, limites do salão e busca global.
- Regressão das missões, filtros, checklist, personagens, backups e falha simulada da sincronização.
- Teste de fallback sem WebGL.

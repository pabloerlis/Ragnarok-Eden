# Ragnarok Eden · Lab

Guia independente do Grupo do Éden para Ragnarok Online LATAM / Nidhogg, em português. Interface web responsiva e APK-base Android com dados locais.

## Como usar

- **Missões:** filtre por placa, nível mínimo, região, mapa, acesso e XP; pesquise por nome ou monstro.
- **Minha rota:** adicione missões, marque objetivos e entregas. O progresso permanece no dispositivo por personagem.
- **Acessos:** consulte requisitos documentados, NPCs e comandos de navegação copiáveis.
- **Atualizar:** no Android, baixa do GitHub os arquivos da aplicação e do catálogo, valida SHA-256 e só ativa a versão depois da validação. Se a conexão falhar ou o pacote estiver inconsistente, preserva a versão anterior.
- Sem conexão, o APK usa o pacote local instalado. O aplicativo-base (Java/WebView) só precisa recompilar se houver alteração da camada nativa, da segurança ou do protocolo de atualização.

## Estrutura

- `web/index.html`, `web/styles.css`, `web/app.js`: aplicação web sem dependências externas.
- `web/quests.json`: catálogo de 304 entradas (210 placas por nível, 74 caçadas especiais e 20 entregas).
- `web/manifest.json`: arquivos, tamanho e hashes SHA-256 para atualização.
- `android/`: projeto Gradle do aplicativo-base Android.
- `scripts/manifest.py` e `scripts/validate.py`: geração e validação do pacote de conteúdo.

## Atualização sem novo APK

1. Edite os arquivos em `web/`. Para dados, mantenha IDs de missão estáveis para preservar progresso; incremente a versão do catálogo quando pertinente.
2. Execute `python3 scripts/manifest.py` e `python3 scripts/validate.py`.
3. Faça um único commit dos arquivos alterados e do manifesto na branch `main`.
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

A primeira versão importa as faixas documentadas de 1 a 190+, inclui especiais e entregas. Nem toda associação de monstro a mapa ou pré-requisito foi confirmada diretamente no servidor Nidhogg; sugestões e acessos não confirmados são marcados. Para caçadas especiais, a quantidade não consta da tabela consultada e não foi inventada. Não se garante que o catálogo reflita alterações posteriores à fonte. A atualização de 2026 confirma acesso facilitado para cinco áreas, sem obrigar toda a cadeia tradicional.

Não afiliado à Gravity. Ragnarok Online pertence aos respectivos titulares.

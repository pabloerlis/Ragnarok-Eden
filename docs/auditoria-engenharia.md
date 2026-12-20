# Auditoria de engenharia — atualização e regressão

## Resultado

- O APK v1.0.0-lab pode receber as revisões web sem recompilação, desde que o pacote mantenha `schema: 1`, `minShell: 1`, a origem `https://eden.local` e os quatro arquivos obrigatórios.
- A camada nativa permanece inalterada: esta revisão não cria APK novo nem reinicializa a origem/armazenamento de progresso.
- Adicionados `scripts/test-package.py`, `scripts/test-quality.js` e `.github/workflows/web-quality.yml`. A pipeline web verifica toda mudança de conteúdo sem acionar a compilação Android.
- O Chromium real foi executado localmente usando Playwright, nos tamanhos 1440×900, 393×873 e 360×800, em simulação da origem, CSP, bridge e pacote local do APK, sem rede. Fluxos exercitados: busca restrita/global, paginação, checklist, recarga, cópia /navi, rota, entrega, personagens separados, importação de backup válido/inválido, falha da sincronização, acessibilidade básica, ausência de overflow horizontal e erros CSP/JavaScript. Simulação de atualização confirma migração de progresso legado, remapeamento de objetivos reordenados e invalidação de marcações quando a quantidade muda, preservando o histórico de entrega.
- A regressão de pacote incluiu 17 cenários negativos (integridade, limites, arquivos ausentes, versão, caminhos, duplicatas, recompensas, quantidade e URL de fonte) e verificou a paleta semântica CSS: contraste mínimo 7,82:1 nos pares dos sete tokens de texto/destaque e quatro fundos escuros, acima de 4,5:1 do WCAG 2.2 para texto usual. Isso não é auditoria de conformidade WCAG completa nem abrange todos os componentes/estados.
- Não confundir a simulação de `EdenHost` com um teste do Java Android: o fluxo de download/verificação/ativação do APK em aparelho real não foi executado nesta tarefa. O teste de contrato demonstra regras de pacote e casos inválidos, mas não invoca os métodos Java.

## Pontos fortes já presentes no shell Android

- HTTPS e host GitHub explícitos, `usesCleartextTraffic=false`, não segue redirecionamentos.
- WebView serve conteúdo da origem virtual local, não do domínio externo; links HTTPS de fonte abrem fora do app. CSP restringe recursos/scripts e impede frames. `file://`, `content://` e mixed content são desabilitados. Bridge expõe somente `sync` e `copy`, não uma API de arquivos genérica.
- Limites de 8 MiB por arquivo, 32 MiB no conjunto e 300 arquivos; lista e caminhos controlados, tamanho + SHA-256 conferidos, diretório privado de staging.
- Só ativa pacote depois de validar arquivos e schema básico; em erro de rede/arquivo, mantém o diretório ativo anterior. Usa `SharedPreferences.commit()` e origem fixa para persistir progresso.

## Achados e ações

| Prioridade | Observação | Decisão nesta versão / recomendação futura |
|---|---|---|
| Alta | A compatibilidade do catálogo antigo e do novo depende de IDs de missão e identidade dos objetivos. Reordenar/alterar objetivos pode reinterpretar índices históricos de checklist. | Conservar IDs; migrar/validar a identidade dos objetivos no frontend; testar múltiplos perfis e recarga. |
| Alta | `manifest.json` e conteúdo são obtidos por URLs mutáveis da branch `main`. Um commit entre os downloads pode gerar mistura de versões. O hash evita instalar a mistura, mas falha temporária é possível. | Publicar conteúdo e manifesto atomicamente em um commit. Repetir atualização se houver falha. Futuro: resolver e fixar uma revisão Git imutável para todo o download, em vez de consultar `main` várias vezes. |
| Alta | Manifesto e SHA-256 via HTTPS garantem integridade frente a corrupção/arquivos divergentes, não uma assinatura independente de conteúdo; quem altera o repositório público autorizado pode substituir JS e manifesto. | Proteger conta/branch e restringir permissões de escrita. Futuro: assinatura do manifesto com chave pública pinada no shell, canal separado para releases, política anti-rollback. Não afirmar que SHA-256 sozinho autentica o autor. |
| Alta | O shell v1 faz validação estrutural superficial de `quests.json` (schema e presença do array), sem teste real de inicialização frontend. Um pacote íntegro, mas funcionalmente quebrado, poderá instalar. | CI e validação antes de publicar, testes negativos, regressão de navegação. Futuro: validação profunda no host e confirmação de carregamento saudável antes de confirmar versão. |
| Média | Após ativar, `cleanup` remove as outras versões completas; não existe rollback local para erro ocorrido depois da ativação nem checagem integral do diretório ativo a cada startup. | Preservar distribuições estáveis no Git. Futuro: guardar pelo menos uma versão anterior e fallback a assets embutidos / reparação revalidando arquivos, com recuperação em modo offline. |
| Média | Bridge usa `addJavascriptInterface`, exposta aos frames em geral, sem controle de origem intrínseco da API. A CSP e o bloqueio de navegação do app reduzem o risco, mas não substituem controle do bridge em profundidade. | Manter HTML/JS locais sem scripts remotos ou frames. Futuro: usar AndroidX WebKit `WebViewCompat.addWebMessageListener` com origens permitidas e fallback restrito se necessário; restringir ainda workers. |
| Média | O build inicial é debug não destinado à distribuição ampla. Um novo runner pode gerar outra chave debug; não se deve pressupor que um futuro APK sobreponha a instalação atual sem perder dados. | Manter o APK-base. Futuro: planejar chave de assinatura persistente em secrets, política de atualização, aumento de `versionCode`, release não-debug e migração/backup de dados. |
| Média | Uma interrupção do processo durante staging pode deixar diretórios `staging-*` no armazenamento; a rotina atual remove apenas versões completas que não estejam ativas. | Futuro: limpar staging abandonado na inicialização, revisar ciclo de vida do executor/Activity e testes de falta de espaço. |
| Baixa | `minSdk=23` significa suporte de instalação, não garante que o WebView do aparelho esteja atualizado para os recursos modernos JS/CSS. | Testar em WebView Android atualizado; validar manualmente aparelhos antigos. |

As alterações na camada Java necessárias para as recomendações futuras devem ser agrupadas em uma atualização nativa planejada, em outra etapa; não são pré-requisito das correções do catálogo e da interface atuais. Os achados não indicam vazamento observado nem exploração constatada; são limites de arquitetura.

### Referências oficiais Android

- [Riscos de pontes nativas WebView](https://developer.android.com/privacy-and-security/risks/insecure-webview-native-bridges?hl=pt-br)
- [Acesso a APIs nativas por bridge JavaScript](https://developer.android.com/develop/ui/views/layout/webapps/native-api-access-jsbridge)
- [Desenvolver apps web em WebView](https://developer.android.com/develop/ui/views/layout/webapps/webview?hl=pt-br)
- [WCAG 2.2 — contraste mínimo (W3C)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum)

### Testes

```sh
python3 scripts/validate.py
python3 scripts/test-package.py
node scripts/test-web.js
npm install --no-save --no-package-lock --ignore-scripts playwright@1.62.1
npx playwright install chromium
node scripts/test-quality.js
```

Opcionalmente use `CHROMIUM_PATH` para um binário Chromium já instalado e `QUALITY_ARTIFACTS` para o diretório de capturas. O pipeline gera capturas em cada resolução para inspeção de regressão. Não usa conta, credenciais ou dados do usuário: os perfis de teste são sintéticos.

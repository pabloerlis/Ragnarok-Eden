# Pipeline visual incremental — execução em lote

Este fluxo substitui a repetição manual de buscas, downloads, cadastros de IDs,
empacotamento e regeneração do manifesto. A aplicação continua exibindo os
arquivos locais, inclusive offline. Não altera a chave global do APK-base 3.

## Comandos usados pela próxima IA

Na raiz do checkout atualizado da main:

```bash
python3 scripts/visual-pipeline.py plan --next 15
```

A saída é curta. O inventário completo fica em `.visual-cache/queue.json`
(ignorado pelo Git): IDs e nomes deduplicados, fichas, locais de uso, lacunas
de identidade e cobertura real. Desde 1.26.8, os 43 itens dos objetivos têm ID;
a fila não contabiliza PNGs locais já existentes como pendentes.
Para avançar placa por placa: 

```bash
python3 scripts/visual-pipeline.py plan --board "40–69" --next 30
```

A seção `missionsByBoard` no JSON contém os contextos de cada missão,
inclusive mapas sem arquivo e NPCs regionais sem identificação. O resumo
distingue imagens, IDs sem raster e entidades sem ID. Mapas ausentes são
registrados no inventário, não tratados como PNGs numéricos do pipeline.
Não confundir a fila por ID com a contagem de monstros por nome; elas se cruzam.

Desde 1.27.25, `objectTargets` e `objectPending` incluem os três objetos
regionais sem ID numérico. As chaves `object:alberta-caixas-antigas`,
`object:alberta-objeto-suspeito` e `object:payon-poco` são identificadores
locais, validados contra a fonte exata da missão. Aparecem no importador
local e no pacote web. A imagem só entra na cobertura quando o raster
correspondente está no pacote; a chave em si não conta como imagem.

### Entrada revisada

`docs/visual-sources.json` é o registro persistente de imagens **com direito
de uso e distribuição documentado**. Começa vazio. Cada registro precisa de:

- `key`: o ID existente na fila; por exemplo `npc:123` (exemplo fictício).
- `url` ou `file`: URL HTTPS direta de um raster ou arquivo local aprovado.
- `sha256`: hash exato dos bytes verificados; calcular com `sha256sum arquivo`.
- `approved: true`, `rightsHolder`, `permission` e `evidence` (URL do
  registro específico de autorização, titular e escopo de distribuição).

Preencha apenas entradas reais e verificadas por lote. A flag não é uma licença
e o script não certifica direitos: a pesquisa de identidade e a autorização
são decisões humanas, feitas uma vez. Nunca usar os exemplos como autorização.
O script não descobre URLs de sprites nem extrai o cliente do jogo. A
[orientação da Gravity para guias de jogadores](https://www.gnjoy.asia/news/detail.php?id=215)
distingue capturas próprias e materiais cujo uso é autorizado.

### Preparar e instalar

```bash
python3 -m pip install Pillow cryptography
python3 scripts/visual-pipeline.py build --registry docs/visual-sources.json
# Depois de conferir a saída e os rasters, aplicar (versão de exemplo):
python3 scripts/visual-pipeline.py build --registry docs/visual-sources.json --apply --version 1.26.2
```

O lote é mesclado por tipo:ID. O cache por SHA-256 evita downloads repetidos.
Se um arquivo estiver faltando, o hash divergir, a imagem não decodificar,
a ficha não corresponder ou o pacote exceder o limite, não substituir o
pacote publicado. A validação usa Pillow e o próprio parser JS da aplicação;
`--apply` trabalha numa cópia temporária, roda os validadores e testes
unitários e só então instala o bundle, versão e manifesto no checkout.
A publicação deve ser atômica com as evidências, registro de continuidade
e testes do navegador no CI. Não há push automático.

### Pacote criptografado usando a chave global

Use a **chave pública** do aplicativo, nunca a chave privada. Mantenha um
registro cumulativo separado das imagens públicas. Aplique somente após
revisar o lote.

```bash
python3 scripts/visual-pipeline.py build --registry /caminho/registro-aprovado.json \
  --public-key /caminho/chave-publica.txt --out .visual-cache/visual-encrypted.json
# Para instalar no checkout, acrescente --apply --version X.Y.Z
```

O pacote cifrado permanece compatível com o APK-base 3. O recibo
`docs/visual-encrypted-index.json` contém hashes e IDs, não a chave ou imagens
em claro; só é gerado ao instalar um envelope. Um próximo lote cifrado
reutiliza o arquivo de registro cumulativo e a mesma chave pública; o script
recusa perda de IDs anteriores ou troca de chave. A saída cifrada não demonstra
que imagens foram efetivamente exibidas no dispositivo. Informe separadamente
a cobertura confirmada.

Limites: imagens ≤262.500 bytes e 1024×1024, até 1.800 entradas; bundle
em claro ≤8 MB, plaintext cifrado ≤5,9 MB, SHA-256, manifesto ≤300 arquivos
e ≤32 MiB. Se um limite for atingido, projetar segmentação/atlas compatível
antes de publicar; não truncar silenciosamente.

## Testes

```bash
python3 scripts/test-visual-pipeline.py
python3 scripts/validate.py
python3 scripts/test-package.py
```

Os testes usam PNG sintético original e URL simulada; não baixam arte do jogo
nem exigem chaves privadas. O CI roda o teste e gera o inventário atualizado
como artefato. A cobertura contabilizada é somente a do catálogo local;
a fila de IDs é o ponto de partida da próxima sessão.

## Git sob demanda (APK-base 4)

Para colocar arquivos PNG verificados no próprio repositório, preparar o pacote pelo pipeline e executar:

```bash
python3 scripts/prepare-git-visuals.py --install-pack .visual-cache/visual-bundle.json --version 1.26.3
```

O script preserva os bytes, indexa o ID exato, faz staging e valida o pacote. Publicar `visuals/`, `docs/git-visual-sources.json`, `web/git-visuals.json`, versão e manifesto no mesmo commit. O aplicativo busca o PNG no GitHub quando o cartão é aberto; o botão **Baixar todas as imagens do Git** preenche o cache offline. Nenhuma imagem é enviada pelo telefone. Os 159 PNGs históricos já no Git têm marcação deferida e a nova compilação não os embute. Arquivos novos no índice externo são limitados a 1.800 PNGs de até 512 KiB, dimensões até 512×512, cache privado de 128 MiB. Imagens ainda não cadastradas não são substituídas por outras.


## Agrupamento de arquivos estáticos (1.27.0)

O APK continua limitado a 300 entradas no manifesto. Para novas imagens, mantenha
o raster individual no Git em `visuals/packed/assets/<categoria>/<arquivo>`
usando o mesmo caminho lógico `assets/<categoria>/<arquivo>` no catálogo.
O gerador `scripts/pack-static-visuals.py` divide os bytes em grupos estáticos
`web/packed-visuals-NNN.js` de até 2 MB e registra as tags no HTML. O
`scripts/manifest.py` chama o gerador automaticamente e inclui os grupos SHA-256.
O navegador resolve o caminho original em um data URI, sem solicitar o arquivo
individual nem depender do transporte sob demanda do APK. PNGs e WebPs ficam
intactos e disponíveis individualmente pelo Git. Não duplique um arquivo em
`web/assets` e `visuals/packed/assets`.

Para incluir imagem já validada, transfira o raster para o arquivo individual
correspondente, registre a identidade/origem no catálogo como antes e execute
`python3 scripts/manifest.py`, `python3 scripts/validate.py` e
`python3 scripts/test-static-visuals.py`. O verificador rejeita grupos divergentes,
caminhos inválidos, duplicações e alteração dos bytes históricos. O limite total
de 32 MiB do APK permanece. A operação não modifica chave, conteúdo criptografado
ou imagens privadas; não constitui prova de autorização para nova arte.


## Reuso comprovado de sprites de NPC (1.27.1)

Quando a ficha LATAM do NPC doador listar o outro ID em **Mesmo sprite**, confira também mapa e coordenadas exatas do catálogo. Não inferir por nome ou aparência. Se o PNG doador já estiver publicado, registrar um alias de caminho, sem baixar nem duplicar o raster. O script `scripts/reuse-npc-sprites.py INPUT.json --version X.Y.Z --receipt docs/RECIBO.json` aceita uma lista de registros `id, donor, map, x, y, evidence`, sendo evidence a URL da ficha LATAM do doador. Valida identidades locais, metadados e arquivo; a verificação da evidência externa continua necessária. Recibo guarda SHA-256 de cada referência. Depois rode manifesto, validador e testes estáticos/JS. O renderizador só aceita aliases com doador direto, caminho, origem e evidência correspondentes. O PNG permanece disponível como arquivo individual no Git pelo caminho do doador. Não contabilizar aliases como rasters novos.


### Mapas no pacote privado (1.27.15)

O formato schema 1 também aceita `map:<código>` (por exemplo, `map:iz_dun02`), com ficha LATAM que corresponda ao mesmo código. Os mapas privados e os do envelope cifrado são exibidos no catálogo e na rota pelo mesmo mecanismo, sem novo APK. O registro de sources e o build aceitam os códigos diretos da missão em `mapTargets`. Use `plan --direct --board '40–69'` para a fila da placa incluindo mapas em `directPending`. Um registro de ficha ou um teste sintético não constitui imagem instalada.

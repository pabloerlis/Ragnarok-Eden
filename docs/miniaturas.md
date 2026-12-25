# Miniaturas de referência dos monstros

A branch de preparação adiciona suporte a imagens locais, uma por nome exato de alvo. O catálogo original e os IDs de objetivos permanecem intactos. Ainda não contém sprites do Ragnarok.

## Primeira placa

`python3 scripts/prepare-sprites.py --list '1–39'` lista 14 nomes de arquivos esperados. Para a placa seguinte, use `'40–69'`; para a faixa avançada de interesse, use `'100–110'`.

## Arquivos

Use somente imagens estáticas para as quais a redistribuição no repositório público esteja autorizada. Coloque os PNGs em `web/assets/mobs/` com os nomes informados pelo comando. Uma imagem por alvo; fundo transparente recomendado. A dimensão máxima é 512 × 512 px e o arquivo não pode ultrapassar 512 KiB. Manter registro de fonte, titularidade e permissão antes da publicação.

As páginas de consulta do [RagnaPlace LATAM](https://ragnaplace.com/pt/ro/latam/mob) e a [lista de sprites](https://ragnaplace.com/en/ro/sprite) ajudam a identificar os monstros, mas não estabelecem autorização para redistribuir as imagens. O [fan kit oficial japonês](https://ragnarokonline.gungho.jp/special/fankit/) tem ilustrações destinadas a atividades de fãs, sujeitas às suas condições de uso; não é um arquivo integral de sprites.

## Empacotamento

```sh
python3 scripts/manifest.py
python3 scripts/validate.py
node scripts/test-web.js
node scripts/test-mission-flow.js
node scripts/test-route-engine.js
node scripts/test-filter-engine.js
node scripts/test-booster-engine.js
```

O gerador indexa os PNGs disponíveis. O atualizador do APK entrega os arquivos pelo mesmo manifesto SHA-256, sem recompilar o APK. As miniaturas aparecem junto aos objetivos somente quando a imagem correspondente existe; nenhuma chamada a um servidor externo é feita. Um alvo sem imagem mantém a apresentação original. Imagens são carregadas sob demanda e reutilizadas entre placas. São 238 nomes únicos de alvos de caça regulares no catálogo atual, abaixo do limite atual de 300 arquivos do pacote considerando os dez arquivos web.

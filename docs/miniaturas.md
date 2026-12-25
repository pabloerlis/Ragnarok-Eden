# Miniaturas de referência dos monstros

Introduzidas na versão web 1.11.0. O guia exibe uma imagem estática por alvo junto aos objetivos da missão expandida, inclusive na rota. Imagens locais, indexadas pelo nome exato do alvo; funcionam sem Internet depois da sincronização. As imagens não alteram os objetivos nem os dados de missões.

## Primeira placa (1–39)

11 de 14 alvos identificados, a partir de gráficos publicados no site oficial japonês de Ragnarok Online. As imagens do fan kit são ilustrações; as do guia de monstros são miniaturas oficiais. Os GIFs foram convertidos em PNG estático; as ilustrações foram reduzidas para, no máximo, 256 px. Não foram extraídos arquivos do cliente do jogo.

| Alvo | Arquivo | Fonte |
|---|---|---|
| Ambernite | ambernite.png | [Fan kit](https://ragnarokonline.gungho.jp/special/fankit/assets/img/monster/boss-general-monster/86ambernite.png) |
| Esporo | esporo.png | [Fan kit](https://ragnarokonline.gungho.jp/special/fankit/assets/img/monster/boss-general-monster/14spore.png) |
| Esqueleto | esqueleto.png | [Guia oficial](https://ragnarokonline.gungho.jp/navi/gamedata/images/monster/skeleton.gif) |
| Hidra | hidra.png | [Fan kit](https://ragnarokonline.gungho.jp/special/fankit/assets/img/monster/boss-general-monster/60hydra.png) |
| Jiboia | jiboia.png | [Fan kit](https://ragnarokonline.gungho.jp/special/fankit/assets/img/monster/boss-general-monster/24snake.png) |
| PecoPeco | pecopeco.png | [Fan kit](https://ragnarokonline.gungho.jp/special/fankit/assets/img/monster/boss-general-monster/19pecopeco.png) |
| Rabo de Verme | rabo-de-verme.png | [Guia oficial](https://ragnarokonline.gungho.jp/navi/gamedata/images/monster/worm_tail.gif) |
| Rocker | rocker.png | [Fan kit](https://ragnarokonline.gungho.jp/special/fankit/assets/img/monster/boss-general-monster/46rocker.png) |
| Salgueiro | salgueiro.png | [Fan kit](https://ragnarokonline.gungho.jp/special/fankit/assets/img/monster/boss-general-monster/10wilow.png) |
| Zangão | zangao.png | [Guia oficial](https://ragnarokonline.gungho.jp/navi/gamedata/images/monster/hornet.gif) |
| Zumbi | zumbi.png | [Guia oficial](https://ragnarokonline.gungho.jp/navi/gamedata/images/monster/zombie.gif) |

Pendentes: Megalodon, Muka e Sapo de Thara. Sem imagem incorreta ou substituta. Consulte o catálogo pelo comando `python3 scripts/prepare-sprites.py --list '1–39'`; para a placa seguinte, use `'40–69'`.

## Direitos e créditos

© Gravity Co., Ltd. & Lee MyoungJin(studio DTDS). All Rights Reserved.  
Published by GungHo Online Entertainment, Inc.

As imagens de terceiros não integram a licença do código. São usadas somente como referências visuais neste guia de fãs não comercial, nos termos do [fan kit oficial](https://ragnarokonline.gungho.jp/special/fankit/) e das [diretrizes oficiais de direitos autorais](https://ragnarokonline.gungho.jp/support/play-manner/copyright.html), consultadas em 25/12/2026. O [guia oficial de monstros](https://ragnarokonline.gungho.jp/navi/gamedata/monster/) complementa o fan kit. Não se trata de um pacote de recursos do jogo; não usar as imagens fora das permissões dos titulares.

## Expansão e empacotamento

Colocar somente PNGs estáticos cuja utilização no guia esteja autorizada em `web/assets/mobs/`, com os nomes informados pelo gerador. Dimensões máximas de 512 × 512 px e até 512 KiB por imagem. Registrar fonte e autorização antes de publicar.

```sh
python3 scripts/manifest.py
python3 scripts/validate.py
node scripts/test-web.js
node scripts/test-mission-flow.js
node scripts/test-route-engine.js
node scripts/test-filter-engine.js
node scripts/test-booster-engine.js
```

O gerador indexa os PNGs disponíveis. O atualizador do APK entrega os arquivos pelo mesmo manifesto SHA-256, sem recompilar o APK. Alvos sem imagem mantêm a apresentação original; as imagens são carregadas sob demanda e reutilizadas entre placas.

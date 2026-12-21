# Auditoria dos dados do roteiro — 21/12/2026

## Catálogo preservado
- 304 missões: 210 de placas, 20 de entrega, 74 especiais.
- Nenhum ID, requisito de nível, objetivo, quantidade, XP, mapa ou condição de acesso antigo foi alterado.
- 181 códigos de mapa diferentes; todos possuem rótulo. 299 missões têm mapa referenciado por fonte, 5 têm indicação sugerida, e 2 destas não têm mapa confirmado. 55 acessos são desconhecidos. As recompensas de missão são valores de referência da tabela comunitária, não uma leitura do servidor Nidhogg.

## Elementos de caça
- 294 de 336 objetivos de caça têm propriedade documentada (87,5%); 42 permanecem sem informação, incluindo objetivos genéricos de múltiplos monstros. Nenhuma correspondência conflitante foi aceita.
- Das 107 caçadas em placas de níveis 100 a 140, 92 têm elemento documentado (86%).
- Foram lidas tabelas com monstros e propriedades em 164 mapas. Correspondências exigem o nome do alvo ou um alias declarado na lista de monstros de um mapa indicado na missão; só variações de caixa, acentos e espaços são normalizadas. Não se presume a propriedade por cor, família ou nome aparente.
- Campos adicionados no objetivo: `element` (propriedade), `elementLevel` (1–4), `elementSource` (URL da página consultada) e, quando pertinente, `elementSourceTarget` (nome encontrado na página).
- A denominação "Morto-vivo" na coluna Elemento do LATAM RO Database é normalizada para **Maldito**; não foi confundida com a raça.
- Fontes comunitárias explicitamente LATAM: [LATAM RO Database](https://latamro.com/monstros/) (consulta ao catálogo 15/12/2026; páginas de mapa citam cliente de 11/12/2026) e [RagnaPlace LATAM](https://ragnaplace.com/pt/ro/latam/map/moro_vol). Exemplos verificáveis: [Juperos 1](https://latamro.com/mapa/juperos_01/), [Glastheim](https://latamro.com/mapa/gl_cas02/), [Círculo de Fogo](https://ragnaplace.com/pt/ro/latam/map/moro_vol).
- Propriedades ausentes devem ser exibidas como não informadas, e não confundidas com Neutro. Objetivos "Monstros do mapa" não recebem um elemento único.

## Conectividade
- A consulta de 65 páginas de mapas LATAM recuperou 283 conexões dirigidas, envolvendo 175 mapas (incluindo intermediários). 86 dos 181 mapas de missão possuem pelo menos uma ligação conhecida no grafo.
- `mapAdjacency`: dicionário de código de mapa de origem para lista de códigos de destino; `mapAdjacencySources` contém a URL de evidência de cada ligação. Inclui apenas portais com códigos explicitamente indicados na seção Teleportes da RagnaPlace LATAM; origens também podem ser confirmadas pela seção de teleportes que chegam ao mapa.
- Exemplo verificável: [Glastheim — Caverna Profunda 1](https://ragnaplace.com/pt/ro/latam/map/gl_dun01).
- O grafo é incompleto; inexistência de ligação cadastrada não significa que a passagem seja impossível. Número de portais não equivale a distância física, tempo de caminhada, disponibilidade de asas/teleportes, ou acesso liberado. Requisitos de cada missão continuam aplicáveis.
- Evita-se classificar rotas desconexas como distância real ou atribuir um elemento sem fonte.
- Dados conferidos em páginas de terceiros; nenhum deles constitui consulta ao vivo ou validação oficial no servidor Nidhogg.

## Verificação
- Comparação integral do catálogo anterior após retirar os campos novos: idêntico.
- 294 elementos válidos, níveis elementais 1–4, fonte HTTPS.
- 283 arestas dirigidas, sem auto-conexão ou duplicação, todas com URL específica de origem ou destino.

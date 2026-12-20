# Revisão técnica — Ragnarok Eden 1.1.0

Data: 20/12/2026. Referência: Ragnarok Online LATAM, servidor Nidhogg.

## Critérios de evidência

1. Comunicados oficiais da GNJOY Americas: alterações de mecânica, novos quadros, acessos e restrições.
2. Textos de missões do cliente PT-LATAM quando disponíveis (registros de Divine Pride).
3. Dados de mapas e monstros de bases comunitárias LATAM, preferindo dados recentes do cliente.
4. Tabela comunitária das missões do Éden como referência dos registros não publicados oficialmente em formato completo.

Uma localização citada em base de dados não garante o acesso no personagem, o funcionamento de uma quest ou a quantidade da missão em tempo real. Não se utilizam quantidades inventadas; quando a localização não pôde ser confirmada após uma atualização, o catálogo indica a incerteza em vez de recomendar o mapa antigo.

## Escopo

- 304 registros, em oito categorias, revistos em blocos.
- Quatro arquivos web compatíveis com o APK-base; sem alteração do Java, protocolo de sincronização ou armazenamento local.
- IDs históricos das missões preservados. Dados de objetivos legados permitem reconciliar checklists quando nomes/quantidades forem corrigidos.
- Fonte vinculada por registro; notas explícitas em conflitos, acessos condicionais e dados não confirmados.

## Documentos de apoio

- [Placas 1–99](auditoria-1-99.md)
- [Placas 100–140](auditoria-100-140.md)
- [Quadro avançado 130–190+](auditoria-130-190.md)
- [Caçadas especiais e itens](auditoria-especiais.md)
- [Experiência de uso e design](auditoria-ux.md)
- [Engenharia e testes](auditoria-engenharia.md)

## Comparativo com 1.0.1

- 304 fichas; 181 códigos de mapa utilizados com rótulos; 170 com página específica consultada.
- 441 URLs distintas de referência (oficiais, comunitárias e registros do cliente).
- 45 fichas com lista de mapas alterada, 166 com informação de acesso revisada, 27 com correções ou complementos de objetivos.
- 299 fichas com mapa citado em fonte; 5 com rota incerta. Duas não têm mapa atual confirmado após a reforma de Thanatos.
- A maior cobertura não significa confirmação presencial dos contadores ou acessos. As fichas de caçadas especiais continuam sem quantidade quando não há valor documentado.

## Publicação

A atualização de conteúdo deve ser publicada junto do manifesto num único commit. Evitar publicar diretamente mudanças que não passaram nos testes. O usuário atualiza o pacote web pelo botão **Atualizar**, sem baixar outro APK.

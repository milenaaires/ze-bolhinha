# Zé Bolhinha: protótipo do jogo de cartas

Protótipo da Sofia para a reunião de 24/11 do Grupo 1 (issue #34). Objetivo votado em 19/11: **do lado do algoritmo, simular como as pessoas são facilmente manipuladas por notícias falsas e desinformação.**

## Como abrir

Não precisa instalar nada. Dê duplo clique nos arquivos:

| Arquivo | Para quê |
|---|---|
| `index.html` | Jogar na tela, passando o aparelho entre as pessoas, com bots opcionais para completar a mesa (3 a 6 jogadores) |
| `cartas.html` | Imprimir tudo em A4: notícias (frente e verso), impactos, papéis, objetivos, obras, notas de R$ 200, tabuleiro e fichas |
| `regras.html` | Manual curto e argumentos para a apresentação |

## A ideia em 30 segundos

- Você conquista estados **convencendo a mesa**, não rolando dados.
- No seu turno, você apresenta uma notícia **com as suas palavras**: a mesa não vê a manchete original até a checagem. Só você sabe se ela é FATO ou FAKE, e pode reformular, enfatizar, omitir detalhes ou blefar (só não pode trocar o assunto). A mesa vota **Acredito** ou **Duvido**. Na checagem, se a maioria **contestar** o que foi contado, quem apresentou perde a conquista (ou paga R$ 200).
- **O algoritmo impulsiona o que a maioria acredita.** Se a maioria acreditar, você conquista o estado, seja a notícia verdadeira ou falsa.
- Quando uma fake engana a mesa, o **termômetro de polarização** sobe: 1 ponto se só a maioria acreditou e 2 se todos acreditaram. Empate na votação (FATO ou FAKE) também sobe 1. Se ele chegar a 10, **todo mundo perde**.
- Misturadas às notícias há 10 cartas de **escândalo (blindagem)**, 1 para cada 9 notícias. Quem tira guarda na mão e, num turno seguinte, pode blindar um estado seu para sempre. Em troca, o termômetro sobe **2** para todo mundo.
- **Dinheiro compra alcance, não verdade.** Quem apresenta pode patrocinar o post (R$ 300 por +1 ACREDITO, até 2) e o dono do alvo pode pagar direito de resposta (R$ 300 por +1 DUVIDO, até 2). Como ação do turno, dá para financiar uma checagem (R$ 700): o termômetro baixa 1 para todo mundo.
- Também há fatos históricos absurdos e reais (Jânio e o biquíni, o rinoceronte Cacareco), obras (públicas e de investimento privado) e licitações.

## Conteúdo e fontes

- As 90 notícias (45 FATO e 45 FAKE) e os 8 impactos estão em `js/noticias.js`, cada um com link para a fonte (Aos Fatos, Boatos.org, Câmara dos Deputados, Fiocruz, jornais).
- Seguindo o que o grupo combinou, **nada é partidário**: são curiosidades históricas e boatos virais de saúde, golpes e clima.
- Para revisar antes de imprimir:
  - **Discoporto (MT):** só uma fonte encontrada.
  - **Cacareco:** o número de votos varia entre as fontes (cerca de 95 a 100 mil).
  - **Checadores:** as fakes vêm de Aos Fatos, Boatos.org, E-farsas, Comprova e órgãos oficiais (Receita, Banco Central, Apple).
  - **Boatos criados para o jogo:** K16, K17 e K18 são FAKEs inventadas (o verso mostra o selo "boato criado para o jogo") e a fonte conta a história real.
  - **F41 (fronteira com a França):** a fonte mais direta é um relatório do Senado francês, em francês.

## Estrutura

```
js/data.js          estados, vizinhanças, papéis, objetivos, obras, regras numéricas
js/noticias.js      cartas de notícia, impacto e escândalo (blindagem)
js/engine.js        regras puras (sem DOM)
js/bots.js          comportamento dos bots
js/ui.js            interface do jogo
js/painel.js        mesa de jogadores e painel pessoal (a bolha com objetivo, progresso e dinheiro)
js/vidro.js         refração do vidro líquido nas bordas dos painéis (Chrome e Edge)
js/render.js        desenho das cartas (tela e impressão)
js/art.js           ilustrações em SVG (Zé Bolhinha caramelo, lobo-guará, óculos)
js/mapa-brasil.js   contornos dos estados
tests/simular.js    simula partidas só com bots
tests/termometro.js regras do termômetro de polarização
tests/poderes.js    poderes dos personagens
tests/renda.js      renda detalhada e extrato do dinheiro
tests/painel.js     progresso do objetivo e painéis do jogador
tests/gastos.js     post patrocinado, direito de resposta e checagem financiada
tests/historico.js  linha do tempo de posse de cada estado
tests/leilao.js     conta da licitação e do leilão
```

Para mudar valores (dinheiro inicial, multas, tamanho do termômetro, número de rodadas), edite `REGRAS` em `js/data.js`.

Para testar o equilíbrio do jogo, rode `node tests/simular.js 500`. Ele mostra como as partidas terminam e quais objetivos vencem mais. Para conferir as regras, rode `node tests/termometro.js`, `node tests/poderes.js`, `node tests/renda.js`, `node tests/painel.js`, `node tests/gastos.js`, `node tests/historico.js` e `node tests/leilao.js`. No jogo, clique num estado do mapa para ver o dono atual e o histórico dele.

## Créditos

- **Mapa:** [@svg-maps/brazil](https://github.com/VictorCazanave/svg-maps), de Victor Cazanave, licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **Ilustrações e textos:** feitos para o protótipo. As notas de R$ 200 são "dinheiro de mentirinha" do Banco da Bolha.

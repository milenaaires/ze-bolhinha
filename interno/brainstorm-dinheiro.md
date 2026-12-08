# Novas formas de gastar dinheiro (issue #52)

Brainstorm de onde o dinheiro pode entrar no jogo, com referências de outros jogos, o que foi implementado e o que ficou para depois.

## O problema

Nas partidas de teste, quem tinha muito mais dinheiro que os outros não ganhava vantagem real: não havia onde usar o dinheiro a seu favor com frequência. Antes desta mudança, o dinheiro servia para:

- construir ou licitar obras (uma por estado, e só nos estados que você domina);
- a espiada do Jornalista;
- o objetivo "Junte R$ 3.200";
- o desempate no fim das 15 rodadas.

Os números da simulação só com bots (`dev` antes da mudança, 2.000 partidas) confirmam o que a mesa sentiu:

- 77% das partidas terminaram com o termômetro estourado (todo mundo perde);
- o saldo médio na rodada 10 era de R$ 1.535, a maior parte parada no bolso;
- quem estava mais rico na rodada 6 venceu 22% das partidas que tiveram vencedor, praticamente o mesmo que um sorteio.

## Princípios

1. **O dinheiro compra alcance, não verdade.** Quem decide continua sendo a mesa. Nenhuma mecânica conquista estado sem votação.
2. **Oportunidade constante.** Tem que dar para gastar em quase todo turno, inclusive no turno dos outros.
3. **Funciona na mesa física.** Regra curta, só com notas de R$ 200 e anúncio em voz alta.
4. **Conversa com o tema.** Cada gasto imita algo real do ecossistema de desinformação.

## Ideias

| Ideia | Como funciona | Referências | Situação |
|---|---|---|---|
| **Post patrocinado** | Quem apresenta paga R$ 300 por +1 ACREDITO na contagem, até 2. É público: a mesa sabe antes de votar. | Anúncios pagos e microdirecionamento em [Troll Factory](https://thenextweb.com/news/this-game-shows-you-how-bots-and-trolls-spread-fake-news-on-social-media) (Yle); moedas que viram ação direta em [Coup](https://en.wikipedia.org/wiki/Coup_(card_game)), como o assassinato por 3 moedas. | **Implementada** |
| **Direito de resposta** | O dono do estado em disputa paga R$ 300 por +1 DUVIDO, até 2, depois do debate. | O direito de resposta da lei eleitoral brasileira; a contra-ação de [Coup](https://en.wikipedia.org/wiki/Coup_(card_game)), em que a Condessa bloqueia o assassinato. | **Implementada** |
| **Financiar checagem** | Ação do turno: paga R$ 700 e o termômetro baixa 1. Ajuda a mesa inteira, inclusive quem não pagou. | A ameaça compartilhada de jogos cooperativos como Pandemic e a trilha DEFCON de Twilight Struggle; em [Fake It To Make It](https://www.ibtimes.co.uk/fake-it-make-it-scarily-realistic-game-that-simulates-spread-viral-clickbait-fake-news-1614167), a checagem de um veículo real derruba a credibilidade do site falso. | **Implementada** |
| Fazenda de bots | Paga para conquistar um estado neutro vizinho sem votação; o termômetro sobe 1. | Botnets em [Troll Factory](https://yle.fi/news/3-10972974). | Descartada por enquanto: conquista sem convencer ninguém, o contrário da ideia central. |
| Aditivo contratual | Paga para "ampliar" uma obra: mais R$ 100 de renda ou mais 1 de defesa. | Casas e hotéis do Banco Imobiliário (Monopoly). | Para depois. Dinheiro que gera dinheiro tende a deixar o rico disparar; precisa de teto. |
| Campanha regional | Paga para ter +1 ACREDITO em qualquer alvo de uma região por uma rodada. | Campanha e propaganda por região em [1960: The Making of the President](https://en.wikipedia.org/wiki/1960:_The_Making_of_the_President). | Para depois. Bom para objetivos de região; precisa de marcador na mesa física. |
| Comprar escândalo | Paga para comprar uma carta de blindagem do baralho. | Cartas de desenvolvimento compradas com recursos em Catan. | Para depois. A blindagem sobe o termômetro em 2; comprar blindagem pode acelerar a derrota coletiva. |
| Credibilidade da fonte | Paga para que a sua próxima notícia não possa ser contestada, ou para reduzir multa de fake desmentida. | Em [Fake It To Make It](https://kotaku.com/fake-news-video-game-is-a-little-too-real-1793660926), investir no visual do site o deixa mais confiável. | Para depois. Conversa com a contestação da #49; esperar ela entrar. |
| Suborno de votos | Um jogador paga outro para votar de um jeito. | Subornos de Sheriff of Nottingham. | Descartada: o tema do jogo é desinformação, não corrupção, e a negociação entre jogadores deixa cada rodada mais longa. |

## O que foi implementado

- **Post patrocinado:** R$ 300 por +1 ACREDITO, até 2 por notícia. Na tela, aparece na hora de esconder a carta e fica num selo à vista no debate e no voto.
- **Direito de resposta:** R$ 300 por +1 DUVIDO, até 2 por notícia, só para o dono do estado em disputa. Na tela, é uma decisão pública depois do debate.
- **Financiar checagem:** nova ação do turno, R$ 700, o termômetro baixa 1.
- Os votos pagos não contam para a unanimidade (que só olha os votantes) e o dinheiro não volta se a notícia não colar.
- Os bots compram votos só quando o estado em disputa conta para o objetivo deles, guardam R$ 200 para multas e só financiam checagem com o termômetro a 2 de estourar. Quem tem o objetivo de juntar dinheiro não gasta.
- Valores em `REGRAS` (`js/data.js`): `custoPatrocinio`, `custoResposta`, `maxPagosPorNoticia`, `custoChecagem` e `checagemTermometro`.

## Efeito na simulação

Entre 2.000 e 3.000 partidas só com bots, de 3 a 6 jogadores (o script de comparação fica fora do repositório; `node tests/simular.js` mostra os fins de partida). No teste de vantagem, um jogador sorteado começa com R$ 1.500 a mais, e a conta só considera partidas em que ele não tem o objetivo de dinheiro, para medir a vantagem que vem do uso do dinheiro e não da meta "Junte R$ 3.200".

| Medida | Antes (`dev`) | Depois |
|---|---|---|
| Vitória de quem começa com R$ 1.500 a mais | 35,6% | 37,1% |
| Vitória do mesmo lugar sem dinheiro extra | 29,1% | 28,3% |
| Vantagem do dinheiro extra | +6,5 p.p. | +8,8 p.p. |
| Partidas que terminam com o termômetro estourado | 77% | 59% |
| Partidas que terminam com alguém cumprindo o objetivo | 22% | 40% |
| Turnos por partida | 28,7 | 24,7 |

Duas observações:

- Com só +1 voto pago por lado, a vantagem do dinheiro extra caiu (+5 p.p.): o bot rico gastava em patrocínio em vez de construir obras. Com até 2 por lado, o dinheiro vira uma disputa de lances entre quem ataca e quem defende, e a vantagem passa dos +6,5 p.p. de antes.
- Bots votam pela plausibilidade da manchete e não argumentam. A vantagem real só vai aparecer em partidas com pessoas; os números acima servem para ver se nada quebrou e para onde os valores apontam.

## Para testar na mesa

- Os preços (R$ 300, R$ 300 e R$ 700) estão bons? A checagem barata demais deixa o jogo longo; cara demais, ninguém paga.
- Até 2 votos pagos por lado é o teto certo? Com 3 jogadores (2 votantes), 2 votos pagos pesam tanto quanto a mesa inteira.
- O direito de resposta deve ser anunciado (como está) ou secreto, revelado só na contagem?
- Vale limitar a checagem a uma por rodada para a mesa toda?
- O jogo ficou mais curto na simulação, o que ajuda a #46. Confirmar com pessoas.

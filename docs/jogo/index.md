# O jogo

## Uma mesa, muitas versões da mesma notícia

![Ilustração do protótipo do Zé Bolhinha: mapa no centro da mesa, cartas de notícia e painel de jogadores](../assets/images/mesa-de-jogo.svg)

O **Zé Bolhinha** é um jogo de cartas sobre desinformação, persuasão e bolhas de informação. Os participantes disputam estados brasileiros contando notícias com as próprias palavras. A mesa vota no que ouviu; só depois a carta revela a manchete original e a checagem.

O jogo torna visível uma dinâmica conhecida dos feeds: o que convence e engaja pode ganhar alcance, mesmo quando não é verdade. A regra não premia a checagem antes do voto — a checagem vem depois.

[Jogar o protótipo no navegador](demo/index.html){ .md-button .md-button--primary }

[Baixar as cartas para imprimir (PDF)](demo/cartas.pdf){ .md-button }

[Abrir o manual](demo/regras.html){ .md-button }

## Como funciona uma rodada

![Fluxo do turno: apresentar uma notícia, votar, revelar a checagem e atualizar o jogo](../assets/images/fluxo-da-rodada.svg)

1. **Apresente uma notícia.** Quem joga vê a carta e conta a história com suas palavras. Pode enfatizar, omitir detalhes ou blefar, sem trocar o assunto.
2. **A mesa vota.** As outras pessoas escolhem “Acredito” ou “Duvido”, sem ver a manchete original.
3. **O algoritmo impulsiona a maioria.** Se a maioria acreditar, quem contou conquista o estado em disputa, seja a notícia verdadeira ou falsa.
4. **A checagem aparece.** A carta é virada para revelar FATO ou FAKE e sua fonte. Quando uma fake convence, a polarização sobe.
5. **O jogo continua.** A pessoa pode escolher entre apresentar notícia, jogar impacto, construir ou licitar uma obra, usar uma blindagem que guardou ou financiar uma checagem.

## Componentes

![Cartas do protótipo: notícia compartilhada, checagem e blindagem](../assets/images/cartas-do-prototipo.svg)

| Componente | Para que serve |
|---|---|
| **Mapa do Brasil** | Acompanhar quem domina os 27 estados e quais territórios estão em disputa. |
| **Cartas de notícia** | Apresentar manchetes inspiradas em fatos e boatos; no verso há checagem e fonte. |
| **Papéis públicos** | Dar habilidades diferentes, como Influencer, Jornalista, Empresário e Checadora. |
| **Objetivos secretos** | Criar condições individuais de vitória que os outros não conhecem. No protótipo digital, o objetivo, o progresso, a habilidade e o dinheiro de quem joga ficam num painel próprio, que só aparece na vez dessa pessoa. |
| **Cartas de impacto** | Aplicar eventos históricos que mexem com dinheiro, território ou polarização. |
| **Obras e licitações** | Todo estado tem uma obra. Todas rendem dinheiro, mas só a obra pública defende o estado e conta para o objetivo de obras. |
| **Dinheiro na disputa** | Quem apresenta pode patrocinar o post (+1 ACREDITO por R$ 300) e o dono do alvo pode pagar direito de resposta (+1 DUVIDO por R$ 300), até 2 de cada lado. Financiar uma checagem custa R$ 700 e baixa a polarização para todo mundo. |
| **Recuperação Judicial** | Quem não consegue pagar uma multa ou um impacto tem as obras leiloadas, depois entrega estados (um a cada R$ 200) e, se nem isso fechar a conta, é eliminado. |
| **Cartas de blindagem** | Proteger para sempre um estado seu; o custo coletivo é elevar a polarização. |
| **Termômetro e trilha de rodadas** | Acompanhar o risco de derrota coletiva e o limite da partida. |

## Regras em resumo

- **3 a 6 participantes**, com bots opcionais para completar a mesa.
- Cada jogador começa com **R$ 1.000** e três estados sorteados.
- A partida tem até **10 rodadas**, com até 45 segundos para apresentar cada notícia. No início do turno, cada pessoa recebe R$ 200 e mais a renda dos contratos que possui.
- Quem cumprir o próprio objetivo secreto vence imediatamente. Se o termômetro chegar a **10**, todo mundo perde; se as 10 rodadas terminarem, ganha quem dominar mais estados, com desempate por dinheiro.
- As cartas de blindagem protegem um estado até o fim, mas aumentam o termômetro em **2**. A blindagem só acaba se o dono for eliminado.
- Quem não consegue pagar uma multa ou um impacto entra em **Recuperação Judicial**: paga o que tem, e a dívida leva as obras a leilão, depois estados (um a cada R$ 200) e, por fim, a eliminação. Se sobrar um só jogador ativo, ele vence.

As instruções completas, exemplos e habilidades de cada papel estão no [manual do protótipo](demo/regras.html).

## Experimente e imprima

O protótipo roda no navegador sem instalação. A partida demonstrativa é **local**: as pessoas jogam no mesmo aparelho, passando a vez. O jogo online, para cada participante jogar no próprio computador, ainda é uma etapa futura e não está incluído nesta versão.

Para jogar com cartas físicas, baixe o [PDF A4](demo/cartas.pdf). Ele inclui cartas frente e verso, mapa, trilhas, fichas e dinheiro de mentirinha. A página [Cartas físicas](demo/cartas.html) permite escolher os materiais e imprimir.

## De onde veio a ideia

Na imersão, a proposta inicial do grupo era diagnosticar bolhas de informação e incentivar diversidade de fontes com um mascote virtual. O jogo de cartas é um protótipo posterior: ele transforma a hipótese sobre persuasão e alcance algorítmico em uma experiência compartilhada, que pode ser observada e discutida.

Leia também a [visão geral do projeto](../projeto/visao-geral.md), o [Discovery](../pesquisa/discovery.md) e o [andamento das entregas](../pesquisa/andamento.md).

## Fontes e autoria

As cartas de notícia incluem suas fontes de checagem no verso. As ilustrações vetoriais do caramelo, do lobo-guará e dos papéis foram desenhadas para o protótipo. O mapa base usa [@svg-maps/brazil](https://github.com/VictorCazanave/svg-maps), sob licença [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

O [código do protótipo](https://github.com/milenaaires/ze-bolhinha/tree/main/prototipo) inclui o jogo, o manual, as cartas e os arquivos de impressão.

## Histórico

| Versão | Data | Alteração | Responsável |
|---|---|---|---|
| 1.0 | 04/12/2026 | Apresentação do protótipo, regras, componentes e materiais para impressão no Pages. | Milena Aires |

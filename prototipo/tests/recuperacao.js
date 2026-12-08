/* Recuperação Judicial: dívida, leilão das obras, entrega de estados, eliminação e último ativo. Uso: node tests/recuperacao.js */
const path = require("path"), fs = require("fs"), assert = require("node:assert");
const base = path.join(__dirname, "..", "js");
for (const f of ["data.js", "noticias.js", "engine.js", "bots.js"]) {
  const p = path.join(base, f);
  if (fs.existsSync(p)) (0, eval)(fs.readFileSync(p, "utf8"));
}
const D = globalThis.ZB_DATA, E = globalThis.ZB_ENGINE, B = globalThis.ZB_BOTS;
const noticias = Array.from({ length: 24 }, (_, i) => ({ id: "n" + i, tipo: i % 2 ? "FAKE" : "FATO", manchete: "x", plausibilidade: 0.5 }));
const impactos = [{ id: "i1", titulo: "t", efeito: { tipo: "termometro", delta: 1 } }];
const FAKE = { id: "f", tipo: "FAKE", manchete: "x" };
const FATO = { id: "t", tipo: "FATO", manchete: "x" };

/* Mesa de n jogadores, todos jornalistas (sem desconto nem renda extra), com R$ 1.000 e objetivo de dinheiro (nunca cumprido). */
function mesa(n, seed) {
  const g = E.novoJogo({ seed: seed == null ? 7 : seed, noticias, impactos, jogadores: Array.from({ length: n }, (_, i) => ({ nome: "J" + i })) });
  g.vez = 0;
  g.jogadores.forEach(j => { j.papel = "jornalista"; j.objetivo = "dinheiro"; j.dinheiro = 1000; });
  Object.keys(g.dono).forEach(uf => { g.dono[uf] = null; });
  g.obras = {};
  return g;
}
const dar = (g, uf, dono, obraId, contratado) => {
  g.dono[uf] = dono;
  if (obraId) g.obras[uf] = { id: obraId, contratado: contratado == null ? dono : contratado };
};
const blindar = (g, uf) => { g.blindados[uf] = { id: "b", titulo: "b" }; };
const multaDe = valor => ({ id: "m", titulo: "m", efeito: { tipo: "pagar_uf", uf: "RJ", valor } });
/* a notícia de g.vez contra o alvo; votos na ordem de quemVota */
function jogar(g, carta, alvo, lista) {
  const votos = {};
  E.quemVota(g, g.vez).forEach((k, i) => { votos[k] = lista[i]; });
  return E.resolverNoticia(g, carta, alvo, votos);
}
/* O jogador i leva uma multa por negacionismo: apresenta g.vez = ap, só i duvida do fato. */
function multar(g, ap, i) {
  g.vez = ap;
  const votos = {};
  E.quemVota(g, ap).forEach(k => { votos[k] = k !== i; });
  return E.resolverNoticia(g, FATO, "PE", votos);
}
/* Elimina o jogador i pelo caminho do jogo: sem dinheiro, estado nem obra, ele leva uma multa. */
function quebrar(g, i, ap) {
  const j = g.jogadores[i];
  j.dinheiro = 0;
  multar(g, ap == null ? (i + 1) % g.jogadores.length : ap, i);
  assert.strictEqual(E.proximaDivida(g).etapa, "eliminacao");
  E.eliminarDevedor(g);
}

const casos = [];
const caso = (nome, fn) => casos.push([nome, fn]);

caso("AE1: devedor com R$ 50 e uma obra: o lance de R$ 500 quita os R$ 150, ele fica com R$ 350 e o contrato vai para o vencedor", () => {
  const g = mesa(3);
  g.jogadores[0].dinheiro = 50;
  dar(g, "RJ", 0, "ponte");
  jogar(g, FAKE, "PE", [false, false]);
  assert.strictEqual(g.jogadores[0].dinheiro, 0);
  const d = E.proximaDivida(g);
  assert.deepStrictEqual([d.idx, d.valor, d.etapa], [0, 150, "obra"]);
  assert.deepStrictEqual(d.obras, ["RJ"]);
  const r = E.leiloarObra(g, "RJ", { 1: 500, 2: 0 });
  assert.strictEqual(r.vencedor, 1);
  assert.strictEqual(g.jogadores[0].dinheiro, 350);
  assert.strictEqual(g.jogadores[1].dinheiro, 500);
  assert.strictEqual(g.obras.RJ.contratado, 1);
  assert.strictEqual(E.proximaDivida(g), null);
});

caso("AE2: sem lance o banco arremata pelo mínimo: o devedor recebe R$ 250, o contrato é cancelado e a obra fica sem renda", () => {
  const g = mesa(3);
  g.jogadores[0].dinheiro = 50;
  dar(g, "RJ", 0, "ponte");
  jogar(g, FAKE, "PE", [false, false]);
  const r = E.leiloarObra(g, "RJ", {});
  assert.strictEqual(r.vencedor, null);
  assert.strictEqual(g.jogadores[0].dinheiro, 250);
  assert.ok(g.obras.RJ, "a obra continua no estado");
  assert.strictEqual(g.obras.RJ.contratado, null);
  assert.strictEqual(E.contratosDe(g, 0), 0);
  assert.strictEqual(E.proximaDivida(g), null);
  g.vez = 0;
  g.jogadores[0].dinheiro = 0;
  E.encerrarTurno(g);
  E.encerrarTurno(g);
  E.encerrarTurno(g);
  assert.strictEqual(g.jogadores[0].dinheiro, D.REGRAS.renda, "só a renda básica, sem renda da obra");
});

caso("o lance do devedor não vale e lance abaixo do mínimo ou acima do saldo é ignorado", () => {
  const g = mesa(3);
  g.jogadores[0].dinheiro = 50;
  dar(g, "RJ", 0, "ponte");
  g.jogadores[2].dinheiro = 450;
  jogar(g, FAKE, "PE", [false, false]);
  const r = E.leiloarObra(g, "RJ", { 0: 900, 1: 300, 2: 500 });
  assert.strictEqual(r.vencedor, null, "mínimo R$ 400: o devedor não entra, 300 é pouco e 500 passa do saldo de 450");
  assert.strictEqual(g.obras.RJ.contratado, null);
});

caso("lance vencedor do Político: o devedor recebe a sobra calculada sobre o lance, e o vencedor paga com desconto", () => {
  const g = mesa(3);
  g.jogadores[0].dinheiro = 50;
  g.jogadores[1].papel = "politico";
  dar(g, "RJ", 0, "ponte");
  jogar(g, FAKE, "PE", [false, false]);
  const r = E.leiloarObra(g, "RJ", { 1: 500 });
  assert.strictEqual(r.custo, 250);
  assert.strictEqual(g.jogadores[1].dinheiro, 750);
  assert.strictEqual(g.jogadores[0].dinheiro, 350, "500 de lance menos 150 de dívida, e não 250 (o que o vencedor pagou) menos 150");
});

caso("dívida maior que o primeiro lance: a segunda e a terceira obra vão a leilão e a fila só esvazia quando a soma cobre", () => {
  const g = mesa(3);
  g.jogadores[0].dinheiro = 0;
  dar(g, "RJ", 0, "ponte"); dar(g, "PE", 0, "transposicao"); dar(g, "AM", 0, "estadio");
  E.aplicarImpacto(g, multaDe(1500));
  assert.strictEqual(E.proximaDivida(g).valor, 1500);
  E.leiloarObra(g, "RJ", { 1: 400 });
  assert.strictEqual(E.proximaDivida(g).valor, 1100);
  assert.strictEqual(E.proximaDivida(g).etapa, "obra");
  assert.deepStrictEqual(E.proximaDivida(g).obras.sort(), ["AM", "PE"]);
  E.leiloarObra(g, "PE", { 1: 500 });
  assert.strictEqual(E.proximaDivida(g).valor, 600);
  E.leiloarObra(g, "AM", { 2: 600 });
  assert.strictEqual(E.proximaDivida(g), null);
  assert.strictEqual(g.jogadores[0].dinheiro, 0);
});

caso("só é possível leiloar um contrato do devedor", () => {
  const g = mesa(3);
  g.jogadores[0].dinheiro = 0;
  dar(g, "RJ", 0, "ponte"); dar(g, "PE", 1, "transposicao");
  E.aplicarImpacto(g, multaDe(100));
  assert.throws(() => E.leiloarObra(g, "PE", { 1: 900 }));
  assert.throws(() => E.leiloarObra(g, "SP", {}));
});

caso("obras acabam antes da dívida: o restante passa para a etapa de estados", () => {
  const g = mesa(3);
  g.jogadores[0].dinheiro = 0;
  dar(g, "RJ", 0, "ponte"); dar(g, "SP", 0); dar(g, "MG", 0); dar(g, "ES", 0);
  E.aplicarImpacto(g, multaDe(1000));
  E.leiloarObra(g, "RJ", { 1: 400 });
  const d = E.proximaDivida(g);
  assert.deepStrictEqual([d.etapa, d.valor, d.necessarios, d.aEntregar], ["estado", 600, 3, 3]);
  assert.deepStrictEqual(d.estados.sort(), ["ES", "MG", "RJ", "SP"]);
});

caso("R7: obra pública leiloada continua dando +1 DUVIDO ao dono do estado", () => {
  const g = mesa(3);
  g.jogadores[0].dinheiro = 50;
  dar(g, "RJ", 0, "ponte");
  jogar(g, FAKE, "PE", [false, false]);
  E.leiloarObra(g, "RJ", { 1: 500 });
  g.vez = 1;
  const res = jogar(g, FAKE, "RJ", [true, true]);
  assert.strictEqual(res.duvido, 1);
  assert.ok(res.extras.some(x => x.includes("defesa")));
});

caso("AE3: sem obras, dívida de R$ 300 e quatro estados, um blindado: pede dois estados, e blindado ou alheio é recusado", () => {
  const g = mesa(3);
  g.jogadores[0].dinheiro = 0;
  dar(g, "RJ", 0); dar(g, "SP", 0); dar(g, "MG", 0); dar(g, "ES", 0); dar(g, "PR", 1);
  blindar(g, "ES");
  E.aplicarImpacto(g, multaDe(300));
  const d = E.proximaDivida(g);
  assert.deepStrictEqual([d.etapa, d.valor, d.necessarios, d.aEntregar], ["estado", 300, 2, 2]);
  assert.deepStrictEqual(d.estados.sort(), ["MG", "RJ", "SP"]);
  assert.throws(() => E.entregarEstados(g, ["ES", "SP"]), /blindad/i);
  assert.throws(() => E.entregarEstados(g, ["PR", "SP"]));
  assert.throws(() => E.entregarEstados(g, ["SP"]));
  assert.throws(() => E.entregarEstados(g, ["SP", "SP"]));
  const r = E.entregarEstados(g, ["SP", "MG"]);
  assert.strictEqual(r.eliminado, false);
  assert.strictEqual(g.dono.SP, null);
  assert.strictEqual(g.dono.MG, null);
  assert.strictEqual(g.dono.RJ, 0);
  assert.strictEqual(E.proximaDivida(g), null);
});

caso("R8: R$ 100 custa um estado e R$ 300 custa dois", () => {
  const g = mesa(3);
  g.jogadores[0].dinheiro = 0;
  dar(g, "SP", 0); dar(g, "MG", 0);
  E.aplicarImpacto(g, { id: "m", titulo: "m", efeito: { tipo: "pagar_uf", uf: "SP", valor: 100 } });
  assert.strictEqual(E.proximaDivida(g).aEntregar, 1);
  E.entregarEstados(g, ["MG"]);
  assert.strictEqual(E.proximaDivida(g), null);
});

caso("AE4: um estado comum, um blindado e R$ 300 de dívida: entrega o comum, é eliminado e o blindado vira neutro sem blindagem", () => {
  const g = mesa(3);
  g.jogadores[0].dinheiro = 0;
  g.jogadores[0].blindagens = [{ id: "b2", tipo: "BLINDAGEM", titulo: "b2" }];
  dar(g, "RJ", 0); dar(g, "ES", 0);
  blindar(g, "ES");
  E.aplicarImpacto(g, multaDe(300));
  const d = E.proximaDivida(g);
  assert.deepStrictEqual([d.etapa, d.necessarios, d.aEntregar], ["estado", 2, 1]);
  const r = E.entregarEstados(g, ["RJ"]);
  assert.strictEqual(r.eliminado, true);
  assert.strictEqual(g.jogadores[0].eliminado, true);
  assert.strictEqual(g.dono.ES, null);
  assert.strictEqual(g.blindados.ES, undefined);
  assert.strictEqual(g.jogadores[0].blindagens.length, 0);
  assert.ok(g.descarteNoticias.some(c => c.id === "b2"), "a carta de blindagem da mão vai para o descarte");
  assert.strictEqual(E.proximaDivida(g), null, "a eliminação encerra a dívida restante");
  assert.deepStrictEqual(E.alvosValidos(g, 1).includes("ES"), true, "o estado agora pode ser conquistado");
});

caso("AE5: quem perdeu todos os estados mas não deve nada continua jogando; ao levar uma multa, é eliminado", () => {
  const g = mesa(3);
  g.jogadores[0].dinheiro = 0;
  dar(g, "SP", 1);
  assert.strictEqual(E.proximaDivida(g), null);
  assert.ok(E.quemVota(g, 1).includes(0));
  assert.ok(E.alvosValidos(g, 0).length > 0);
  g.vez = 0;
  jogar(g, FAKE, "PE", [false, false]);
  assert.strictEqual(E.proximaDivida(g).etapa, "eliminacao");
  E.eliminarDevedor(g);
  assert.strictEqual(g.jogadores[0].eliminado, true);
});

caso("AE6: numa mesa de 3 com dois eliminados, o jogador que sobrou vence na hora", () => {
  const g = mesa(3);
  g.jogadores[1].dinheiro = 0;
  g.jogadores[2].dinheiro = 0;
  g.vez = 0;
  E.resolverNoticia(g, FATO, "PE", { 1: false, 2: false });
  E.eliminarDevedor(g);
  assert.strictEqual(g.fim, null, "ainda há dois ativos");
  E.eliminarDevedor(g);
  assert.deepStrictEqual(g.fim, { tipo: "ultimo", vencedor: 0 });
  assert.strictEqual(E.proximaDivida(g), null);
  assert.strictEqual(E.encerrarTurno(g).tipo, "ultimo");
});

caso("AE7: construir obra com todo o saldo deixa R$ 0 e nenhuma dívida", () => {
  const g = mesa(3);
  g.jogadores[0].dinheiro = 800;
  dar(g, "RJ", 0);
  E.construirObra(g, "ponte");
  assert.strictEqual(g.jogadores[0].dinheiro, 0);
  assert.strictEqual(E.proximaDivida(g), null);
  E.encerrarTurno(g);
});

caso("R13: negacionismo com três devedores: as dívidas seguem a ordem da mesa a partir de quem está na vez", () => {
  const g = mesa(4);
  g.jogadores.forEach(j => { j.dinheiro = 0; });
  g.vez = 2;
  const votos = { 0: false, 1: false, 3: false };
  E.resolverNoticia(g, FATO, "PE", votos);
  const ordem = [];
  for (let d = E.proximaDivida(g); d; d = E.proximaDivida(g)) {
    ordem.push(d.idx);
    E.eliminarDevedor(g);
  }
  assert.deepStrictEqual(ordem, [3, 0, 1]);
});

caso("duas multas na mesma ação do mesmo jogador viram uma só dívida", () => {
  const g = mesa(4);
  g.jogadores[1].dinheiro = 0;
  dar(g, "SP", 1); dar(g, "MG", 1); dar(g, "ES", 1);
  E.aplicarImpacto(g, { id: "m", titulo: "m", efeito: { tipo: "pagar_regiao", regiao: "Sudeste", valor: 100 } });
  E.aplicarImpacto(g, { id: "m", titulo: "m", efeito: { tipo: "pagar_uf", uf: "SP", valor: 100 } });
  assert.strictEqual(E.proximaDivida(g).valor, 400);
  assert.strictEqual(g.dividas.length, 1);
});

caso("eliminado não vota: a unanimidade conta só os ativos", () => {
  const g = mesa(4);
  quebrar(g, 1, 0);
  g.vez = 0;
  assert.deepStrictEqual(E.quemVota(g, 0), [2, 3]);
  const res = E.resolverNoticia(g, FAKE, "PE", { 2: true, 3: true });
  assert.strictEqual(res.unanime, true);
});

caso("eliminado não recebe nem paga em impacto para todos", () => {
  const g = mesa(4);
  quebrar(g, 1, 0);
  g.vez = 0;
  E.aplicarImpacto(g, { id: "r", titulo: "r", efeito: { tipo: "todos_recebem", valor: 200 } });
  assert.strictEqual(g.jogadores[1].dinheiro, 0);
  assert.strictEqual(g.jogadores[2].dinheiro, 1200);
  E.aplicarImpacto(g, { id: "p", titulo: "p", efeito: { tipo: "todos_pagam", valor: 5000 } });
  assert.strictEqual(g.dividas.length, 3, "os três ativos devem; o eliminado não");
  assert.ok(g.dividas.every(d => d.idx !== 1));
});

caso("eliminado não aparece no ranking das rodadas", () => {
  const g = mesa(3);
  dar(g, "SP", 0); dar(g, "MG", 0);
  quebrar(g, 1, 0);
  g.jogadores[1].dinheiro = 99999;
  g.rodada = D.REGRAS.rodadasMax;
  g.vez = 2;
  g.jogadores[0].dinheiro = 10;
  const fim = E.encerrarTurno(g);
  assert.strictEqual(fim.tipo, "rodadas");
  assert.strictEqual(fim.vencedor, 0);
});

caso("eliminação de quem está na vez: a vez passa para o próximo ativo e a rodada sobe ao dar a volta, mesmo sem o jogador 0", () => {
  const g = mesa(4);
  g.jogadores[0].dinheiro = 0;
  g.vez = 0;
  jogar(g, FAKE, "PE", [false, false, false]);
  E.eliminarDevedor(g);
  E.encerrarTurno(g);
  assert.strictEqual(g.vez, 1);
  assert.strictEqual(g.rodada, 1);
  E.encerrarTurno(g);
  E.encerrarTurno(g);
  assert.strictEqual(g.vez, 3);
  E.encerrarTurno(g);
  assert.strictEqual(g.vez, 1, "pula o eliminado");
  assert.strictEqual(g.rodada, 2);
});

caso("encerrarTurno com dívida na fila lança erro", () => {
  const g = mesa(3);
  g.jogadores[0].dinheiro = 0;
  dar(g, "RJ", 0, "ponte");
  jogar(g, FAKE, "PE", [false, false]);
  assert.throws(() => E.encerrarTurno(g), /dívida/i);
  E.leiloarObra(g, "RJ", {});
  E.encerrarTurno(g);
});

caso("a contabilidade fecha: tudo que virou dívida saiu por leilão, entrega de estado ou eliminação", () => {
  const g = mesa(3);
  g.jogadores[0].dinheiro = 0;
  dar(g, "RJ", 0, "ponte"); dar(g, "SP", 0);
  E.aplicarImpacto(g, multaDe(1000));
  E.leiloarObra(g, "RJ", { 1: 400 });
  const d = E.proximaDivida(g);
  E.entregarEstados(g, d.estados.slice(0, d.aEntregar));
  const c = g.stats.dividas;
  assert.strictEqual(c.registrada, 1000);
  assert.strictEqual(c.registrada, c.leilao + c.estados + c.eliminada);
  assert.strictEqual(g.stats.recuperacoes, 1);
});

caso("bot com objetivo de obras, com uma obra pública e uma privada, leiloa a privada", () => {
  const g = mesa(3);
  g.jogadores[0].objetivo = "obras";
  dar(g, "RJ", 0, "ponte"); dar(g, "MT", 0, "ferrovia");
  assert.strictEqual(B.obraParaLeiloar(g, 0, ["RJ", "MT"]), "MT");
});

caso("bot com outro objetivo leiloa a obra de menor preço", () => {
  const g = mesa(3);
  dar(g, "AM", 0, "estadio"); dar(g, "RJ", 0, "ponte"); dar(g, "PE", 0, "transposicao");
  assert.strictEqual(B.obraParaLeiloar(g, 0, ["AM", "RJ", "PE"]), "RJ");
});

caso("bot com objetivo de região entrega primeiro os estados de fora da região", () => {
  const g = mesa(3);
  const o = D.OBJETIVOS.filter(x => x.tipo === "regiao")[0];
  g.jogadores[0].objetivo = o.id;
  const dentro = Object.keys(D.ESTADOS).filter(uf => D.ESTADOS[uf].regiao === o.regiao).slice(0, 2);
  const fora = Object.keys(D.ESTADOS).filter(uf => D.ESTADOS[uf].regiao !== o.regiao).slice(0, 2);
  dentro.concat(fora).forEach(uf => dar(g, uf, 0));
  const escolha = B.estadosParaEntregar(g, 0, dentro.concat(fora), 2);
  assert.deepStrictEqual(escolha.slice().sort(), fora.slice().sort());
  assert.strictEqual(B.estadosParaEntregar(g, 0, dentro.concat(fora), 3).filter(uf => dentro.includes(uf)).length, 1);
});

let falhas = 0;
for (const [nome, fn] of casos) {
  try { fn(); console.log("ok  ", nome); }
  catch (e) { falhas++; console.log("FALHA", nome, "\n     ", e.message); }
}
console.log(falhas ? falhas + " falha(s) de " + casos.length : "todos os " + casos.length + " casos passaram");
process.exitCode = falhas ? 1 : 0;

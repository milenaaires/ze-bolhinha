/* Novas formas de gastar dinheiro (#52): post patrocinado, direito de resposta e financiar checagem.
   Uso: node tests/gastos.js */
const path = require("path"), fs = require("fs"), assert = require("node:assert");
const base = path.join(__dirname, "..", "js");
for (const f of ["data.js", "noticias.js", "engine.js", "bots.js"]) {
  const p = path.join(base, f);
  if (fs.existsSync(p)) (0, eval)(fs.readFileSync(p, "utf8"));
}
const D = globalThis.ZB_DATA, E = globalThis.ZB_ENGINE, B = globalThis.ZB_BOTS, R = D.REGRAS;
const noticias = Array.from({ length: 24 }, (_, i) => ({ id: "n" + i, tipo: i % 2 ? "FAKE" : "FATO", manchete: "x", plausibilidade: 0.5 }));
const impactos = [{ id: "i1", titulo: "t", efeito: { tipo: "termometro", delta: 1 } }];
const FAKE = { id: "f", tipo: "FAKE", manchete: "x" };

/* Mesa de n jornalistas sem estados, todos com R$ 1.000. J0 está na vez e J1 é dono de SP (alvo vizinho do MS de J0). */
function mesa(n) {
  const g = E.novoJogo({ seed: 7, noticias, impactos, jogadores: Array.from({ length: n }, (_, i) => ({ nome: "J" + i })) });
  g.vez = 0;
  g.jogadores.forEach(j => { j.papel = "jornalista"; j.objetivo = "dinheiro"; j.dinheiro = 1000; });
  Object.keys(g.dono).forEach(uf => { g.dono[uf] = null; });
  g.obras = {};
  g.dono.MS = 0; g.dono.SP = 1;
  return g;
}
/* votos na ordem de quemVota */
function votar(g, carta, alvo, lista) {
  const votos = {};
  E.quemVota(g, g.vez).forEach((k, i) => { votos[k] = lista[i]; });
  return E.resolverNoticia(g, carta, alvo, votos);
}

const casos = [];
const caso = (nome, fn) => casos.push([nome, fn]);

caso("post patrocinado: cada compra custa R$ 300 e vale +1 ACREDITO, até 2", () => {
  const g = mesa(4);
  E.patrocinar(g); E.patrocinar(g);
  assert.strictEqual(g.jogadores[0].dinheiro, 1000 - 2 * R.custoPatrocinio);
  assert.strictEqual(E.podePatrocinar(g), false, "o terceiro passa do limite");
  assert.throws(() => E.patrocinar(g));
  const res = votar(g, FAKE, "SP", [false, false, false]); // 0 × 3 na mesa, +2 pagos
  assert.strictEqual(res.acredito, 2);
  assert.strictEqual(res.duvido, 3);
  assert.deepStrictEqual(res.extras, ["+2 do post patrocinado"]);
  assert.strictEqual(g.pagosNaNoticia, undefined, "os votos pagos valem só para esta notícia");
});

caso("o patrocínio vira a votação e o dinheiro não volta se a notícia não colar", () => {
  const g = mesa(3); // 2 votantes
  E.patrocinar(g);
  const vira = votar(g, FAKE, "SP", [true, false]); // 1 × 1 vira 2 × 1
  assert.strictEqual(vira.impulsionou, true);
  assert.strictEqual(g.dono.SP, 0);
  const g2 = mesa(3);
  E.patrocinar(g2);
  const nao = votar(g2, FAKE, "SP", [false, false]); // 1 × 2: não cola
  assert.strictEqual(nao.impulsionou, false);
  assert.strictEqual(g2.jogadores[0].dinheiro, 1000 - R.custoPatrocinio - R.multaFakeDesmentida);
});

caso("unanimidade só conta quem vota: voto pago não faz unanimidade", () => {
  const g = mesa(3);
  E.patrocinar(g);
  const res = votar(g, FAKE, "SP", [true, false]);
  assert.strictEqual(res.unanime, false);
  assert.strictEqual(res.termometro, 1);
});

caso("direito de resposta: só o dono do alvo, até 2, +1 DUVIDO cada", () => {
  const g = mesa(4);
  assert.strictEqual(E.podeResponder(g, 2, "SP"), false, "J2 não é dono de SP");
  assert.strictEqual(E.podeResponder(g, 0, "MS"), false, "quem apresenta não responde");
  E.responder(g, 1, "SP"); E.responder(g, 1, "SP");
  assert.strictEqual(E.podeResponder(g, 1, "SP"), false);
  assert.strictEqual(g.jogadores[1].dinheiro, 1000 - 2 * R.custoResposta);
  const res = votar(g, FAKE, "SP", [true, true, true]);
  assert.strictEqual(res.acredito, 3);
  assert.strictEqual(res.duvido, 2);
  assert.deepStrictEqual(res.extras, ["+2 do direito de resposta de J1"]);
});

caso("patrocínio e resposta se anulam: quem decide é a mesa", () => {
  const g = mesa(4);
  E.patrocinar(g); E.patrocinar(g);
  E.responder(g, 1, "SP"); E.responder(g, 1, "SP");
  const res = votar(g, FAKE, "SP", [true, true, false]); // FAKE: o Jornalista não ganha o +1 da credibilidade
  assert.strictEqual(res.acredito, 4);
  assert.strictEqual(res.duvido, 3);
  assert.strictEqual(res.impulsionou, true);
});

caso("sem dinheiro não compra voto e o extrato anota cada compra", () => {
  const g = mesa(3);
  g.jogadores[0].dinheiro = R.custoPatrocinio - 1;
  assert.strictEqual(E.podePatrocinar(g), false);
  g.jogadores[0].dinheiro = 1000;
  g.extrato = [];
  E.patrocinar(g);
  E.responder(g, 1, "SP");
  assert.deepStrictEqual(g.extrato.map(m => [m.idx, m.motivo, m.valor]),
    [[0, "post patrocinado", -R.custoPatrocinio], [1, "direito de resposta", -R.custoResposta]]);
});

caso("financiar checagem: paga R$ 700 e o termômetro baixa 1", () => {
  const g = mesa(3);
  g.termometro = 6;
  assert.strictEqual(E.financiarChecagem(g), 1);
  assert.strictEqual(g.termometro, 5);
  assert.strictEqual(g.jogadores[0].dinheiro, 1000 - R.custoChecagem);
  assert.strictEqual(g.stats.checagens, 1);
});

caso("checagem não roda com o termômetro em 0 nem sem dinheiro", () => {
  const g = mesa(3);
  g.termometro = 0;
  assert.strictEqual(E.podeFinanciarChecagem(g), false);
  g.termometro = 3;
  g.jogadores[0].dinheiro = R.custoChecagem - 1;
  assert.strictEqual(E.podeFinanciarChecagem(g), false);
  assert.throws(() => E.financiarChecagem(g));
});

caso("bot: compra voto só por estado do objetivo e quem junta dinheiro nunca gasta", () => {
  const g = mesa(3);
  g.jogadores[0].objetivo = "sul_ms"; // PR, SC, RS e MS
  g.dono.PR = 1;
  assert.strictEqual(B.querPatrocinar(g, 0, FAKE, "PR"), true);
  assert.strictEqual(B.querPatrocinar(g, 0, FAKE, "SP"), false, "SP não conta para o objetivo");
  g.jogadores[0].objetivo = "dinheiro";
  assert.strictEqual(B.querPatrocinar(g, 0, FAKE, "PR"), false);
  g.jogadores[1].objetivo = "estados";
  assert.strictEqual(B.querResponder(g, 1, "SP"), true);
  g.jogadores[1].dinheiro = R.custoResposta; // sem a reserva para multas
  assert.strictEqual(B.querResponder(g, 1, "SP"), false);
});

let ok = 0;
for (const [nome, fn] of casos) {
  try { fn(); ok++; console.log("ok    " + nome); }
  catch (e) { console.log("FALHA " + nome + "\n      " + e.message); process.exitCode = 1; }
}
console.log(ok + "/" + casos.length + " cenários passaram");

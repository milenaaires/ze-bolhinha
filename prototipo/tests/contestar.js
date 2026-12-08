/* Contestação na checagem (issue #49). Uso: node tests/contestar.js */
const path = require("path"), fs = require("fs"), assert = require("node:assert");
const base = path.join(__dirname, "..", "js");
for (const f of ["data.js", "noticias.js", "engine.js"]) {
  const p = path.join(base, f);
  if (fs.existsSync(p)) (0, eval)(fs.readFileSync(p, "utf8"));
}
const E = globalThis.ZB_ENGINE, D = globalThis.ZB_DATA, R = D.REGRAS;
const noticias = Array.from({ length: 24 }, (_, i) => ({ id: "n" + i, tipo: i % 2 ? "FAKE" : "FATO", manchete: "x", plausibilidade: 0.5 }));
const impactos = [{ id: "i1", titulo: "t", efeito: { tipo: "termometro", delta: 1 } }];
const FAKE = { id: "f", tipo: "FAKE", manchete: "x" }, FATO = { id: "t", tipo: "FATO", manchete: "x" };

/* Mesa de n jogadores, todos Político (sem bônus). O apresentador é o jogador 0.
   donoAlvo: null (neutro) ou índice do dono. vizinhoNeutro: garante um vizinho neutro para a viralização. */
function mesa(n, donoAlvo, vizinhoNeutro) {
  const g = E.novoJogo({ seed: 7, noticias, impactos, jogadores: Array.from({ length: n }, (_, i) => ({ nome: "J" + i })) });
  g.vez = 0;
  g.jogadores.forEach(j => { j.papel = "politico"; });
  const alvo = Object.keys(g.dono).find(uf => g.dono[uf] === null && !g.obras[uf] &&
    (!vizinhoNeutro || D.VIZINHOS[uf].some(v => g.dono[v] === null)));
  g.dono[alvo] = donoAlvo;
  return { g, alvo };
}
function jogar(m, carta, lista) {
  const votos = {};
  E.quemVota(m.g, m.g.vez).forEach((k, i) => { votos[k] = lista[i]; });
  return E.resolverNoticia(m.g, carta, m.alvo, votos);
}

const casos = [];
const caso = (nome, fn) => casos.push([nome, fn]);

caso("maioria contesta: o estado tomado volta para o dono anterior", () => {
  const m = mesa(4, 2), res = jogar(m, FAKE, [true, true, false]);
  assert.strictEqual(m.g.dono[m.alvo], 0);
  const out = E.contestar(m.g, res, 2);
  assert.strictEqual(out.valida, true);
  assert.strictEqual(m.g.dono[m.alvo], 2);
});

caso("unanimidade: perde o alvo e o extra, que volta a ser neutro; conquistas FATO são descontadas", () => {
  const m = mesa(3, null, true), res = jogar(m, FATO, [true, true]);
  assert.strictEqual(res.conquistas.length, 2);
  assert.strictEqual(m.g.jogadores[0].conquistasFato, 2);
  E.contestar(m.g, res, 2);
  res.conquistas.forEach(uf => assert.strictEqual(m.g.dono[uf], null));
  assert.strictEqual(m.g.jogadores[0].conquistasFato, 0);
});

caso("sem maioria (metade não basta): nada muda", () => {
  const m = mesa(3, 2), res = jogar(m, FAKE, [true, true]);
  const antes = m.g.jogadores[0].dinheiro;
  const out = E.contestar(m.g, res, 1);
  assert.strictEqual(out.valida, false);
  assert.strictEqual(m.g.dono[m.alvo], 0);
  assert.strictEqual(m.g.jogadores[0].dinheiro, antes);
});

caso("não conquistou: paga a multa de contestação", () => {
  const m = mesa(3, null), res = jogar(m, FATO, [false, false]);
  const antes = m.g.jogadores[0].dinheiro;
  const out = E.contestar(m.g, res, 2);
  assert.strictEqual(out.valida, true);
  assert.strictEqual(out.multa, R.multaContestacao);
  assert.strictEqual(m.g.jogadores[0].dinheiro, antes - R.multaContestacao);
});

caso("contestar não mexe no termômetro", () => {
  const m = mesa(3, null), res = jogar(m, FAKE, [true, true]);
  const t = m.g.termometro;
  E.contestar(m.g, res, 2);
  assert.strictEqual(m.g.termometro, t);
});

caso("a mesma notícia não pode ser punida duas vezes", () => {
  const m = mesa(3, null), res = jogar(m, FATO, [false, false]);
  const antes = m.g.jogadores[0].dinheiro;
  E.contestar(m.g, res, 2);
  E.contestar(m.g, res, 2);
  assert.strictEqual(m.g.jogadores[0].dinheiro, antes - R.multaContestacao);
});

let ok = 0;
for (const [nome, fn] of casos) {
  try { fn(); ok++; console.log("ok   ", nome); } catch (e) { console.log("FALHOU", nome, "\n      ", e.message); }
}
console.log(ok + "/" + casos.length + " cenários passaram");
if (ok !== casos.length) process.exit(1);

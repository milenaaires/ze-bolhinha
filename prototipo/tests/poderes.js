/* Poderes dos personagens (issue #47). Uso: node tests/poderes.js */
const path = require("path"), fs = require("fs"), assert = require("node:assert");
const base = path.join(__dirname, "..", "js");
for (const f of ["data.js", "noticias.js", "engine.js"]) {
  const p = path.join(base, f);
  if (fs.existsSync(p)) (0, eval)(fs.readFileSync(p, "utf8"));
}
const E = globalThis.ZB_ENGINE, R = globalThis.ZB_DATA.REGRAS;
const noticias = Array.from({ length: 24 }, (_, i) => ({ id: "n" + i, tipo: i % 2 ? "FAKE" : "FATO", manchete: "x", plausibilidade: 0.5 }));
const impactos = [{ id: "i1", titulo: "t", efeito: { tipo: "termometro", delta: 1 } }];
const FAKE = { id: "f", tipo: "FAKE", manchete: "x" }, FATO = { id: "t", tipo: "FATO", manchete: "x" };

/* Mesa de 3 jogadores. O apresentador (vez 0) tem o papel dado; o alvo é neutro ou do jogador 2. */
function mesa(papelApresentador, alvoDeOutro, papelVotante1) {
  const g = E.novoJogo({ seed: 7, noticias, impactos, jogadores: Array.from({ length: 3 }, (_, i) => ({ nome: "J" + i })) });
  g.vez = 0;
  g.jogadores.forEach(j => { j.papel = "politico"; });
  g.jogadores[0].papel = papelApresentador || "politico";
  if (papelVotante1) g.jogadores[1].papel = papelVotante1;
  const alvo = Object.keys(g.dono).find(uf => g.dono[uf] === null && !g.obras[uf]);
  if (alvoDeOutro) g.dono[alvo] = 2;
  return { g, alvo };
}
/* votos de J1 e J2: true = acredito */
const jogar = (m, carta, v1, v2) => E.resolverNoticia(m.g, carta, m.alvo, { 1: v1, 2: v2 });

const casos = [];
const caso = (nome, fn) => casos.push([nome, fn]);

caso("Influencer contra estado de outro jogador: +1 e conquista no empate", () => {
  const res = jogar(mesa("influencer", true), FATO, true, false);
  assert.strictEqual(res.acredito, 2);
  assert.strictEqual(res.impulsionou, true);
});
caso("Influencer contra estado neutro: sem +1", () => {
  const res = jogar(mesa("influencer", false), FATO, true, false);
  assert.strictEqual(res.acredito, 1);
  assert.strictEqual(res.impulsionou, false);
});
caso("Tio do Zap com FAKE contra estado de outro jogador: +1", () => {
  const res = jogar(mesa("tiodozap", true), FAKE, true, false);
  assert.strictEqual(res.acredito, 2);
  assert.strictEqual(res.impulsionou, true);
});
caso("Tio do Zap com FATO, ou contra neutro: sem +1", () => {
  assert.strictEqual(jogar(mesa("tiodozap", true), FATO, true, false).acredito, 1);
  assert.strictEqual(jogar(mesa("tiodozap", false), FAKE, true, false).acredito, 1);
});
caso("Jornalista com FATO contra estado de outro jogador: +1", () => {
  const res = jogar(mesa("jornalista", true), FATO, true, false);
  assert.strictEqual(res.acredito, 2);
  assert.strictEqual(res.impulsionou, true);
});
caso("Jornalista com FAKE, ou contra neutro: sem +1", () => {
  assert.strictEqual(jogar(mesa("jornalista", true), FAKE, true, false).acredito, 1);
  assert.strictEqual(jogar(mesa("jornalista", false), FATO, true, false).acredito, 1);
});
caso("Checadora duvida de FAKE que a mesa também derrubou: sem bônus", () => {
  const m = mesa(null, false, "checadora"), antes = m.g.jogadores[1].dinheiro;
  const res = jogar(m, FAKE, false, false);
  assert.strictEqual(res.bonus.length, 0);
  assert.strictEqual(m.g.jogadores[1].dinheiro, antes);
});
caso("Checadora duvida de FAKE em que a maioria acreditou: ganha o bônus", () => {
  const m = mesa("influencer", true, "checadora"), antes = m.g.jogadores[1].dinheiro;
  const res = jogar(m, FAKE, false, true); // 1 acredito + 1 do Influencer contra 1 duvido
  assert.strictEqual(res.impulsionou, true);
  assert.strictEqual(m.g.jogadores[1].dinheiro, antes + R.bonusChecadora);
});
caso("Checadora: no máximo 1 bônus por rodada", () => {
  const m = mesa("influencer", true, "checadora"), antes = m.g.jogadores[1].dinheiro;
  jogar(m, FAKE, false, true);
  m.g.dono[m.alvo] = 2;
  const res2 = jogar(m, FAKE, false, true);
  assert.strictEqual(res2.bonus.length, 0);
  assert.strictEqual(m.g.jogadores[1].dinheiro, antes + R.bonusChecadora);
  m.g.rodada++;
  m.g.dono[m.alvo] = 2;
  assert.strictEqual(jogar(m, FAKE, false, true).bonus.length, 1);
});

let ok = 0;
for (const [nome, fn] of casos) {
  try { fn(); ok++; console.log("ok   ", nome); } catch (e) { console.log("FALHOU", nome, "\n      ", e.message); }
}
console.log(ok + "/" + casos.length + " cenários passaram");
if (ok !== casos.length) process.exit(1);

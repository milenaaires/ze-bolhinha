/* Pontuação do termômetro de Polarização. Uso: node tests/termometro.js */
const path = require("path"), fs = require("fs"), assert = require("node:assert");
const base = path.join(__dirname, "..", "js");
for (const f of ["data.js", "noticias.js", "engine.js"]) {
  const p = path.join(base, f);
  if (fs.existsSync(p)) (0, eval)(fs.readFileSync(p, "utf8"));
}
const E = globalThis.ZB_ENGINE;
const noticias = Array.from({ length: 24 }, (_, i) => ({ id: "n" + i, tipo: i % 2 ? "FAKE" : "FATO", manchete: "x", plausibilidade: 0.5 }));
const impactos = [{ id: "i1", titulo: "t", efeito: { tipo: "termometro", delta: 1 } }];
const FAKE = { id: "f", tipo: "FAKE", manchete: "x" }, FATO = { id: "t", tipo: "FATO", manchete: "x" };

/* Mesa de n jogadores; o apresentador (vez 0) tem o papel dado, os demais são neutros e o alvo é um estado neutro sem obra. */
function mesa(n, papelApresentador, termometro) {
  const g = E.novoJogo({ seed: 7, noticias, impactos, jogadores: Array.from({ length: n }, (_, i) => ({ nome: "J" + i })) });
  g.vez = 0;
  g.jogadores.forEach(j => { j.papel = "politico"; });
  g.jogadores[0].papel = papelApresentador || "politico";
  g.termometro = termometro || 0;
  const alvo = Object.keys(g.dono).find(uf => g.dono[uf] === null && !g.obras[uf]);
  assert.ok(alvo, "sem estado neutro para o alvo");
  return { g, alvo };
}
/* votos dos votantes na ordem de quemVota: true = acredito */
function jogar(m, carta, lista) {
  const votos = {};
  E.quemVota(m.g, m.g.vez).forEach((k, i) => { votos[k] = lista[i]; });
  return E.resolverNoticia(m.g, carta, m.alvo, votos);
}

const casos = [];
const caso = (nome, fn) => casos.push([nome, fn]);

caso("3 jogadores, 2 votantes acreditam: +2", () => {
  const m = mesa(3), res = jogar(m, FAKE, [true, true]);
  assert.strictEqual(m.g.termometro, 2);
  assert.strictEqual(res.termometro, 2);
});

caso("4 jogadores, 2 acreditam e 1 duvida: +1", () => {
  const m = mesa(4), res = jogar(m, FAKE, [true, true, false]);
  assert.strictEqual(res.impulsionou, true);
  assert.strictEqual(res.unanime, false);
  assert.strictEqual(m.g.termometro, 1);
  assert.strictEqual(res.termometro, 1);
});

caso("Influencer contra estado de outro jogador, com 1 acredito e 1 duvido: impulsiona, mas só +1", () => {
  const m = mesa(3, "influencer"), res = (m.g.dono[m.alvo] = 2, jogar)(m, FAKE, [true, false]);
  assert.strictEqual(res.impulsionou, true);
  assert.strictEqual(res.unanime, false);
  assert.strictEqual(m.g.termometro, 1);
  assert.strictEqual(res.termometro, 1);
});

caso("termômetro em 9 e todos acreditam: fica em 10 e a partida termina por Polarização", () => {
  const m = mesa(3, null, 9), res = jogar(m, FAKE, [true, true]);
  assert.strictEqual(m.g.termometro, 10);
  assert.strictEqual(res.termometro, 1);
  E.encerrarTurno(m.g);
  assert.strictEqual(m.g.fim && m.g.fim.tipo, "termometro");
});

caso("empate numa FAKE: não impulsiona, termômetro +1 e o apresentador paga a multa", () => {
  const m = mesa(3, null, 4), res = jogar(m, FAKE, [true, false]);
  assert.strictEqual(res.impulsionou, false);
  assert.strictEqual(res.empate, true);
  assert.strictEqual(m.g.termometro, 5);
  assert.strictEqual(res.termometro, 1);
  assert.ok(res.multas.some(x => x.idx === 0 && x.motivo === "fake desmentida"));
});

caso("empate num FATO: não impulsiona, termômetro +1 e quem duvidou paga negacionismo", () => {
  const m = mesa(3, null, 4), res = jogar(m, FATO, [true, false]);
  assert.strictEqual(res.impulsionou, false);
  assert.strictEqual(m.g.termometro, 5);
  assert.strictEqual(res.termometro, 1);
  assert.ok(res.multas.some(x => x.motivo === "negacionismo"));
});

caso("termômetro em 9 e empate: fica em 10 e a partida termina por Polarização", () => {
  const m = mesa(3, null, 9), res = jogar(m, FATO, [true, false]);
  assert.strictEqual(m.g.termometro, 10);
  assert.strictEqual(res.termometro, 1);
  E.encerrarTurno(m.g);
  assert.strictEqual(m.g.fim && m.g.fim.tipo, "termometro");
});

caso("empate criado pela defesa de obra (Influencer 1×1 + obra): +1", () => {
  const m = mesa(3, "influencer", 4);
  m.g.dono[m.alvo] = 1; m.g.obras[m.alvo] = { id: "ponte", contratado: null }; // obra pública: só ela defende
  const res = jogar(m, FATO, [true, false]);
  assert.strictEqual(res.acredito, 2);
  assert.strictEqual(res.duvido, 2);
  assert.strictEqual(res.empate, true);
  assert.strictEqual(m.g.termometro, 5);
});

caso("maioria sem empate (2×1) não ganha o +1 do empate", () => {
  const m = mesa(4, null, 4), res = jogar(m, FATO, [true, true, false]);
  assert.strictEqual(res.empate, false);
  assert.strictEqual(m.g.termometro, 4);
});

caso("fake derrotada não mexe no termômetro", () => {
  const m = mesa(3, null, 4), res = jogar(m, FAKE, [false, false]);
  assert.strictEqual(res.impulsionou, false);
  assert.strictEqual(m.g.termometro, 4);
  assert.strictEqual(res.termometro, 0);
});

caso("notícia FATO com todos acreditando não mexe no termômetro nem em fakesAcreditadas", () => {
  const m = mesa(3, null, 4), res = jogar(m, FATO, [true, true]);
  assert.strictEqual(m.g.termometro, 4);
  assert.strictEqual(res.termometro, 0);
  assert.strictEqual(m.g.stats.fakesAcreditadas, 0);
});

caso("fakesAcreditadas sobe 1 por fake, também quando o termômetro sobe 2", () => {
  const m = mesa(3), res = jogar(m, FAKE, [true, true]);
  assert.strictEqual(res.termometro, 2);
  assert.strictEqual(m.g.stats.fakesAcreditadas, 1);
});

let falhas = 0;
for (const [nome, fn] of casos) {
  try { fn(); console.log("ok   ", nome); }
  catch (e) { falhas++; console.error("FALHA", nome, "\n      ", e.message.split("\n")[0]); }
}
console.log(casos.length - falhas + "/" + casos.length + " cenários passaram");
if (falhas) process.exitCode = 1;

/* Histórico dos estados (issue #69): linha do tempo de posse de cada UF. Uso: node tests/historico.js */
const path = require("path"), fs = require("fs"), assert = require("node:assert");
const base = path.join(__dirname, "..", "js");
for (const f of ["data.js", "noticias.js", "engine.js"]) {
  const p = path.join(base, f);
  if (fs.existsSync(p)) (0, eval)(fs.readFileSync(p, "utf8"));
}
const D = globalThis.ZB_DATA, E = globalThis.ZB_ENGINE;
const noticias = Array.from({ length: 24 }, (_, i) => ({ id: "n" + i, tipo: i % 2 ? "FAKE" : "FATO", manchete: "x", plausibilidade: 0.5 }));
const impactos = [{ id: "i1", titulo: "t", efeito: { tipo: "termometro", delta: 1 } }];
const FATO = { id: "t", tipo: "FATO", manchete: "Manchete original do fato" };
const FAKE = { id: "f", tipo: "FAKE", manchete: "Manchete original da fake" };

/* Mesa de n jogadores, todos jornalistas, sem estados: cada cenário dá posse pela própria função do motor. */
function mesa(n) {
  const g = E.novoJogo({ seed: 7, noticias, impactos, jogadores: Array.from({ length: n }, (_, i) => ({ nome: "J" + i })) });
  g.vez = 0;
  g.jogadores.forEach(j => { j.papel = "jornalista"; j.objetivo = "dinheiro"; j.dinheiro = 1000; });
  g.obras = {};
  Object.keys(g.dono).forEach(uf => { g.dono[uf] = null; g.posse[uf] = []; }); // cenário limpo: nada de posse da distribuição
  return g;
}
const dar = (g, uf, dono) => E.mudarDono(g, uf, dono, "inicial");
const blindar = (g, uf) => { g.blindados[uf] = { id: "b", titulo: "b" }; };
function jogar(g, carta, alvo, lista) {
  const votos = {};
  E.quemVota(g, g.vez).forEach((k, i) => { votos[k] = lista[i]; });
  return E.resolverNoticia(g, carta, alvo, votos);
}
const ultima = (g, uf) => { const l = E.linhaDoTempo(g, uf); return l[l.length - 1]; };
/* R10: a última entrada de cada estado leva ao dono atual; sem entradas, o estado é neutro */
function coerente(g) {
  Object.keys(g.dono).forEach(uf => {
    const l = E.linhaDoTempo(g, uf);
    if (!l.length) assert.strictEqual(g.dono[uf], null, uf + " sem entradas, mas com dono");
    else assert.strictEqual(l[l.length - 1].para, g.dono[uf], uf + " termina fora do dono atual");
  });
}
function quebrar(g, i, ap) {
  g.jogadores[i].dinheiro = 0;
  g.vez = ap;
  const votos = {};
  E.quemVota(g, ap).forEach(k => { votos[k] = k !== i; });
  E.resolverNoticia(g, FATO, "PE", votos);
  assert.strictEqual(E.proximaDivida(g).etapa, "eliminacao");
  E.eliminarDevedor(g);
}

const casos = [];
const caso = (nome, fn) => casos.push([nome, fn]);

caso("distribuição inicial: Neutro → dono na rodada 1; quem começou neutro tem a linha vazia", () => {
  const g = E.novoJogo({ seed: 3, noticias, impactos, jogadores: [{ nome: "A" }, { nome: "B" }, { nome: "C" }] });
  let comDono = 0;
  Object.keys(g.dono).forEach(uf => {
    const l = E.linhaDoTempo(g, uf);
    if (g.dono[uf] === null) return assert.deepStrictEqual(l, []);
    comDono++;
    assert.strictEqual(l.length, 1);
    assert.deepStrictEqual(l[0], { rodada: 1, de: null, para: g.dono[uf], motivo: "inicial" });
  });
  assert.ok(comDono > 0 && comDono < 27);
  coerente(g);
});

caso("AE1: notícia que toma estado de outro jogador registra dono anterior → apresentador com a manchete", () => {
  const g = mesa(4);
  dar(g, "SP", 1);
  g.rodada = 3;
  jogar(g, FAKE, "SP", [true, true, false]);
  assert.strictEqual(g.dono.SP, 0);
  assert.deepStrictEqual(ultima(g, "SP"), { rodada: 3, de: 1, para: 0, motivo: "noticia", manchete: FAKE.manchete });
  assert.ok(!("tipo" in ultima(g, "SP")), "a entrada não guarda FATO/FAKE");
  coerente(g);
});

caso("AE2: unanimidade com vizinho neutro registra Neutro → apresentador com a mesma manchete", () => {
  const g = mesa(3);
  dar(g, "SP", 1);
  const res = jogar(g, FATO, "SP", [true, true]);
  assert.strictEqual(res.conquistas.length, 2);
  const extra = res.conquistas[1];
  assert.deepStrictEqual(ultima(g, extra), { rodada: g.rodada, de: null, para: 0, motivo: "unanimidade", manchete: FATO.manchete });
  assert.strictEqual(ultima(g, "SP").motivo, "noticia");
  coerente(g);
});

caso("AE3: contestação válida devolve o alvo e neutraliza o vizinho, sem apagar as conquistas", () => {
  const g = mesa(3);
  dar(g, "SP", 1);
  const res = jogar(g, FATO, "SP", [true, true]);
  const extra = res.conquistas[1];
  assert.strictEqual(E.contestar(g, res, 2).valida, true);
  const sp = E.linhaDoTempo(g, "SP"), ex = E.linhaDoTempo(g, extra);
  assert.deepStrictEqual(sp.map(e => e.motivo), ["inicial", "noticia", "devolucao"]);
  assert.deepStrictEqual([sp[2].de, sp[2].para], [0, 1]);
  assert.strictEqual(sp[2].manchete, undefined);
  assert.deepStrictEqual(ex.map(e => e.motivo), ["unanimidade", "devolucao"]);
  assert.deepStrictEqual([ex[1].de, ex[1].para], [0, null]);
  coerente(g);
});

caso("contestação que não vale e notícia que não engaja não criam entrada", () => {
  const g = mesa(3);
  dar(g, "SP", 1);
  const res = jogar(g, FAKE, "SP", [true, false]); // empate: não engaja
  assert.strictEqual(res.impulsionou, false);
  assert.strictEqual(E.linhaDoTempo(g, "SP").length, 1);
  const g2 = mesa(3);
  dar(g2, "SP", 1);
  const res2 = jogar(g2, FAKE, "SP", [true, true]);
  assert.strictEqual(E.contestar(g2, res2, 1).valida, false);
  assert.strictEqual(E.linhaDoTempo(g2, "SP").length, 2);
  coerente(g); coerente(g2);
});

caso("AE4: impacto neutraliza_uf cria dono → Neutro; blindado ou já neutro não cria nada", () => {
  const g = mesa(3);
  dar(g, "RJ", 2); dar(g, "MG", 1); blindar(g, "MG");
  E.aplicarImpacto(g, { id: "x", titulo: "x", efeito: { tipo: "neutraliza_uf", uf: "RJ" } });
  assert.deepStrictEqual(ultima(g, "RJ"), { rodada: g.rodada, de: 2, para: null, motivo: "impacto" });
  E.aplicarImpacto(g, { id: "x", titulo: "x", efeito: { tipo: "neutraliza_uf", uf: "MG" } });
  E.aplicarImpacto(g, { id: "x", titulo: "x", efeito: { tipo: "neutraliza_uf", uf: "AC" } });
  assert.strictEqual(E.linhaDoTempo(g, "MG").length, 1);
  assert.strictEqual(E.linhaDoTempo(g, "AC").length, 0);
  coerente(g);
});

caso("Recuperação Judicial: cada estado entregue vira dono → Neutro", () => {
  const g = mesa(3);
  dar(g, "BA", 1); dar(g, "CE", 1); dar(g, "PE", 1);
  g.jogadores[1].dinheiro = 0;
  g.vez = 0;
  const votos = {};
  E.quemVota(g, 0).forEach(k => { votos[k] = k !== 1; });
  E.resolverNoticia(g, FATO, "SP", votos); // negacionismo: J1 leva multa sem dinheiro
  const d = E.proximaDivida(g);
  assert.strictEqual(d.etapa, "estado");
  const ufs = d.estados.slice(0, d.aEntregar);
  E.entregarEstados(g, ufs);
  ufs.forEach(uf => assert.deepStrictEqual(ultima(g, uf), { rodada: g.rodada, de: 1, para: null, motivo: "recuperacao" }));
  coerente(g);
});

caso("AE5: eliminação neutraliza os blindados e as entradas antigas continuam apontando para o eliminado", () => {
  const g = mesa(3);
  dar(g, "BA", 2); dar(g, "CE", 2); blindar(g, "BA"); blindar(g, "CE");
  quebrar(g, 2, 0);
  ["BA", "CE"].forEach(uf => {
    const l = E.linhaDoTempo(g, uf);
    assert.deepStrictEqual(l[l.length - 1], { rodada: g.rodada, de: 2, para: null, motivo: "eliminacao" });
    assert.strictEqual(l[0].para, 2);
    assert.strictEqual(g.jogadores[l[0].para].eliminado, true);
    assert.ok(g.jogadores[l[0].para].nome);
  });
  coerente(g);
});

caso("AE7: estado que nunca teve dono tem linha vazia e a leitura não falha", () => {
  const g = mesa(3);
  assert.deepStrictEqual(E.linhaDoTempo(g, "AC"), []);
  assert.deepStrictEqual(E.linhaDoTempo(g, "ZZ"), []);
});

caso("trocar para o mesmo dono não registra nada", () => {
  const g = mesa(3);
  dar(g, "SP", 1);
  E.mudarDono(g, "SP", 1, "noticia");
  assert.strictEqual(E.linhaDoTempo(g, "SP").length, 1);
});

let falhas = 0;
for (const [nome, fn] of casos) {
  try { fn(); } catch (e) { falhas++; console.log("FALHOU: " + nome + "\n  " + (e && e.message)); }
}
if (falhas) { console.log(falhas + " de " + casos.length + " casos falharam"); process.exit(1); }
console.log("todos os " + casos.length + " casos passaram");

/* Obras: dado (27 estados, 2 tipos) e regras de renda, objetivo e defesa. Uso: node tests/obras.js */
const path = require("path"), fs = require("fs"), assert = require("node:assert");
const base = path.join(__dirname, "..", "js");
for (const f of ["data.js", "noticias.js", "engine.js", "bots.js"]) {
  const p = path.join(base, f);
  if (fs.existsSync(p)) (0, eval)(fs.readFileSync(p, "utf8"));
}
const D = globalThis.ZB_DATA, E = globalThis.ZB_ENGINE;
const noticias = Array.from({ length: 24 }, (_, i) => ({ id: "n" + i, tipo: i % 2 ? "FAKE" : "FATO", manchete: "x", plausibilidade: 0.5 }));
const impactos = [{ id: "i1", titulo: "t", efeito: { tipo: "termometro", delta: 1 } }];
const FAKE = { id: "f", tipo: "FAKE", manchete: "x" };

/* Mesa de n jogadores, todos jornalistas (sem desconto nem renda extra) e com objetivo de dinheiro (nunca cumprido). */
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
/* a notícia FAKE de g.vez contra o alvo; votos na ordem de quemVota */
function jogar(g, alvo, lista) {
  const votos = {};
  E.quemVota(g, g.vez).forEach((k, i) => { votos[k] = lista[i]; });
  return E.resolverNoticia(g, FAKE, alvo, votos);
}

const casos = [];
const caso = (nome, fn) => casos.push([nome, fn]);

caso("OBRAS tem 27 itens, um por estado, sem repetir, com tipo válido", () => {
  assert.strictEqual(D.OBRAS.length, 27);
  assert.deepStrictEqual(D.OBRAS.map(o => o.uf).sort(), Object.keys(D.ESTADOS).sort());
  assert.strictEqual(new Set(D.OBRAS.map(o => o.id)).size, 27);
  D.OBRAS.forEach(o => assert.ok(["publica", "privada"].includes(o.tipo), o.id + " sem tipo válido"));
});

caso("obras públicas por região: Norte 4, Nordeste 5, Centro-Oeste 2, Sudeste 2, Sul 1 (14 no total)", () => {
  const por = {};
  D.OBRAS.filter(o => o.tipo === "publica").forEach(o => { const r = D.ESTADOS[o.uf].regiao; por[r] = (por[r] || 0) + 1; });
  assert.deepStrictEqual(por, { Norte: 4, Nordeste: 5, "Centro-Oeste": 2, Sudeste: 2, Sul: 1 });
  assert.strictEqual(D.OBRAS.filter(o => o.tipo === "publica").length, 14);
});

caso("todo preço fica entre R$ 600 e R$ 1.000, em múltiplos de 100", () => {
  D.OBRAS.forEach(o => assert.ok(o.preco >= 600 && o.preco <= 1000 && o.preco % 100 === 0, o.id + " preço " + o.preco));
});

caso("AE4: em qualquer sorteio, todo jogador começa com obra disponível (500 seeds, 3 a 6 jogadores)", () => {
  for (let n = 3; n <= 6; n++) {
    for (let seed = 1; seed <= 500; seed++) {
      const g = E.novoJogo({ seed, noticias, impactos, jogadores: Array.from({ length: n }, (_, i) => ({ nome: "J" + i })) });
      for (let i = 0; i < n; i++) assert.ok(E.obrasDisponiveis(g, i).length > 0, "seed " + seed + ", " + n + " jogadores, jogador " + i + " sem obra");
    }
  }
});

caso("AE1: 3 contratos públicos e 2 privados não cumprem o objetivo de obras; mostra 3/4", () => {
  const g = mesa(3);
  g.jogadores[0].objetivo = "obras";
  dar(g, "RJ", 0, "ponte"); dar(g, "PE", 0, "transposicao"); dar(g, "AM", 0, "estadio");
  dar(g, "MT", 0, "ferrovia"); dar(g, "MG", 0, "metro");
  assert.strictEqual(E.cumpriuObjetivo(g, 0), false);
  assert.strictEqual(E.progressoObjetivo(g, 0), "3/4");
});

caso("4 contratos públicos cumprem o objetivo de obras", () => {
  const g = mesa(3);
  g.jogadores[0].objetivo = "obras";
  dar(g, "RJ", 0, "ponte"); dar(g, "PE", 0, "transposicao"); dar(g, "AM", 0, "estadio"); dar(g, "SP", 0, "rodoanel");
  dar(g, "MT", 0, "ferrovia");
  assert.strictEqual(E.cumpriuObjetivo(g, 0), true);
  assert.strictEqual(E.progressoObjetivo(g, 0), "4/4");
});

caso("AE2: obra privada do dono não dá o +1 DUVIDO de defesa", () => {
  const g = mesa(3);
  dar(g, "MT", 1, "ferrovia");
  const res = jogar(g, "MT", [true, true]);
  assert.deepStrictEqual(res.extras, []);
  assert.strictEqual(res.duvido, 0);
  assert.strictEqual(res.acredito, 2);
});

caso("obra pública do dono dá +1 DUVIDO e o extra de defesa, como hoje", () => {
  const g = mesa(3);
  dar(g, "RJ", 1, "ponte");
  const res = jogar(g, "RJ", [true, true]);
  assert.strictEqual(res.extras.length, 1);
  assert.strictEqual(res.duvido, 1);
});

caso("AE3: 1 contrato público e 1 privado rendem R$ 200 + 2 × R$ 100 no início do turno", () => {
  const g = mesa(3);
  dar(g, "RJ", 1, "ponte"); dar(g, "MT", 1, "ferrovia");
  E.encerrarTurno(g); // passa a vez ao jogador 1
  assert.strictEqual(g.vez, 1);
  assert.strictEqual(g.rendaDoTurno, 400);
});

caso("AE3: licitação de obra privada vencida por outro jogador dá o contrato a ele, mas não conta para o objetivo", () => {
  const g = mesa(3);
  g.jogadores[1].objetivo = "obras";
  g.jogadores[1].dinheiro = 5000;
  dar(g, "RJ", 1, "ponte"); dar(g, "PE", 1, "transposicao"); dar(g, "AM", 1, "estadio");
  dar(g, "MT", 0); // o jogador 0 domina MT, sem obra ainda
  const venc = E.licitar(g, "ferrovia", { 1: 600 });
  assert.strictEqual(venc.idx, 1);
  assert.strictEqual(g.obras.MT.contratado, 1);
  assert.strictEqual(E.cumpriuObjetivo(g, 1), false);
  assert.strictEqual(E.progressoObjetivo(g, 1), "3/4");
});

caso("Político paga 30% a menos ao construir obra privada", () => {
  const g = mesa(3);
  g.jogadores[0].papel = "politico";
  g.jogadores[0].dinheiro = 5000;
  dar(g, "MT", 0);
  assert.strictEqual(E.construirObra(g, "ferrovia"), Math.round(900 * 0.7));
});

caso("bot com objetivo de obras, com uma pública e uma privada à mão, nunca gasta a ação na privada", () => {
  const B = globalThis.ZB_BOTS;
  let obrasEscolhidas = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const g = mesa(3, seed);
    g.jogadores[0].objetivo = "obras";
    g.jogadores[0].dinheiro = 5000;
    dar(g, "MT", 0); dar(g, "BA", 0); // MT: ferrovia (privada), BA: porto (pública)
    const a = B.escolherAcao(g, 0);
    if (a.acao === "obra" || a.acao === "licitacao") {
      obrasEscolhidas++;
      assert.strictEqual(a.obra, "porto", "seed " + seed + " escolheu " + a.obra);
    }
  }
  assert.ok(obrasEscolhidas > 50, "o bot quase nunca escolheu obra: " + obrasEscolhidas);
});

caso("lance de bot com objetivo de obras: obra privada nunca passa de 90% do preço; pública pode passar", () => {
  const B = globalThis.ZB_BOTS;
  let maxPrivada = 0, maxPublica = 0;
  for (let seed = 1; seed <= 500; seed++) {
    const g = mesa(3, seed);
    g.jogadores[0].objetivo = "obras";
    g.jogadores[0].dinheiro = 5000;
    maxPrivada = Math.max(maxPrivada, B.lance(g, 0, E.obra("ferrovia")));
    maxPublica = Math.max(maxPublica, B.lance(g, 0, E.obra("ponte")));
  }
  assert.ok(maxPrivada > 0 && maxPrivada <= 900 * 0.9, "privada: " + maxPrivada);
  assert.ok(maxPublica > 800 * 0.9, "pública: " + maxPublica);
});

let falhas = 0;
for (const [nome, fn] of casos) {
  try { fn(); console.log("ok   ", nome); }
  catch (e) { falhas++; console.error("FALHA", nome, "\n      ", e.message.split("\n")[0]); }
}
console.log(casos.length - falhas + "/" + casos.length + " cenários passaram");
if (falhas) process.exitCode = 1;

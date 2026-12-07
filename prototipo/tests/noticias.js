/* Integridade do baralho de notícias e escândalos. Uso: node tests/noticias.js */
const path = require("path"), fs = require("fs"), assert = require("node:assert");
const base = path.join(__dirname, "..", "js");
for (const f of ["data.js", "noticias.js", "engine.js"]) (0, eval)(fs.readFileSync(path.join(base, f), "utf8"));
const D = globalThis.ZB_DATA, E = globalThis.ZB_ENGINE;
const N = globalThis.ZB_NOTICIAS, B = globalThis.ZB_BLINDAGENS, I = globalThis.ZB_IMPACTOS;

const casos = [];
const caso = (nome, fn) => casos.push([nome, fn]);

caso("ids únicos entre notícias, escândalos e impactos", () => {
  const ids = N.concat(B, I).map(c => c.id);
  const rep = ids.filter((id, i) => ids.indexOf(id) !== i);
  assert.deepStrictEqual(rep, []);
});

caso("manchetes não se repetem", () => {
  const m = N.map(c => c.manchete.trim().toLowerCase());
  const rep = m.filter((x, i) => m.indexOf(x) !== i);
  assert.deepStrictEqual(rep, []);
});

caso("toda notícia tem os campos obrigatórios", () => {
  for (const c of N) {
    assert.ok(c.tipo === "FATO" || c.tipo === "FAKE", c.id + ": tipo");
    assert.ok(c.manchete && c.explicacao && c.fonte_nome, c.id + ": manchete/explicação/fonte");
    assert.ok(/^https:\/\//.test(c.fonte_url), c.id + ": fonte_url precisa ser https");
    assert.ok(c.plausibilidade > 0 && c.plausibilidade < 1, c.id + ": plausibilidade entre 0 e 1");
    assert.ok(c.uf === null || c.uf in D.ESTADOS, c.id + ": uf inválida " + c.uf);
    assert.ok(c.ano === null || Number.isInteger(c.ano), c.id + ": ano");
    if (c.inventada) assert.strictEqual(c.tipo, "FAKE", c.id + ": só FAKE pode ser inventada");
  }
});

caso("FATO e FAKE equilibrados (45 × 45)", () => {
  const fatos = N.filter(c => c.tipo === "FATO").length, fakes = N.filter(c => c.tipo === "FAKE").length;
  assert.strictEqual(fatos, 45);
  assert.strictEqual(fakes, 45);
});

caso("1 escândalo para cada 9 notícias", () => {
  assert.strictEqual(B.length, N.length / 9);
  const ideologias = B.map(b => b.ideologia);
  assert.strictEqual(new Set(ideologias).size, B.length);
});

caso("comprar o feed inteiro não repete nenhuma notícia antes de reembaralhar", () => {
  const g = E.novoJogo({ seed: 3, noticias: N, impactos: I, blindagens: B,
    jogadores: [{ nome: "A" }, { nome: "B" }, { nome: "C" }] });
  const vistas = new Set();
  for (let k = 0; k < N.length; k++) {
    const c = E.comprarNoticia(g);
    assert.ok(!vistas.has(c.id), "repetiu " + c.id + " na compra " + (k + 1));
    vistas.add(c.id);
    g.descarteNoticias.push(c);
  }
  assert.strictEqual(vistas.size, N.length);
});

let falhas = 0;
for (const [nome, fn] of casos) {
  try { fn(); console.log("ok   ", nome); }
  catch (e) { falhas++; console.error("FALHA", nome, "\n      ", e.message.split("\n")[0]); }
}
console.log(casos.length - falhas + "/" + casos.length + " cenários passaram");
if (falhas) process.exitCode = 1;

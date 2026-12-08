/* Painel do jogador (#54): progresso do objetivo e o HTML da mesa e da bolha. Uso: node tests/painel.js */
const path = require("path"), fs = require("fs"), assert = require("node:assert");
const base = path.join(__dirname, "..", "js");
for (const f of ["data.js", "noticias.js", "art.js", "render.js", "engine.js", "bots.js", "painel.js"]) {
  const p = path.join(base, f);
  if (fs.existsSync(p)) (0, eval)(fs.readFileSync(p, "utf8"));
}
const E = globalThis.ZB_ENGINE, P = globalThis.ZB_PAINEL;
const noticias = Array.from({ length: 24 }, (_, i) => ({ id: "n" + i, tipo: i % 2 ? "FAKE" : "FATO", manchete: "x", plausibilidade: 0.5 }));
const impactos = [{ id: "i1", titulo: "t", efeito: { tipo: "termometro", delta: 1 } }];

/* Mesa de 3 sem estados nem obras; o jogador 0 recebe o objetivo pedido. */
function mesa(objetivo) {
  const g = E.novoJogo({ seed: 7, noticias, impactos, jogadores: [{ nome: "Ana" }, { nome: "Bia", bot: true }, { nome: "Caio", bot: true }] });
  g.vez = 0;
  g.jogadores.forEach(j => { j.papel = "jornalista"; j.objetivo = "dinheiro"; j.dinheiro = 1000; });
  g.jogadores[0].objetivo = objetivo;
  Object.keys(g.dono).forEach(uf => { g.dono[uf] = null; });
  g.obras = {};
  return g;
}

const casos = [];
const caso = (nome, fn) => casos.push([nome, fn]);

caso("objetivo de região: lista os estados da região com o dono de cada um", () => {
  const g = mesa("nordeste");
  g.dono.BA = 0; g.dono.PE = 0; g.dono.CE = 1;
  const pr = E.progressoDetalhado(g, 0);
  assert.strictEqual(pr.atual, 2);
  assert.strictEqual(pr.meta, 6);
  assert.strictEqual(pr.partes.length, 1);
  assert.strictEqual(pr.partes[0].ufs.length, 9);
  assert.strictEqual(pr.partes[0].ufs.find(x => x.uf === "CE").dono, 1);
  assert.strictEqual(pr.cumprido, false);
});

caso("combinação de regiões: cada parte só conta até a meta dela", () => {
  const g = mesa("sudeste_sul");
  ["SP", "RJ", "MG", "ES"].forEach(uf => { g.dono[uf] = 0; }); // 4 no Sudeste, mas a meta é 3
  const pr = E.progressoDetalhado(g, 0);
  assert.deepStrictEqual(pr.partes.map(p => [p.rotulo, p.atual, p.meta]), [["Sudeste", 4, 3], ["Sul", 0, 1]]);
  assert.strictEqual(pr.atual, 3);
  assert.strictEqual(pr.meta, 4);
  assert.strictEqual(pr.cumprido, false);
  g.dono.RS = 0;
  assert.strictEqual(E.progressoDetalhado(g, 0).cumprido, true);
});

caso("lista de estados: Centro-Oeste inteiro", () => {
  const g = mesa("centro");
  g.dono.GO = 0; g.dono.DF = 0;
  const pr = E.progressoDetalhado(g, 0);
  assert.deepStrictEqual([pr.atual, pr.meta], [2, 4]);
  assert.deepStrictEqual(pr.partes[0].ufs.map(x => x.uf), ["MT", "MS", "GO", "DF"]);
  assert.deepStrictEqual(P.estadosDoObjetivo(g, 0), ["MT", "MS", "GO", "DF"]);
});

caso("obras: só contrato de obra pública conta", () => {
  const g = mesa("obras");
  g.dono.RJ = 0; g.obras.RJ = { id: "ponte", contratado: 0 };
  g.dono.MG = 0; g.obras.MG = { id: "metro", contratado: 0 }; // privada
  const pr = E.progressoDetalhado(g, 0);
  assert.deepStrictEqual([pr.atual, pr.meta, pr.partes.length], [1, 4, 0]);
});

caso("dinheiro e FATO: a fração fica entre 0 e 1", () => {
  const g = mesa("dinheiro");
  g.jogadores[0].dinheiro = 4000;
  const pr = E.progressoDetalhado(g, 0);
  assert.strictEqual(pr.fracao, 1);
  assert.strictEqual(pr.cumprido, true);
  const g2 = mesa("fatos");
  g2.jogadores[0].conquistasFato = 1;
  assert.deepStrictEqual([E.progressoDetalhado(g2, 0).atual, E.progressoDetalhado(g2, 0).meta], [1, 3]);
});

caso("bolha: objetivo, contagem, aviso de privacidade e estado de cada UF", () => {
  const g = mesa("centro");
  g.dono.GO = 0; g.dono.MT = 1;
  const html = P.bolha(g, 0, { privada: true });
  assert.ok(html.includes("Domine todo o Centro-Oeste."));
  assert.ok(html.includes("1 de 4"));
  assert.ok(html.includes("só você está vendo"));
  assert.ok(/class="uf meu"[^>]*>GO</.test(html));
  assert.ok(/class="uf outro"[^>]*>MT</.test(html));
  assert.ok(/class="uf neutro"[^>]*>DF</.test(html));
  assert.ok(html.includes("Próxima renda"));
});

caso("bolha encolhida vira uma pílula com a contagem", () => {
  const g = mesa("estados");
  const html = P.bolha(g, 0, { minimizada: true });
  assert.ok(html.includes('data-bolha="abrir"'));
  assert.ok(html.includes("0 de 8"));
  assert.ok(!html.includes("Próxima renda"));
});

caso("mesa: nome escapado, papel, saldo, último feito e balanço da rodada", () => {
  const g = mesa("dinheiro");
  g.jogadores[1].nome = "<b>Bia</b>";
  E.encerrarTurno(g); // vez de Bia: ela recebe a renda
  const html = P.mesa(g, { feitos: { 0: "Tomou BA de Caio com uma FAKE" } });
  assert.ok(!html.includes("<b>Bia</b>"), "nome do jogador precisa ser escapado");
  assert.ok(html.includes("&lt;b&gt;Bia&lt;/b&gt;"));
  assert.ok(html.includes("Tomou BA de Caio com uma FAKE"));
  assert.ok(html.includes("Jornalista"));
  assert.ok(html.includes("+R$ 200 na rodada"));
  assert.ok(html.includes("na vez"));
});

let ok = 0;
for (const [nome, fn] of casos) {
  try { fn(); ok++; console.log("ok    " + nome); }
  catch (e) { console.log("FALHA " + nome + "\n      " + e.message); process.exitCode = 1; }
}
console.log(ok + "/" + casos.length + " cenários passaram");

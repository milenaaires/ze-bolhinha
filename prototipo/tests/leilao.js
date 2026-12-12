/* Conta da licitação e do leilão (#70): lance mínimo, teto no dinheiro em mãos, desconto do Político,
   quanto cada um paga e o que sobra. Uso: node tests/leilao.js */
const path = require("path"), fs = require("fs"), assert = require("node:assert");
const base = path.join(__dirname, "..", "js");
for (const f of ["data.js", "noticias.js", "art.js", "render.js", "engine.js", "bots.js", "painel.js"]) {
  const p = path.join(base, f);
  if (fs.existsSync(p)) (0, eval)(fs.readFileSync(p, "utf8"));
}
const D = globalThis.ZB_DATA, E = globalThis.ZB_ENGINE, B = globalThis.ZB_BOTS, P = globalThis.ZB_PAINEL, R = D.REGRAS;
const noticias = Array.from({ length: 24 }, (_, i) => ({ id: "n" + i, tipo: i % 2 ? "FAKE" : "FATO", manchete: "x", plausibilidade: 0.5 }));
const impactos = [{ id: "i1", titulo: "t", efeito: { tipo: "termometro", delta: 1 } }];
const multaDe = valor => ({ id: "m", titulo: "m", efeito: { tipo: "pagar_uf", uf: "RJ", valor } });

/* Mesa de n jornalistas com R$ 1.000, sem estados nem obras; J0 está na vez. */
function mesa(n) {
  const g = E.novoJogo({ seed: 7, noticias, impactos, jogadores: Array.from({ length: n }, (_, i) => ({ nome: "J" + i })) });
  g.vez = 0;
  g.jogadores.forEach(j => { j.papel = "jornalista"; j.objetivo = "dinheiro"; j.dinheiro = 1000; });
  Object.keys(g.dono).forEach(uf => { g.dono[uf] = null; });
  g.obras = {};
  return g;
}
/* J0 deve "divida" e tem o contrato do metrô de MG (R$ 700): pronto para o leilão. */
function devedor(g, divida) {
  g.jogadores[0].dinheiro = 0;
  g.dono.MG = 0; g.obras.MG = { id: "metro", contratado: 0 };
  g.dono.RJ = 0;
  E.aplicarImpacto(g, multaDe(divida));
  assert.strictEqual(E.proximaDivida(g).valor, divida);
}
const situacoes = c => c.linhas.map(l => [l.idx, l.valor, l.situacao]);

const casos = [];
const caso = (nome, fn) => casos.push([nome, fn]);

caso("lance mínimo é metade do preço, sem arredondar para cima", () => {
  assert.strictEqual(E.lanceMinimo(E.obra("metro")), 350); // R$ 700
  assert.strictEqual(E.lanceMinimo(E.obra("ferrovia")), 450); // R$ 900
  assert.strictEqual(E.lanceMinimo(E.obra("ponte")), 400); // R$ 800
  assert.strictEqual(E.lanceMinimo(E.obra("eolico")), 300); // R$ 600
  D.OBRAS.forEach(o => assert.strictEqual(E.lanceMinimo(o) * 2, o.preco, o.id));
});

caso("lance maior que o dinheiro em mãos não vale, nem para o Político", () => {
  const g = mesa(3);
  const o = E.obra("metro");
  g.jogadores[1].papel = "politico";
  g.jogadores[1].dinheiro = 400;
  assert.strictEqual(E.situacaoDoLance(g, o, 1, 400), "valido");
  assert.strictEqual(E.situacaoDoLance(g, o, 1, 600), "acima", "pagaria só R$ 300, mas o lance passa dos R$ 400 que ele tem");
  assert.strictEqual(E.situacaoDoLance(g, o, 1, 300), "abaixo");
  assert.strictEqual(E.situacaoDoLance(g, o, 1, 0), "sem");
});

caso("licitação: vence o maior lance válido e a conta diz por que os outros não valem", () => {
  const g = mesa(4);
  g.dono.MG = 0;
  g.jogadores[2].dinheiro = 500;
  const c = E.licitar(g, "metro", { 0: 400, 1: 300, 2: 800, 3: 450 });
  assert.deepStrictEqual(situacoes(c), [[0, 400, "valido"], [1, 300, "abaixo"], [2, 800, "acima"], [3, 450, "valido"]]);
  assert.deepStrictEqual([c.vencedor, c.lance, c.custo, c.desconto, c.minimo], [3, 450, 450, 0, 350]);
  assert.strictEqual(g.jogadores[3].dinheiro, 550);
  assert.strictEqual(g.obras.MG.contratado, 3);
  assert.strictEqual(g.jogadores[2].dinheiro, 500, "quem deu lance sem ter o dinheiro não paga nada");
});

caso("licitação: o Político vence pelo lance e paga metade dele ao banco", () => {
  const g = mesa(3);
  g.dono.MG = 0;
  g.jogadores[1].papel = "politico";
  const c = E.licitar(g, "metro", { 0: 500, 1: 600 });
  assert.deepStrictEqual([c.vencedor, c.lance, c.custo, c.desconto], [1, 600, 300, 300]);
  assert.strictEqual(g.jogadores[1].dinheiro, 700);
  assert.ok(g.log[g.log.length - 1].texto.includes("lance de R$ 600 e pagou R$ 300"));
});

caso("licitação: empate fica com quem abriu; entre os outros, com quem vem antes na mesa depois de quem abriu", () => {
  const g = mesa(4);
  g.vez = 2; g.dono.MG = 2;
  let c = E.licitar(g, "metro", { 3: 500, 0: 500, 2: 500 });
  assert.deepStrictEqual([c.vencedor, c.empate], [2, true]);
  const g2 = mesa(4);
  g2.vez = 2; g2.dono.MG = 2;
  c = E.licitar(g2, "metro", { 0: 500, 3: 500 });
  assert.deepStrictEqual(c.linhas.map(l => l.idx), [2, 3, 0, 1], "a ordem segue a mesa a partir de quem abriu");
  assert.deepStrictEqual([c.vencedor, c.empate], [3, true]);
  const html = P.contaDoLance(g2, E.obra("metro"), c);
  assert.ok(html.includes("maior lance, no desempate") && html.includes("empatou e perdeu no desempate"));
});

caso("licitação deserta: ninguém paga e a obra continua sem contrato", () => {
  const g = mesa(3);
  g.dono.MG = 0;
  const c = E.licitar(g, "metro", { 1: 200 });
  assert.strictEqual(c.vencedor, null);
  assert.ok(!g.obras.MG);
  assert.ok(g.jogadores.every(j => j.dinheiro === 1000));
});

caso("lance quebrado é arredondado para baixo e lance negativo vira sem lance", () => {
  const g = mesa(3);
  g.dono.MG = 0;
  const c = E.licitar(g, "metro", { 1: 450.9, 2: -100 });
  assert.deepStrictEqual(situacoes(c), [[0, 0, "sem"], [1, 450, "valido"], [2, 0, "sem"]]);
  assert.strictEqual(g.jogadores[1].dinheiro, 550);
});

caso("leilão: o lance quita a dívida e a sobra volta ao devedor; quitado + sobra = lance", () => {
  const g = mesa(3);
  devedor(g, 150);
  const r = E.leiloarObra(g, "MG", { 1: 500, 2: 400 });
  assert.deepStrictEqual([r.vencedor, r.lance, r.custo, r.divida, r.quitado, r.sobra, r.restante, r.banco], [1, 500, 500, 150, 150, 350, 0, false]);
  assert.strictEqual(r.quitado + r.sobra, r.lance);
  assert.strictEqual(g.jogadores[0].dinheiro, 350);
  assert.strictEqual(g.jogadores[1].dinheiro, 500);
});

caso("leilão: lance menor que a dívida quita só o lance e deixa o resto", () => {
  const g = mesa(3);
  devedor(g, 1000);
  const r = E.leiloarObra(g, "MG", { 2: 400 });
  assert.deepStrictEqual([r.quitado, r.sobra, r.restante], [400, 0, 600]);
  assert.strictEqual(E.proximaDivida(g).valor, 600);
});

caso("leilão com o Político: ele paga metade, o lance inteiro conta para o devedor e o banco cobre o desconto", () => {
  const g = mesa(3);
  devedor(g, 150);
  g.jogadores[2].papel = "politico";
  const r = E.leiloarObra(g, "MG", { 2: 600 });
  assert.deepStrictEqual([r.lance, r.custo, r.desconto, r.quitado, r.sobra], [600, 300, 300, 150, 450]);
  assert.strictEqual(g.jogadores[2].dinheiro, 700);
  assert.strictEqual(g.jogadores[0].dinheiro, 450);
});

caso("leilão sem lance válido: o banco arremata pelo mínimo exato (R$ 350 numa obra de R$ 700)", () => {
  const g = mesa(3);
  devedor(g, 150);
  g.jogadores[1].dinheiro = 300;
  const r = E.leiloarObra(g, "MG", { 1: 400, 2: 300 });
  assert.deepStrictEqual(situacoes(r), [[1, 400, "acima"], [2, 300, "abaixo"]]);
  assert.deepStrictEqual([r.banco, r.vencedor, r.lance, r.custo, r.quitado, r.sobra], [true, null, 350, 0, 150, 200]);
  assert.strictEqual(g.obras.MG.contratado, null);
});

caso("bots nunca dão lance acima do dinheiro nem abaixo do mínimo, sempre em múltiplos de R$ 50", () => {
  const g = mesa(3);
  for (let k = 0; k < 2000; k++) {
    const o = D.OBRAS[k % D.OBRAS.length];
    g.jogadores[1].dinheiro = 50 * (k % 60);
    g.jogadores[1].objetivo = k % 3 ? "obras" : "dinheiro";
    const v = B.lance(g, 1, o);
    if (!v) continue;
    assert.ok(v >= E.lanceMinimo(o) && v <= g.jogadores[1].dinheiro && v % 50 === 0, "lance " + v + " com R$ " + g.jogadores[1].dinheiro + " em " + o.id);
  }
});

caso("em 300 partidas de bots, todo vencedor tinha o dinheiro do lance e pagou o custo certo", () => {
  for (let s = 0; s < 300; s++) {
    const n = 3 + (s % 4);
    const g = E.novoJogo({ seed: s + 1, noticias: globalThis.ZB_NOTICIAS, impactos: globalThis.ZB_IMPACTOS, blindagens: globalThis.ZB_BLINDAGENS,
      jogadores: Array.from({ length: n }, (_, i) => ({ nome: "B" + i, bot: true })) });
    const conferir = (c, antes) => {
      if (c.vencedor === null) return;
      assert.ok(c.lance <= antes[c.vencedor], "lance acima do saldo, seed " + (s + 1));
      assert.ok(c.lance >= c.minimo);
      assert.strictEqual(c.custo, E.custoDoLance(g, c.vencedor, c.lance));
    };
    let guard = 0;
    while (!g.fim && guard++ < 1000) {
      const i = g.vez, a = B.escolherAcao(g, i);
      if (a.acao === "noticia") {
        const carta = E.comprarNoticia(g), alvo = B.escolherAlvo(g, i), votos = {};
        E.quemVota(g, i).forEach(k => { votos[k] = B.votar(g, k, carta, alvo).voto; });
        E.resolverNoticia(g, carta, alvo, votos);
      } else if (a.acao === "impacto") E.aplicarImpacto(g, E.comprarImpacto(g));
      else if (a.acao === "checagem") E.financiarChecagem(g);
      else if (a.acao === "obra") E.construirObra(g, a.obra);
      else if (a.acao === "blindagem") E.usarBlindagem(g, a.uf);
      else if (a.acao === "licitacao") {
        const o = E.obra(a.obra), lances = {}, antes = g.jogadores.map(j => j.dinheiro);
        g.jogadores.forEach(j => { lances[j.idx] = B.lance(g, j.idx, o); });
        conferir(E.licitar(g, a.obra, lances), antes);
      }
      for (let d = E.proximaDivida(g); d; d = E.proximaDivida(g)) {
        if (d.etapa === "obra") {
          const uf = B.obraParaLeiloar(g, d.idx, d.obras), o = E.obra(g.obras[uf].id), lances = {}, antes = g.jogadores.map(j => j.dinheiro);
          E.ativos(g).forEach(k => { if (k !== d.idx) lances[k] = B.lance(g, k, o); });
          const r = E.leiloarObra(g, uf, lances);
          conferir(r, antes);
          assert.strictEqual(r.quitado + r.sobra, r.lance, "leilão não fecha, seed " + (s + 1));
        } else if (d.etapa === "estado") E.entregarEstados(g, B.estadosParaEntregar(g, d.idx, d.estados, d.aEntregar));
        else E.eliminarDevedor(g);
      }
      E.encerrarTurno(g);
    }
  }
});

caso("tela da licitação: lances, motivos e a conta do Político, com nome escapado", () => {
  const g = mesa(4);
  g.dono.MG = 0;
  g.jogadores[1].papel = "politico";
  g.jogadores[1].nome = "<i>Bia</i>";
  g.jogadores[2].dinheiro = 500;
  const c = E.licitar(g, "metro", { 0: 400, 1: 600, 2: 800, 3: 300 });
  const html = P.contaDoLance(g, E.obra("metro"), c);
  assert.ok(!html.includes("<i>Bia</i>") && html.includes("&lt;i&gt;Bia&lt;/i&gt;"));
  assert.ok(html.includes("Lance mínimo <b>R$ 350</b>, metade de R$ 700"));
  assert.ok(html.includes("passa do dinheiro que tem (R$ 500)"));
  assert.ok(html.includes("abaixo do mínimo"));
  assert.ok(html.includes("menor que o vencedor"));
  assert.ok(html.includes("Desconto do Político (50%)</dt><dd>−R$ 300"));
  assert.ok(html.includes("&lt;i&gt;Bia&lt;/i&gt; paga ao banco</dt><dd>R$ 300"));
});

caso("tela do leilão: o que o vencedor paga, quanto quita, quanto sobra e quanto ainda deve", () => {
  const g = mesa(3);
  devedor(g, 1000);
  g.jogadores[2].papel = "politico";
  const r = E.leiloarObra(g, "MG", { 2: 600 });
  const html = P.contaDoLance(g, E.obra("metro"), r);
  assert.ok(html.includes("Desconto do Político (50%), coberto pelo banco</dt><dd>−R$ 300"));
  assert.ok(html.includes("Lance de J2</dt><dd>R$ 600"));
  assert.ok(html.includes("Quita a dívida de J0 (R$ 1.000)</dt><dd>−R$ 600"));
  assert.ok(html.includes("Sobra para J0</dt><dd>R$ 0"));
  assert.ok(html.includes("J0 ainda deve</dt><dd>R$ 400"));
  const g2 = mesa(3);
  devedor(g2, 150);
  const b = E.leiloarObra(g2, "MG", {});
  const h2 = P.contaDoLance(g2, E.obra("metro"), b);
  assert.ok(h2.includes("Sem lance válido, o banco arremata pelo mínimo</dt><dd>R$ 350"));
  assert.ok(h2.includes("Sobra para J0</dt><dd>R$ 200"));
});

let ok = 0;
for (const [nome, fn] of casos) {
  try { fn(); ok++; console.log("ok    " + nome); }
  catch (e) { console.log("FALHA " + nome + "\n      " + e.message); process.exitCode = 1; }
}
console.log(ok + "/" + casos.length + " cenários passaram");

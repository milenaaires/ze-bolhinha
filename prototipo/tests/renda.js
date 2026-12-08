/* Renda detalhada e extrato do dinheiro (#48). Uso: node tests/renda.js */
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

/* Mesa de n jogadores, todos jornalistas (sem renda extra) e com objetivo de dinheiro, sem estados nem obras. */
function mesa(n) {
  const g = E.novoJogo({ seed: 7, noticias, impactos, jogadores: Array.from({ length: n }, (_, i) => ({ nome: "J" + i })) });
  g.vez = 0;
  g.jogadores.forEach(j => { j.papel = "jornalista"; j.objetivo = "dinheiro"; j.dinheiro = 1000; });
  Object.keys(g.dono).forEach(uf => { g.dono[uf] = null; });
  g.obras = {};
  g.extrato = [];
  g.inicioVez = {};
  return g;
}
/* Passa a vez de g.vez para o próximo, que recebe a renda. */
const passar = g => { E.encerrarTurno(g); };

const casos = [];
const caso = (nome, fn) => casos.push([nome, fn]);

caso("sem obra nem papel de renda, a renda é só a fixa", () => {
  const g = mesa(3);
  const det = E.rendaDetalhada(g, 1);
  assert.strictEqual(det.total, R.renda);
  assert.deepStrictEqual(det.itens.map(it => it.tipo), ["fixa"]);
  assert.strictEqual(E.descreverRenda(det), "R$ 200 fixos");
});

caso("Empresário e contratos entram item por item, um por obra, em ordem de estado", () => {
  const g = mesa(3);
  g.jogadores[1].papel = "empresario";
  g.dono.RJ = 1; g.obras.RJ = { id: "ponte", contratado: 1 };
  g.dono.PE = 1; g.obras.PE = { id: "transposicao", contratado: 1 };
  const det = E.rendaDetalhada(g, 1);
  assert.strictEqual(det.total, R.renda + R.rendaEmpresario + 2 * R.rendaPorObra);
  assert.deepStrictEqual(det.itens.map(it => it.tipo + (it.uf ? ":" + it.uf : "")), ["fixa", "papel", "obra:PE", "obra:RJ"]);
  assert.strictEqual(E.descreverRenda(det), "R$ 200 fixos, R$ 150 do Empresário e R$ 200 de 2 obras (PE, RJ)");
});

caso("o contrato rende para quem o tem, mesmo com o estado nas mãos de outro jogador", () => {
  const g = mesa(3);
  g.dono.RJ = 2; g.obras.RJ = { id: "ponte", contratado: 1 };
  const det = E.rendaDetalhada(g, 1);
  assert.strictEqual(det.total, R.renda + R.rendaPorObra);
  const obra = det.itens.find(it => it.tipo === "obra");
  assert.strictEqual(obra.uf, "RJ");
  assert.strictEqual(obra.dono, 2);
  assert.strictEqual(E.descreverRenda(det), "R$ 200 fixos e R$ 100 da obra em RJ");
  assert.strictEqual(E.rendaDetalhada(g, 2).total, R.renda, "o dono do estado não recebe a renda de um contrato que não é dele");
});

caso("contrato cancelado no leilão (com o banco) não rende para ninguém", () => {
  const g = mesa(3);
  g.dono.RJ = 1; g.obras.RJ = { id: "ponte", contratado: null };
  g.jogadores.forEach(j => assert.strictEqual(E.rendaDetalhada(g, j.idx).total, R.renda));
});

caso("o início do turno paga a renda detalhada, guarda o detalhe e explica no registro", () => {
  const g = mesa(3);
  g.dono.RJ = 1; g.obras.RJ = { id: "ponte", contratado: 1 };
  passar(g);
  assert.strictEqual(g.vez, 1);
  assert.strictEqual(g.jogadores[1].dinheiro, 1000 + R.renda + R.rendaPorObra);
  assert.strictEqual(g.rendaDoTurno, R.renda + R.rendaPorObra);
  assert.strictEqual(g.rendaDetalhe.idx, 1);
  assert.strictEqual(g.log[g.log.length - 1].texto, "J1 recebeu R$ 300 de renda: R$ 200 fixos e R$ 100 da obra em RJ.");
});

caso("o extrato anota entradas (+) e saídas (−) com o motivo", () => {
  const g = mesa(3);
  g.dono.SP = 1; g.dono.RJ = 0;
  const votos = {};
  E.quemVota(g, 0).forEach(k => { votos[k] = false; });
  E.resolverNoticia(g, FAKE, "SP", votos); // FAKE desmentida: J0 paga a multa
  E.construirObra(g, "ponte"); // J0 constrói no RJ
  const deJ0 = g.extrato.filter(m => m.idx === 0).map(m => [m.motivo, m.valor]);
  assert.deepStrictEqual(deJ0, [["fake desmentida", -R.multaFakeDesmentida], ["obra", -800]]);
});

caso("multa de contestação entra no extrato com o motivo", () => {
  const g = mesa(4);
  g.dono.MS = 0; g.dono.SP = null;
  const votos = {};
  E.quemVota(g, 0).forEach(k => { votos[k] = false; });
  const res = E.resolverNoticia(g, { id: "v", tipo: "FATO", manchete: "x" }, "SP", votos); // não conquistou: a contestação vira multa
  g.extrato = [];
  const out = E.contestar(g, res, 3);
  assert.strictEqual(out.valida, true);
  assert.deepStrictEqual(g.extrato.map(m => [m.idx, m.motivo, m.valor]), [[0, "contestação", -R.multaContestacao]]);
});

caso("balanço da rodada: soma tudo desde o começo da última vez do jogador, renda incluída", () => {
  const g = mesa(3);
  passar(g); // J1 recebe a renda e começa a vez
  const j1 = () => E.balancoDaRodada(g, 1);
  assert.strictEqual(j1().total, R.renda);
  g.dono.SP = 2; g.dono.RJ = 1;
  const votos = {};
  E.quemVota(g, 1).forEach(k => { votos[k] = false; });
  E.resolverNoticia(g, FAKE, "SP", votos); // J1 paga a multa na própria vez
  assert.strictEqual(j1().total, R.renda - R.multaFakeDesmentida);
  passar(g); passar(g); // J2 e J0 jogam: o balanço de J1 continua valendo até a próxima vez dele
  assert.strictEqual(j1().total, R.renda - R.multaFakeDesmentida);
  passar(g); // nova vez de J1: o balanço recomeça com a renda nova
  assert.strictEqual(g.vez, 1);
  assert.deepStrictEqual(j1().itens.map(m => m.motivo), ["renda"]);
});

caso("antes da primeira vez, o balanço conta desde o começo da partida", () => {
  const g = mesa(3);
  assert.strictEqual(E.balancoDaRodada(g, 2).total, 0);
  assert.deepStrictEqual(E.balancoDaRodada(g, 2).itens, []);
});

caso("em 300 partidas de bots, o extrato de cada jogador fecha com o saldo", () => {
  const N = 300;
  for (let s = 0; s < N; s++) {
    const n = 3 + (s % 4);
    const g = E.novoJogo({ seed: s + 1, noticias: globalThis.ZB_NOTICIAS, impactos: globalThis.ZB_IMPACTOS, blindagens: globalThis.ZB_BLINDAGENS,
      jogadores: Array.from({ length: n }, (_, i) => ({ nome: "B" + i, bot: true })) });
    let guard = 0;
    while (!g.fim && guard++ < 1000) {
      const i = g.vez, a = B.escolherAcao(g, i);
      if (a.acao === "noticia") {
        const carta = E.comprarNoticia(g), alvo = B.escolherAlvo(g, i), votos = {};
        while (B.querPatrocinar(g, i, carta, alvo)) E.patrocinar(g);
        E.quemVota(g, i).forEach(k => {
          while (B.querResponder(g, k, alvo)) E.responder(g, k, alvo);
          votos[k] = B.votar(g, k, carta, alvo).voto;
        });
        E.resolverNoticia(g, carta, alvo, votos);
      } else if (a.acao === "impacto") E.aplicarImpacto(g, E.comprarImpacto(g));
      else if (a.acao === "checagem") E.financiarChecagem(g);
      else if (a.acao === "obra") E.construirObra(g, a.obra);
      else if (a.acao === "blindagem") E.usarBlindagem(g, a.uf);
      else if (a.acao === "licitacao") {
        const o = E.obra(a.obra), lances = {};
        g.jogadores.forEach(j => { lances[j.idx] = B.lance(g, j.idx, o); });
        E.licitar(g, a.obra, lances);
      }
      for (let d = E.proximaDivida(g); d; d = E.proximaDivida(g)) {
        if (d.etapa === "obra") {
          const uf = B.obraParaLeiloar(g, d.idx, d.obras), o = E.obra(g.obras[uf].id), lances = {};
          E.ativos(g).forEach(k => { if (k !== d.idx) lances[k] = B.lance(g, k, o); });
          E.leiloarObra(g, uf, lances);
        } else if (d.etapa === "estado") E.entregarEstados(g, B.estadosParaEntregar(g, d.idx, d.estados, d.aEntregar));
        else E.eliminarDevedor(g);
      }
      E.encerrarTurno(g);
    }
    g.jogadores.forEach(j => {
      const soma = g.extrato.filter(m => m.idx === j.idx).reduce((t, m) => t + m.valor, 0);
      assert.strictEqual(R.dinheiroInicial + soma, j.dinheiro, "extrato de " + j.nome + " não fecha, seed " + (s + 1));
    });
    assert.ok(g.extrato.every(m => m.valor !== 0 && m.motivo && m.motivo !== "outros"), "lançamento sem valor ou sem motivo, seed " + (s + 1));
  }
});

let ok = 0;
for (const [nome, fn] of casos) {
  try { fn(); ok++; console.log("ok    " + nome); }
  catch (e) { console.log("FALHA " + nome + "\n      " + e.message); process.exitCode = 1; }
}
console.log(ok + "/" + casos.length + " cenários passaram");

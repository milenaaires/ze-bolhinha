/* Simula N partidas só com bots e verifica invariantes. Uso: node tests/simular.js [N] */
const path = require("path"), fs = require("fs");
const base = path.join(__dirname, "..", "js");
for (const f of ["data.js", "noticias.js", "engine.js", "bots.js"]) {
  const p = path.join(base, f);
  if (fs.existsSync(p)) (0, eval)(fs.readFileSync(p, "utf8"));
}
const D = globalThis.ZB_DATA, E = globalThis.ZB_ENGINE, B = globalThis.ZB_BOTS;
const N = +process.argv[2] || 500;
let noticias = globalThis.ZB_NOTICIAS, impactos = globalThis.ZB_IMPACTOS, blindagens = globalThis.ZB_BLINDAGENS || [];
if (!noticias) {
  noticias = Array.from({ length: 24 }, (_, i) => ({ id: "n" + i, tipo: i % 2 ? "FAKE" : "FATO", manchete: "x", plausibilidade: 0.3 + (i % 5) / 8 }));
  impactos = [{ id: "i1", titulo: "t", efeito: { tipo: "pagar_uf", uf: "RJ", valor: 300 } }, { id: "i2", titulo: "t", efeito: { tipo: "termometro", delta: 1 } }, { id: "i3", titulo: "t", efeito: { tipo: "receber_regiao", regiao: "Sul", valor: 100 } }];
}
const fins = { objetivo: 0, termometro: 0, rodadas: 0 }, objVenc = {}, acoes = {};
const partidasPorN = {}, polarizacaoPorN = {};
let turnos = 0, blindTotal = 0;
for (let s = 0; s < N; s++) {
  const n = 3 + (s % 4);
  const g = E.novoJogo({ seed: s + 1, noticias, impactos, blindagens, jogadores: Array.from({ length: n }, (_, i) => ({ nome: "B" + i, bot: true })) });
  let guard = 0;
  const donoBlindado = {};
  while (!g.fim) {
    if (++guard > 1000) throw new Error("partida não terminou, seed " + (s + 1));
    const i = g.vez, a = B.escolherAcao(g, i);
    acoes[a.acao] = (acoes[a.acao] || 0) + 1;
    if (a.acao === "noticia" || a.acao === "reencaminhar") {
      const carta = a.acao === "noticia" ? E.comprarNoticia(g) : E.pegarFakeDesmentida(g);
      const alvo = B.escolherAlvo(g, i);
      if (!alvo) throw new Error("sem alvo");
      const votos = {};
      E.quemVota(g, i).forEach(k => votos[k] = B.votar(g, k, carta, alvo).voto);
      E.resolverNoticia(g, carta, alvo, votos);
    } else if (a.acao === "impacto") E.aplicarImpacto(g, E.comprarImpacto(g));
    else if (a.acao === "obra") E.construirObra(g, a.obra);
    else if (a.acao === "blindagem") E.usarBlindagem(g, a.uf);
    else if (a.acao === "licitacao") {
      const o = E.obra(a.obra), lances = {};
      g.jogadores.forEach(j => lances[j.idx] = B.lance(g, j.idx, o));
      E.licitar(g, a.obra, lances);
    }
    for (const j of g.jogadores) if (j.dinheiro < 0 || !Number.isFinite(j.dinheiro)) throw new Error("saldo inválido " + j.dinheiro);
    for (const uf in g.dono) { const d = g.dono[uf]; if (d !== null && !(d >= 0 && d < n)) throw new Error("dono inválido"); }
    for (const uf in g.blindados) {
      if (!(uf in donoBlindado)) donoBlindado[uf] = g.dono[uf];
      if (g.dono[uf] !== donoBlindado[uf]) throw new Error("estado blindado mudou de dono: " + uf + ", seed " + (s + 1));
    }
    E.encerrarTurno(g);
    turnos++;
  }
  fins[g.fim.tipo]++;
  blindTotal += Object.keys(g.blindados).length;
  partidasPorN[n] = (partidasPorN[n] || 0) + 1;
  if (g.fim.tipo === "termometro") polarizacaoPorN[n] = (polarizacaoPorN[n] || 0) + 1;
  if (g.fim.vencedor != null) { const o = g.jogadores[g.fim.vencedor].objetivo; if (g.fim.tipo === "objetivo") objVenc[o] = (objVenc[o] || 0) + 1; }
}
console.log("partidas:", N, "| turnos médios:", (turnos / N).toFixed(1));
console.log("fins:", fins);
console.log("vitórias por objetivo:", objVenc);
console.log("ações:", acoes);
console.log("estados blindados (média por partida):", (blindTotal / N).toFixed(2));
const pct = (a, b) => (100 * a / b).toFixed(1) + "%";
console.log("fim por Polarização, total:", fins.termometro + "/" + N, "(" + pct(fins.termometro, N) + ")");
for (const n in partidasPorN) {
  const p = polarizacaoPorN[n] || 0;
  console.log("fim por Polarização, " + n + " jogadores:", p + "/" + partidasPorN[n], "(" + pct(p, partidasPorN[n]) + ")");
}
for (const k in fins) if (!fins[k]) { console.error("FALHA: fim '" + k + "' nunca aconteceu"); process.exitCode = 1; }

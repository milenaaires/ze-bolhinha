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
const fins = { objetivo: 0, termometro: 0, rodadas: 0, ultimo: 0 }, objVenc = {}, acoes = {};
const rj = {}; // por número de jogadores: recuperações, estados perdidos, eliminações, fins "ultimo"
const dividas = { registrada: 0, leilao: 0, estados: 0, eliminada: 0, fimDeJogo: 0 };

/* Resolve a fila da Recuperação Judicial com decisões de bot, uma dívida por vez, como a interface faz. */
function resolverDividas(g) {
  for (let d = E.proximaDivida(g); d; d = E.proximaDivida(g)) {
    if (d.etapa === "obra") {
      const uf = B.obraParaLeiloar(g, d.idx, d.obras), o = E.obra(g.obras[uf].id), lances = {};
      E.ativos(g).forEach(k => { if (k !== d.idx) lances[k] = B.lance(g, k, o); });
      E.leiloarObra(g, uf, lances);
    } else if (d.etapa === "estado") E.entregarEstados(g, B.estadosParaEntregar(g, d.idx, d.estados, d.aEntregar));
    else E.eliminarDevedor(g);
  }
}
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
    if (a.acao === "noticia") {
      const carta = E.comprarNoticia(g);
      const alvo = B.escolherAlvo(g, i);
      if (!alvo) throw new Error("sem alvo");
      while (B.querPatrocinar(g, i, carta, alvo)) E.patrocinar(g);
      const votos = {};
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
      g.jogadores.forEach(j => lances[j.idx] = B.lance(g, j.idx, o));
      E.licitar(g, a.obra, lances);
    }
    resolverDividas(g);
    for (const j of g.jogadores) if (j.dinheiro < 0 || !Number.isFinite(j.dinheiro)) throw new Error("saldo inválido " + j.dinheiro);
    for (const uf in g.dono) { const d = g.dono[uf]; if (d !== null && !(d >= 0 && d < n)) throw new Error("dono inválido"); }
    for (const uf in g.blindados) {
      if (!(uf in donoBlindado)) donoBlindado[uf] = g.dono[uf];
      if (g.dono[uf] !== donoBlindado[uf]) throw new Error("estado blindado mudou de dono: " + uf + ", seed " + (s + 1));
    }
    for (const uf in donoBlindado) if (!g.blindados[uf]) delete donoBlindado[uf]; // a blindagem acaba com a eliminação do dono
    if (g.dividas.length) throw new Error("dívida na fila ao encerrar o turno, seed " + (s + 1));
    for (const j of g.jogadores) {
      if (!j.eliminado) continue;
      if (!g.fim && g.vez === j.idx) throw new Error("eliminado na vez, seed " + (s + 1));
      if (E.estadosDe(g, j.idx).length || E.contratosDe(g, j.idx)) throw new Error("eliminado com estado ou contrato, seed " + (s + 1));
    }
    E.encerrarTurno(g);
    turnos++;
  }
  fins[g.fim.tipo]++;
  // histórico dos estados (#69): a linha do tempo bate com o dono atual e forma uma cadeia sem saltos
  for (const uf in g.dono) {
    const l = E.linhaDoTempo(g, uf);
    if (!l.length) { if (g.dono[uf] !== null) throw new Error("estado com dono e sem histórico: " + uf + ", seed " + (s + 1)); continue; }
    if (l[l.length - 1].para !== g.dono[uf]) throw new Error("histórico não leva ao dono atual: " + uf + ", seed " + (s + 1));
    l.forEach((e, k) => {
      if (e.de !== (k === 0 ? null : l[k - 1].para)) throw new Error("histórico com salto: " + uf + ", seed " + (s + 1));
    });
  }
  const c = g.stats.dividas, soma = c.leilao + c.estados + c.eliminada + c.fimDeJogo;
  if (c.registrada !== soma) throw new Error("dívida terminou de outro jeito: registrada " + c.registrada + ", resolvida " + soma + ", seed " + (s + 1));
  Object.keys(dividas).forEach(k => { dividas[k] += c[k]; });
  rj[n] = rj[n] || { partidas: 0, recuperacoes: 0, estadosPerdidos: 0, eliminacoes: 0, ultimo: 0 };
  rj[n].partidas++; rj[n].recuperacoes += g.stats.recuperacoes; rj[n].estadosPerdidos += g.stats.estadosPerdidos;
  rj[n].eliminacoes += g.stats.eliminacoes; if (g.fim.tipo === "ultimo") rj[n].ultimo++;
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
console.log("Recuperação Judicial, por número de jogadores:");
for (const n in rj) {
  const r = rj[n];
  console.log("  " + n + " jogadores: recuperações " + r.recuperacoes + " (" + (r.recuperacoes / r.partidas).toFixed(2) + " por partida), estados perdidos " + r.estadosPerdidos +
    ", eliminações " + r.eliminacoes + " (" + (r.eliminacoes / r.partidas).toFixed(2) + " por partida), fim 'ultimo' " + r.ultimo + "/" + r.partidas);
}
console.log("dívida registrada R$", dividas.registrada, "| quitada por leilão", dividas.leilao, "| por estados", dividas.estados, "| encerrada por eliminação", dividas.eliminada, "| descartada no fim de jogo", dividas.fimDeJogo);
for (const k in fins) if (k !== "ultimo" && !fins[k]) { console.error("FALHA: fim '" + k + "' nunca aconteceu"); process.exitCode = 1; }

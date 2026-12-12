/* Zé Bolhinha — painéis do jogador (#54): a mesa, que todo mundo vê, e a bolha, que só quem joga vê.
   Só monta HTML a partir do estado do jogo; quem decide quando mostrar é o ui.js. */
(function (root) {
  var D = root.ZB_DATA, E = root.ZB_ENGINE, RD = root.ZB_RENDER;
  var esc = RD.esc, brl = RD.brl;

  function plural(n, um, varios) { return n + " " + (n === 1 ? um : varios); }
  function avatar(j, cls) {
    var letra = (String(j.nome).trim().charAt(0) || "?").toUpperCase();
    return '<span class="avatar' + (cls ? " " + cls : "") + '" aria-hidden="true">' + esc(letra) + "</span>";
  }
  /* "+R$ 300", "−R$ 200", "R$ 0" */
  function comSinal(v) { return (v > 0 ? "+" : v < 0 ? "−" : "") + brl(Math.abs(v)); }

  /* Lucro ou prejuízo na rodada (#48), com o extrato agrupado por motivo no título. */
  function balanco(g, j) {
    var b = E.balancoDaRodada(g, j.idx);
    if (!b.itens.length) return { total: 0, html: "" };
    var porMotivo = {}, ordem = [];
    b.itens.forEach(function (m) {
      if (!(m.motivo in porMotivo)) { porMotivo[m.motivo] = 0; ordem.push(m.motivo); }
      porMotivo[m.motivo] += m.valor;
    });
    var extrato = ordem.map(function (k) { return k.charAt(0).toUpperCase() + k.slice(1) + " " + comSinal(porMotivo[k]); }).join("\n");
    var cls = b.total > 0 ? "pos" : b.total < 0 ? "neg" : "";
    return { total: b.total, extrato: extrato,
      html: '<span class="balanco ' + cls + '" title="' + esc("Na rodada\n" + extrato) + '">' + comSinal(b.total) + " na rodada</span>" };
  }

  /* opts: { feitos: { idx: texto }, ganho: { idx, valor, atraso } (o "+R$" que sobe do saldo na renda) } */
  function jogadorNaMesa(g, j, opts) {
    var p = E.papel(j.papel), vez = j.idx === g.vez && !g.fim;
    var estados = E.estadosDe(g, j.idx).length, obras = E.contratosDe(g, j.idx);
    var tags = (j.bot ? '<span class="tag bot">bot</span>' : "") +
      (j.eliminado ? '<span class="tag eliminado">eliminado</span>' : vez ? '<span class="tag vez">na vez</span>' : "");
    var chips = ['<span class="chip">' + plural(estados, "estado", "estados") + "</span>"];
    if (obras) chips.push('<span class="chip">' + plural(obras, "obra", "obras") + "</span>");
    if (j.blindagens.length) chips.push('<span class="chip">' + plural(j.blindagens.length, "blindagem", "blindagens") + "</span>");
    var ganho = opts.ganho && opts.ganho.idx === j.idx
      ? '<span class="ganho" aria-hidden="true" style="animation-delay:' + opts.ganho.atraso + 'ms">+' + brl(opts.ganho.valor) + "</span>" : "";
    var feito = opts.feitos && opts.feitos[j.idx];
    return '<article class="jogador' + (vez ? " vez" : "") + (j.eliminado ? " eliminado" : "") + '" data-idx="' + j.idx + '" style="--cor:' + j.cor + '">' +
      avatar(j) +
      '<div class="quem"><div class="nome">' + esc(j.nome) + tags + '</div><div class="papel">' + esc(p.nome) + "</div></div>" +
      '<div class="grana"><span class="saldo">' + brl(j.dinheiro) + "</span>" + ganho + (j.eliminado ? "" : balanco(g, j).html) + "</div>" +
      '<div class="extra">' + chips.join("") + "</div>" +
      (feito ? '<p class="feito">' + esc(feito) + "</p>" : "") +
      "</article>";
  }
  function mesa(g, opts) {
    return g.jogadores.map(function (j) { return jogadorNaMesa(g, j, opts || {}); }).join("");
  }

  var UNIDADE = { regiao: ["estado", "estados"], combo: ["estado", "estados"], lista: ["estado", "estados"], estados: ["estado", "estados"],
    obras: ["obra pública", "obras públicas"], fatos: ["conquista com FATO", "conquistas com FATO"] };
  function contagem(pr) {
    if (pr.tipo === "dinheiro") return brl(pr.atual) + " de " + brl(pr.meta);
    return pr.atual + " de " + pr.meta;
  }
  function falta(pr) {
    if (pr.cumprido) return "Cumprido! A vitória vale no fim desta jogada.";
    if (pr.tipo === "dinheiro") return "Faltam " + brl(pr.meta - pr.atual) + ".";
    var n = pr.meta - pr.atual, u = UNIDADE[pr.tipo];
    if (pr.tipo === "combo") {
      return "Faltam " + pr.partes.filter(function (p) { return p.atual < p.meta; }).map(function (p) {
        return plural(p.meta - p.atual, "estado", "estados") + " do " + p.rotulo;
      }).join(" e ") + ".";
    }
    return (n === 1 ? "Falta " : "Faltam ") + plural(n, u[0], u[1]) + ".";
  }
  function estadosDaParte(g, i, p) {
    return '<div class="parte">' + (p.rotulo ? '<span class="parte-rotulo">' + esc(p.rotulo) + " " + Math.min(p.atual, p.meta) + "/" + p.meta + "</span>" : "") +
      '<span class="ufs">' + p.ufs.map(function (x) {
        var de = x.dono === i ? "seu" : x.dono === null ? "neutro" : "de " + g.jogadores[x.dono].nome;
        var cls = x.dono === i ? "meu" : x.dono === null ? "neutro" : "outro";
        return '<span class="uf ' + cls + '" title="' + esc(D.ESTADOS[x.uf].nome + ": " + de) + '"' +
          (x.dono !== null && x.dono !== i ? ' style="--dono:' + g.jogadores[x.dono].cor + '"' : "") + ">" + x.uf + "</span>";
      }).join("") + "</span></div>";
  }
  var ICONE_MAPA = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="3 2"/><circle cx="8" cy="8" r="1.8" fill="currentColor"/></svg>';
  var ICONE_MINIMIZAR = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /* O painel pessoal: objetivo, progresso, dinheiro e habilidade de quem está jogando.
     opts: { privada (há mais de uma pessoa na mesa), minimizada, noMapa (estados do objetivo destacados no mapa),
     habilidade (o texto da habilidade aberto) } */
  function bolha(g, i, opts) {
    opts = opts || {};
    var j = g.jogadores[i], p = E.papel(j.papel), pr = E.progressoDetalhado(g, i);
    var pct = Math.round(pr.fracao * 100);
    var barra = '<div class="progresso" role="progressbar" aria-label="Progresso do objetivo" aria-valuemin="0" aria-valuemax="' + pr.meta +
      '" aria-valuenow="' + Math.min(pr.atual, pr.meta) + '"><i style="width:' + pct + '%"></i></div>';
    if (opts.minimizada) {
      return '<button class="bolha-pilula" data-bolha="abrir" aria-expanded="false" title="Abrir o seu painel" style="--cor:' + j.cor + '">' + avatar(j, "mini") +
        '<span class="pilula-texto">Seu objetivo <b>' + contagem(pr) + "</b></span>" + barra + "</button>";
    }
    var b = balanco(g, j), prox = E.rendaDetalhada(g, i);
    return '<div class="bolha-conteudo" style="--cor:' + j.cor + '">' +
      '<header class="bolha-topo">' + avatar(j, "medio") +
      '<div class="bolha-quem"><div class="bolha-nome">' + esc(j.nome) + '</div><div class="bolha-aviso">' +
      (opts.privada ? "Objetivo secreto: só você está vendo" : "Seu objetivo secreto") + "</div></div>" +
      (pr.partes.length ? '<button class="btn-icone' + (opts.noMapa ? " ligado" : "") + '" data-bolha="mapa" aria-pressed="' + !!opts.noMapa +
        '" title="' + (opts.noMapa ? "Tirar o destaque do mapa" : "Destacar no mapa os estados do objetivo") + '" aria-label="Destacar no mapa os estados do objetivo">' + ICONE_MAPA + "</button>" : "") +
      '<button class="btn-icone" data-bolha="minimizar" aria-expanded="true" title="Encolher o painel" aria-label="Encolher o painel">' + ICONE_MINIMIZAR + "</button></header>" +
      '<section class="bolha-objetivo' + (pr.cumprido ? " cumprido" : "") + '" aria-label="Seu objetivo">' +
      '<p class="objetivo-texto">' + esc(pr.texto) + "</p>" +
      '<div class="medidor">' + barra + '<span class="contagem">' + contagem(pr) + "</span></div>" +
      (pr.partes.length && !pr.cumprido ? "" : '<p class="falta">' + esc(falta(pr)) + "</p>") +
      pr.partes.map(function (parte) { return estadosDaParte(g, i, parte); }).join("") +
      "</section>" +
      '<dl class="bolha-numeros">' +
      "<div><dt>Saldo</dt><dd>" + brl(j.dinheiro) + "</dd></div>" +
      '<div><dt>Na rodada</dt><dd class="' + (b.total > 0 ? "pos" : b.total < 0 ? "neg" : "") + '"' + (b.extrato ? ' title="' + esc(b.extrato) + '"' : "") + ">" + comSinal(b.total) + "</dd></div>" +
      '<div><dt>Próxima renda</dt><dd title="' + esc(E.descreverRenda(prox)) + '">' + brl(prox.total) + "</dd></div>" +
      (j.blindagens.length ? "<div><dt>Blindagens</dt><dd>" + j.blindagens.length + "</dd></div>" : "") +
      "</dl>" +
      '<details class="bolha-habilidade"' + (opts.habilidade ? " open" : "") + '><summary>Habilidade: <b>' + esc(p.nome) + "</b></summary><p>" + esc(p.poder) + "</p></details>" +
      "</div>";
  }

  /* Estados que o objetivo do jogador pede (para destacar no mapa). */
  function estadosDoObjetivo(g, i) {
    var pr = E.progressoDetalhado(g, i), ufs = [];
    pr.partes.forEach(function (p) { p.ufs.forEach(function (x) { ufs.push(x.uf); }); });
    return ufs;
  }

  root.ZB_PAINEL = { mesa: mesa, bolha: bolha, estadosDoObjetivo: estadosDoObjetivo };

  /* ---------- Conta da licitação e do leilão (#70) ----------
     c: o que E.licitar ou E.leiloarObra devolveu. Mostra o mínimo, o lance de cada um e por que vale ou não,
     quem venceu e a conta de quanto ele paga e, no leilão, quanto quita da dívida e quanto sobra. */
  function porQue(c, l) {
    if (l.idx === c.vencedor) return "maior lance" + (c.empate ? ", no desempate" : "");
    if (l.situacao === "valido") return l.valor === c.lance ? "empatou e perdeu no desempate" : "menor que o vencedor";
    if (l.situacao === "abaixo") return "abaixo do mínimo";
    if (l.situacao === "acima") return "passa do dinheiro que tem (" + brl(l.dinheiro) + ")";
    return "não deu lance";
  }
  function linhaDaSoma(rotulo, valor, cls) {
    return '<div class="' + (cls || "") + '"><dt>' + rotulo + "</dt><dd>" + valor + "</dd></div>";
  }
  function contaDoLance(g, o, c) {
    var leilao = c.devedor != null;
    var nome = function (idx) { return esc(g.jogadores[idx].nome); };
    var pct = Math.round(D.REGRAS.descontoPolitico * 100) + "%";
    var html = '<div class="conta">' +
      '<p class="conta-regra">Lance mínimo <b>' + brl(c.minimo) + "</b>, metade de " + brl(c.preco) +
      ". Cada um dá no máximo o dinheiro que tem.</p>" +
      '<table class="conta-lances"><tbody>' + c.linhas.map(function (l) {
        var j = g.jogadores[l.idx];
        return '<tr class="' + (l.idx === c.vencedor ? "venceu" : l.situacao) + '"><th scope="row"><span class="quem" style="--cor:' + j.cor + '">' +
          avatar(j, "mini") + "<span>" + esc(j.nome) + (j.papel === "politico" ? " <small>Político</small>" : "") + "</span></span></th>" +
          "<td>" + (l.valor ? brl(l.valor) : "—") + "</td><td>" + porQue(c, l) + "</td></tr>";
      }).join("") + "</tbody></table>";
    if (c.empate) {
      html += '<p class="conta-regra">Empate em ' + brl(c.lance) + ": fica com quem vem primeiro na ordem, " +
        (leilao ? "a partir de quem senta depois de " + nome(c.devedor) : "começando por quem abriu a licitação") + ".</p>";
    }
    var venceu = c.vencedor !== null, quem = venceu ? nome(c.vencedor) : "";
    var paga = "", destino = "";
    if (venceu && c.desconto) {
      paga = linhaDaSoma("Lance de " + quem, brl(c.lance)) +
        linhaDaSoma("Desconto do Político (" + pct + ")" + (leilao ? ", coberto pelo banco" : ""), "−" + brl(c.desconto)) +
        linhaDaSoma(quem + " paga ao banco", brl(c.custo), "total");
    } else if (venceu && !leilao) {
      paga = linhaDaSoma(quem + " paga ao banco", brl(c.custo), "total");
    }
    if (leilao) {
      destino = linhaDaSoma(!venceu ? "Sem lance válido, o banco arremata pelo mínimo" : c.desconto ? "Lance de " + quem : quem + " paga ao banco", brl(c.lance)) +
        linhaDaSoma("Quita a dívida de " + nome(c.devedor) + (c.quitado < c.divida ? " (" + brl(c.divida) + ")" : ""), "−" + brl(c.quitado)) +
        linhaDaSoma("Sobra para " + nome(c.devedor), brl(c.sobra), "total") +
        (c.restante ? linhaDaSoma(nome(c.devedor) + " ainda deve", brl(c.restante), "deve") : "");
    }
    if (paga) html += '<dl class="conta-soma">' + paga + "</dl>";
    if (destino) html += '<dl class="conta-soma">' + destino + "</dl>";
    if (!venceu && !leilao) html += '<p class="conta-regra">Ninguém deu lance válido.</p>';
    return html + "</div>";
  }
  root.ZB_PAINEL.contaDoLance = contaDoLance;
})(typeof window !== "undefined" ? window : globalThis);

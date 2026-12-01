/* Zé Bolhinha — comportamento simples dos bots. */
(function (root) {
  var D = root.ZB_DATA, E = root.ZB_ENGINE, R = D.REGRAS;

  function interesse(g, i, uf) {
    var o = E.objetivo(g.jogadores[i].objetivo);
    var s = g.dono[uf] === null ? 2 : 1;
    if (o.tipo === "regiao" && D.ESTADOS[uf].regiao === o.regiao) s += 3;
    if (o.tipo === "combo" && o.partes.some(function (p) { return p.regiao === D.ESTADOS[uf].regiao; })) s += 3;
    if (o.tipo === "lista" && o.ufs.indexOf(uf) >= 0) s += 3;
    return s;
  }

  function escolherAlvo(g, i) {
    var alvos = E.alvosValidos(g, i);
    var melhor = null, nota = -1;
    alvos.forEach(function (uf) {
      var n = interesse(g, i, uf) + g.rand();
      if (n > nota) { nota = n; melhor = uf; }
    });
    return melhor;
  }

  /* Devolve { acao: "noticia"|"reencaminhar"|"impacto"|"obra"|"licitacao", obra? } */
  function escolherAcao(g, i) {
    var j = g.jogadores[i];
    var o = E.objetivo(j.objetivo);
    var obras = E.obrasDisponiveis(g, i);
    var querObras = o.tipo === "obras";
    var r = g.rand();
    if (obras.length) {
      var ob = obras[0];
      var preco = E.precoObra(g, i, ob);
      if (j.dinheiro >= preco && (querObras ? r < 0.5 : r < 0.15) && o.tipo !== "dinheiro") return { acao: "obra", obra: ob.id };
      if (j.dinheiro >= E.lanceMinimo(ob) && (querObras ? r < 0.7 : r < 0.25) && o.tipo !== "dinheiro") return { acao: "licitacao", obra: ob.id };
    }
    if (g.rand() < 0.12) return { acao: "impacto" };
    if (E.podeReencaminhar(g, i) && g.rand() < 0.35) return { acao: "reencaminhar" };
    return { acao: "noticia" };
  }

  /* Bot decide o voto. Jornalista pode espiar. */
  function votar(g, i, carta, alvo) {
    var j = g.jogadores[i];
    if (j.papel === "jornalista" && j.dinheiro >= R.custoEspiar + 300 && g.rand() < 0.4) {
      E.espiar(g, i);
      return { voto: carta.tipo === "FATO", espiou: true };
    }
    var p = carta.plausibilidade != null ? carta.plausibilidade : 0.5;
    if (carta.reencaminhada) p -= 0.3;
    if (g.dono[alvo] === i) p -= 0.25; // desconfia mais quando é seu estado em jogo
    if (j.papel === "checadora") p -= 0.1;
    return { voto: g.rand() < p, espiou: false };
  }

  function lance(g, i, obraObj) {
    var j = g.jogadores[i];
    var o = E.objetivo(j.objetivo);
    var min = E.lanceMinimo(obraObj);
    var teto = o.tipo === "obras" ? obraObj.preco * 1.2 : obraObj.preco * 0.9;
    teto = Math.min(teto, j.dinheiro * (o.tipo === "dinheiro" ? 0.2 : 0.6));
    if (teto < min || g.rand() < 0.3) return 0;
    return Math.round((min + g.rand() * (teto - min)) / 100) * 100;
  }

  root.ZB_BOTS = { escolherAlvo: escolherAlvo, escolherAcao: escolherAcao, votar: votar, lance: lance };
})(typeof window !== "undefined" ? window : globalThis);

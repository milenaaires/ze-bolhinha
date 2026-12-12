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

  /* Estado próprio que mais vale proteger: o mais cercado de adversários e, no empate, o que mais importa ao objetivo. */
  function escolherBlindagem(g, i) {
    var melhor = null, nota = -1;
    E.estadosBlindaveis(g, i).forEach(function (uf) {
      var ameaca = D.VIZINHOS[uf].filter(function (v) { return g.dono[v] !== null && g.dono[v] !== i; }).length;
      var n = ameaca * 2 + interesse(g, i, uf) + g.rand();
      if (n > nota) { nota = n; melhor = uf; }
    });
    return melhor;
  }

  /* ---------- Novas formas de gastar dinheiro (#52) ----------
     O bot só paga por votos quando o estado em disputa conta para o objetivo dele, e guarda uma reserva para multas.
     Quem junta dinheiro para o objetivo não gasta. Chamar em laço: cada chamada decide mais um voto pago. */
  var RESERVA = 200;
  function poupa(g, i) { return E.objetivo(g.jogadores[i].objetivo).tipo === "dinheiro"; }
  function contaParaObjetivo(g, i, uf, carta) {
    var o = E.objetivo(g.jogadores[i].objetivo);
    if (o.tipo === "estados") return true;
    if (o.tipo === "fatos") return !!carta && carta.tipo === "FATO";
    return interesse(g, i, uf) >= 4;
  }
  function querPatrocinar(g, i, carta, alvo) {
    if (poupa(g, i) || !E.podePatrocinar(g) || g.jogadores[i].dinheiro < R.custoPatrocinio + RESERVA) return false;
    return contaParaObjetivo(g, i, alvo, carta);
  }
  function querResponder(g, i, alvo) {
    if (poupa(g, i) || !E.podeResponder(g, i, alvo) || g.jogadores[i].dinheiro < R.custoResposta + RESERVA) return false;
    return contaParaObjetivo(g, i, alvo, null);
  }

  /* Devolve { acao: "noticia"|"impacto"|"obra"|"licitacao"|"blindagem"|"checagem", obra?, uf? } */
  function escolherAcao(g, i) {
    var j = g.jogadores[i];
    var o = E.objetivo(j.objetivo);
    var obras = E.obrasDisponiveis(g, i);
    var querObras = o.tipo === "obras";
    var r = g.rand();
    // Só blinda com o termômetro ainda frio: a blindagem custa a polarização de todos.
    if (E.podeBlindar(g, i) && g.termometro + R.blindagemTermometro <= R.termometroMax / 2 && g.rand() < 0.3) {
      return { acao: "blindagem", uf: escolherBlindagem(g, i) };
    }
    // Com o termômetro a 2 de estourar e dinheiro sobrando, financia uma checagem para a partida não acabar sem vencedor.
    if (E.podeFinanciarChecagem(g) && g.termometro >= R.termometroMax - 2 && j.dinheiro >= R.custoChecagem + 300 && !poupa(g, i) && g.rand() < 0.5) {
      return { acao: "checagem" };
    }
    if (obras.length) {
      // Quem quer o objetivo de obras prefere uma obra pública; a privada não conta para ele.
      var ob = (querObras && obras.filter(function (x) { return x.tipo === "publica"; })[0]) || obras[0];
      var foco = querObras && ob.tipo === "publica";
      var preco = E.precoObra(g, i, ob);
      if (j.dinheiro >= preco && (foco ? r < 0.5 : r < 0.15) && o.tipo !== "dinheiro") return { acao: "obra", obra: ob.id };
      if (j.dinheiro >= E.lanceMinimo(ob) && (foco ? r < 0.7 : r < 0.25) && o.tipo !== "dinheiro") return { acao: "licitacao", obra: ob.id };
    }
    if (g.rand() < 0.12 || !E.alvosValidos(g, i).length) return { acao: "impacto" };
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
    if (g.dono[alvo] === i) p -= 0.25; // desconfia mais quando é seu estado em jogo
    if (j.papel === "checadora") p -= 0.1;
    return { voto: g.rand() < p, espiou: false };
  }

  function lance(g, i, obraObj) {
    var j = g.jogadores[i];
    var o = E.objetivo(j.objetivo);
    var min = E.lanceMinimo(obraObj);
    var teto = o.tipo === "obras" && obraObj.tipo === "publica" ? obraObj.preco * 1.2 : obraObj.preco * 0.9;
    teto = Math.min(teto, j.dinheiro * (o.tipo === "dinheiro" ? 0.2 : 0.6));
    if (teto < min || g.rand() < 0.3) return 0;
    // múltiplo de R$ 50, sem passar do teto nem do dinheiro em mãos (#70)
    var v = Math.round((min + g.rand() * (teto - min)) / 50) * 50;
    return Math.max(min, Math.min(v, Math.floor(teto / 50) * 50, E.lanceMaximo(g, i)));
  }

  /* Recuperação Judicial, como devedor. Obra a leiloar entre os contratos "ufs": quem quer o objetivo de obras
     entrega primeiro a privada (só a pública conta para ele); os demais, a de menor preço. */
  function obraParaLeiloar(g, i, ufs) {
    var querObras = E.objetivo(g.jogadores[i].objetivo).tipo === "obras";
    function nota(uf) {
      var ob = E.obra(g.obras[uf].id);
      return (querObras && ob.tipo === "publica" ? 10000 : 0) + ob.preco;
    }
    return ufs.slice().sort(function (a, b) { return nota(a) - nota(b); })[0];
  }

  /* Os n estados a entregar entre "ufs": os de menor interesse para o objetivo e, no empate, os mais cercados de adversários. */
  function estadosParaEntregar(g, i, ufs, n) {
    function cerco(uf) { return D.VIZINHOS[uf].filter(function (v) { return g.dono[v] !== null && g.dono[v] !== i; }).length; }
    return ufs.slice().sort(function (a, b) {
      return interesse(g, i, a) - interesse(g, i, b) || cerco(b) - cerco(a) || (a < b ? -1 : 1);
    }).slice(0, n);
  }

  root.ZB_BOTS = { querPatrocinar: querPatrocinar, querResponder: querResponder, obraParaLeiloar: obraParaLeiloar, estadosParaEntregar: estadosParaEntregar, escolherAlvo: escolherAlvo, escolherAcao: escolherAcao, escolherBlindagem: escolherBlindagem, votar: votar, lance: lance };
})(typeof window !== "undefined" ? window : globalThis);

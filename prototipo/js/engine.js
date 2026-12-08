/* Zé Bolhinha — regras do jogo (sem DOM). Funciona no navegador e no node. */
(function (root) {
  var D = root.ZB_DATA;
  var R = D.REGRAS;

  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, rand) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function brl(v) { return "R$ " + v.toLocaleString("pt-BR"); }

  /* config: { jogadores: [{nome, bot}], seed, noticias, impactos, blindagens? } */
  function novoJogo(config) {
    var seed = config.seed != null ? config.seed : Math.floor(Math.random() * 1e9);
    var rand = rng(seed);
    var n = config.jogadores.length;
    if (n < 3 || n > 6) throw new Error("O jogo é para 3 a 6 jogadores.");
    var papeis = shuffle(D.PAPEIS, rand);
    var objetivos = shuffle(D.OBJETIVOS, rand);
    var g = {
      seed: seed, rand: rand,
      jogadores: config.jogadores.map(function (j, i) {
        return {
          idx: i, nome: j.nome || "Jogador " + (i + 1), bot: !!j.bot,
          cor: D.CORES[i].hex, papel: papeis[i].id, objetivo: objetivos[i].id,
          dinheiro: R.dinheiroInicial, conquistasFato: 0, blindagens: []
        };
      }),
      dono: {}, obras: {}, // obras[uf] = { id, contratado }
      blindados: {}, // blindados[uf] = carta de blindagem usada ali (permanente)
      blindagensCompradas: [], // blindagens tiradas na última compra de notícia (a UI mostra)
      termometro: 0, rodada: 1, vez: 0,
      baralhoNoticias: shuffle(config.noticias.concat(config.blindagens || []), rand),
      descarteNoticias: [], fakesDesmentidas: [],
      baralhoImpactos: shuffle(config.impactos, rand), descarteImpactos: [],
      log: [],
      stats: { fakesAcreditadas: 0, fakesDesmentidas: 0, fatosAcreditados: 0, fatosDuvidados: 0, blindagens: 0, historico: [] },
      fim: null // { tipo: "objetivo"|"termometro"|"rodadas", vencedor }
    };
    Object.keys(D.ESTADOS).forEach(function (uf) { g.dono[uf] = null; });
    var ufs = shuffle(Object.keys(D.ESTADOS), rand);
    var k = 0;
    for (var r = 0; r < R.estadosIniciais; r++) {
      for (var p = 0; p < n; p++) g.dono[ufs[k++]] = p;
    }
    registrar(g, "A partida começou. " + n + " jogadores, " + (27 - n * R.estadosIniciais) + " estados neutros.");
    iniciarTurno(g);
    return g;
  }

  function registrar(g, txt) { g.log.push({ rodada: g.rodada, texto: txt }); }
  function jogador(g, i) { return g.jogadores[i]; }
  function papel(id) { return D.PAPEIS.filter(function (p) { return p.id === id; })[0]; }
  function objetivo(id) { return D.OBJETIVOS.filter(function (o) { return o.id === id; })[0]; }
  function obra(id) { return D.OBRAS.filter(function (o) { return o.id === id; })[0]; }

  function estadosDe(g, i) {
    return Object.keys(g.dono).filter(function (uf) { return g.dono[uf] === i; });
  }
  function contratosDe(g, i) {
    return Object.keys(g.obras).filter(function (uf) { return g.obras[uf].contratado === i; }).length;
  }

  function pagar(g, i, valor) {
    var j = jogador(g, i);
    var pago = Math.min(j.dinheiro, valor);
    j.dinheiro -= pago;
    return pago;
  }
  function receber(g, i, valor) { jogador(g, i).dinheiro += valor; }

  function iniciarTurno(g) {
    if (g.fim) return;
    var j = jogador(g, g.vez);
    var renda = R.renda + R.rendaPorObra * contratosDe(g, g.vez);
    if (j.papel === "empresario") renda += R.rendaEmpresario;
    receber(g, g.vez, renda);
    g.rendaDoTurno = renda;
    registrar(g, j.nome + " recebeu " + brl(renda) + " de renda.");
  }

  /* Estados que o jogador pode atacar: vizinhos dos seus (ou qualquer um, se não tiver nenhum).
     Estados blindados de outros jogadores nunca são alvo. */
  function alvosValidos(g, i) {
    function atacavel(uf) { return g.dono[uf] !== i && !g.blindados[uf]; }
    var meus = estadosDe(g, i);
    if (meus.length === 0) return Object.keys(g.dono).filter(atacavel);
    var set = {};
    meus.forEach(function (uf) {
      D.VIZINHOS[uf].forEach(function (v) { if (atacavel(v)) set[v] = true; });
    });
    return Object.keys(set);
  }

  /* Compra uma notícia. Se sair um escândalo (blindagem), quem está na vez guarda a carta
     e compra de novo. As blindagens tiradas ficam em g.blindagensCompradas. */
  function comprarNoticia(g) {
    g.blindagensCompradas = [];
    for (;;) {
      if (g.baralhoNoticias.length === 0) {
        if (g.descarteNoticias.length === 0) throw new Error("Não há mais notícias no feed.");
        g.baralhoNoticias = shuffle(g.descarteNoticias, g.rand);
        g.descarteNoticias = [];
        registrar(g, "O feed acabou e foi reembaralhado.");
      }
      var c = g.baralhoNoticias.pop();
      if (c.tipo !== "BLINDAGEM") return c;
      jogador(g, g.vez).blindagens.push(c);
      g.blindagensCompradas.push(c);
      registrar(g, "Escândalo! " + jogador(g, g.vez).nome + " tirou a carta \"" + c.titulo + "\" e guardou na mão.");
    }
  }

  /* ---------- Blindagem ---------- */
  function estadosBlindaveis(g, i) {
    return estadosDe(g, i).filter(function (uf) { return !g.blindados[uf]; });
  }
  function podeBlindar(g, i) {
    return jogador(g, i).blindagens.length > 0 && estadosBlindaveis(g, i).length > 0;
  }
  /* Usa a primeira blindagem da mão de quem está na vez num estado seu. É a ação do turno. */
  function usarBlindagem(g, uf) {
    var i = g.vez, j = jogador(g, i);
    if (!j.blindagens.length) throw new Error("Você não tem carta de blindagem.");
    if (g.dono[uf] !== i) throw new Error("Só dá para blindar um estado seu.");
    if (g.blindados[uf]) throw new Error(uf + " já está blindado.");
    var carta = j.blindagens.shift();
    g.blindados[uf] = carta;
    g.termometro += R.blindagemTermometro;
    g.stats.blindagens++;
    registrar(g, j.nome + " usou \"" + carta.titulo + "\" e blindou " + uf + " para sempre. A polarização subiu " +
      R.blindagemTermometro + " e foi para " + g.termometro + ".");
    return carta;
  }
  function podeReencaminhar(g, i) {
    return jogador(g, i).papel === "tiodozap" && g.fakesDesmentidas.length > 0;
  }
  function pegarFakeDesmentida(g) {
    var c = g.fakesDesmentidas.pop();
    c = Object.assign({}, c, { reencaminhada: true });
    return c;
  }

  function quemVota(g, apresentador) {
    return g.jogadores.filter(function (j) { return j.idx !== apresentador; }).map(function (j) { return j.idx; });
  }

  /* Jornalista espia o verso pagando. */
  function espiar(g, i) {
    var j = jogador(g, i);
    if (j.papel !== "jornalista" || j.dinheiro < R.custoEspiar) return false;
    pagar(g, i, R.custoEspiar);
    registrar(g, j.nome + " pagou " + brl(R.custoEspiar) + " para espiar a fonte.");
    return true;
  }

  /* votos: { idx: true (acredito) | false (duvido) } */
  function resolverNoticia(g, carta, alvo, votos) {
    var ap = g.vez;
    var jAp = jogador(g, ap);
    var acredito = 0, duvido = 0;
    var eleitores = quemVota(g, ap);
    eleitores.forEach(function (i) { if (votos[i]) acredito++; else duvido++; });
    var extras = [];
    if (jAp.papel === "influencer") { acredito++; extras.push("+1 dos seguidores do Influencer"); }
    if (g.obras[alvo] && g.dono[alvo] !== null && g.dono[alvo] !== ap) {
      duvido++; extras.push("+1 de defesa da obra em " + alvo);
    }
    var impulsionou = acredito > duvido;
    var empate = acredito === duvido;
    var unanime = impulsionou && eleitores.every(function (i) { return votos[i]; });
    var fake = carta.tipo === "FAKE";
    var res = { carta: carta, alvo: alvo, acredito: acredito, duvido: duvido, extras: extras,
      impulsionou: impulsionou, unanime: unanime, empate: empate, conquistas: [], multas: [], bonus: [], termometro: 0,
      apresentador: ap, donoAnterior: g.dono[alvo], contestada: false };

    var donoAnterior = g.dono[alvo];
    if (impulsionou) {
      g.dono[alvo] = ap;
      res.conquistas.push(alvo);
      if (unanime) {
        var neutros = D.VIZINHOS[alvo].filter(function (v) { return g.dono[v] === null; });
        if (neutros.length) {
          var extra = neutros[Math.floor(g.rand() * neutros.length)];
          g.dono[extra] = ap;
          res.conquistas.push(extra);
        }
      }
      if (!fake) jAp.conquistasFato += res.conquistas.length;
      registrar(g, "O algoritmo impulsionou a notícia de " + jAp.nome + ": conquistou " + res.conquistas.join(" e ") +
        (donoAnterior !== null ? " (era de " + jogador(g, donoAnterior).nome + ")" : "") + ".");
    } else {
      registrar(g, "A notícia de " + jAp.nome + " não engajou: " + alvo + " continua como estava.");
    }

    if (fake) {
      if (impulsionou) {
        var antes = g.termometro;
        g.termometro = Math.min(R.termometroMax, antes + (unanime ? 2 : 1));
        res.termometro = g.termometro - antes; g.stats.fakesAcreditadas++;
        registrar(g, "Era FAKE e colou" + (unanime ? ", e todos acreditaram" : "") + ". O termômetro de polarização subiu " +
          res.termometro + " (agora " + g.termometro + "/" + R.termometroMax + ").");
      } else {
        g.stats.fakesDesmentidas++;
        var m = pagar(g, ap, R.multaFakeDesmentida);
        res.multas.push({ idx: ap, valor: m, motivo: "fake desmentida" });
        registrar(g, "Era FAKE e foi desmentida. " + jAp.nome + " pagou " + brl(m) + " de multa.");
      }
      eleitores.forEach(function (i) {
        if (!votos[i] && jogador(g, i).papel === "checadora") {
          receber(g, i, R.bonusChecadora);
          res.bonus.push({ idx: i, valor: R.bonusChecadora });
          registrar(g, jogador(g, i).nome + " (Checadora) ganhou " + brl(R.bonusChecadora) + " por duvidar certo.");
        }
      });
    } else {
      if (impulsionou) g.stats.fatosAcreditados++;
      eleitores.forEach(function (i) {
        if (!votos[i]) {
          g.stats.fatosDuvidados++;
          var m2 = pagar(g, i, R.multaNegacionismo);
          res.multas.push({ idx: i, valor: m2, motivo: "negacionismo" });
        }
      });
      if (res.multas.length) {
        registrar(g, "Era FATO! Quem duvidou pagou " + brl(R.multaNegacionismo) + " por negacionismo: " +
          res.multas.map(function (m) { return jogador(g, m.idx).nome; }).join(", ") + ".");
      }
    }

    if (empate) {
      var antesEmpate = g.termometro;
      g.termometro = Math.min(R.termometroMax, antesEmpate + R.empateTermometro);
      res.termometro += g.termometro - antesEmpate;
      registrar(g, "Empate: a mesa rachou e o termômetro de polarização subiu " + (g.termometro - antesEmpate) +
        " (agora " + g.termometro + "/" + R.termometroMax + ").");
    }

    g.stats.historico.push({ rodada: g.rodada, apresentador: ap, carta: carta, impulsionou: impulsionou,
      acredito: acredito, duvido: duvido });
    if (fake && !impulsionou) g.fakesDesmentidas.push(carta);
    else if (!carta.reencaminhada) g.descarteNoticias.push(carta);
    return res;
  }

  /* Contestação (#49): a mesa compara o que foi contado com a manchete original.
     contestam: quantos votantes contestaram. Só vale com maioria dos votantes.
     Se valer: quem apresentou perde tudo o que a notícia conquistou (o estado volta ao dono anterior;
     o extra da unanimidade volta a ser neutro). Se não conquistou nada, paga multa.
     Termômetro, multas e bônus já aplicados não mudam: contestar julga como a notícia foi contada, não se era verdade. */
  function contestar(g, res, contestam) {
    var total = quemVota(g, res.apresentador).length;
    var valida = contestam > total / 2;
    var out = { valida: valida, contestam: contestam, total: total, devolvidos: [], multa: 0 };
    if (!valida || res.contestada) return out;
    res.contestada = true;
    var jAp = jogador(g, res.apresentador);
    if (res.conquistas.length) {
      res.conquistas.forEach(function (uf, k) {
        if (g.dono[uf] !== res.apresentador) return;
        g.dono[uf] = k === 0 ? res.donoAnterior : null;
        out.devolvidos.push(uf);
      });
      if (res.carta.tipo !== "FAKE") jAp.conquistasFato = Math.max(0, jAp.conquistasFato - out.devolvidos.length);
      registrar(g, "A mesa contestou a notícia de " + jAp.nome + " (" + contestam + " de " + total + "): perdeu " +
        out.devolvidos.join(" e ") + ".");
    } else {
      out.multa = pagar(g, res.apresentador, R.multaContestacao);
      registrar(g, "A mesa contestou a notícia de " + jAp.nome + " (" + contestam + " de " + total + "): pagou " +
        brl(out.multa) + " de multa.");
    }
    g.stats.contestacoes = (g.stats.contestacoes || 0) + 1;
    return out;
  }

  function comprarImpacto(g) {
    if (g.baralhoImpactos.length === 0) {
      g.baralhoImpactos = shuffle(g.descarteImpactos, g.rand);
      g.descarteImpactos = [];
    }
    return g.baralhoImpactos.pop();
  }

  /* Efeitos: pagar_uf, receber_uf, pagar_regiao, receber_regiao, termometro, todos_recebem, todos_pagam, neutraliza_uf */
  function aplicarImpacto(g, carta) {
    var e = carta.efeito;
    var efeitos = [];
    function donoDe(uf) { return g.dono[uf]; }
    switch (e.tipo) {
      case "pagar_uf":
      case "receber_uf":
        var d = donoDe(e.uf);
        if (d === null) efeitos.push(e.uf + " é neutro: ninguém é afetado.");
        else if (e.tipo === "pagar_uf") efeitos.push(jogador(g, d).nome + " pagou " + brl(pagar(g, d, e.valor)) + ".");
        else { receber(g, d, e.valor); efeitos.push(jogador(g, d).nome + " recebeu " + brl(e.valor) + "."); }
        break;
      case "pagar_regiao":
      case "receber_regiao":
        g.jogadores.forEach(function (j) {
          var qtd = estadosDe(g, j.idx).filter(function (uf) { return D.ESTADOS[uf].regiao === e.regiao; }).length;
          if (!qtd) return;
          if (e.tipo === "pagar_regiao") efeitos.push(j.nome + " pagou " + brl(pagar(g, j.idx, qtd * e.valor)) + ".");
          else { receber(g, j.idx, qtd * e.valor); efeitos.push(j.nome + " recebeu " + brl(qtd * e.valor) + "."); }
        });
        if (!efeitos.length) efeitos.push("Ninguém domina o " + e.regiao + ".");
        break;
      case "termometro":
        g.termometro = Math.max(0, g.termometro + e.delta);
        efeitos.push("Termômetro de polarização " + (e.delta > 0 ? "subiu" : "baixou") + " para " + g.termometro + ".");
        break;
      case "todos_recebem":
        g.jogadores.forEach(function (j) { receber(g, j.idx, e.valor); });
        efeitos.push("Todo mundo recebeu " + brl(e.valor) + ".");
        break;
      case "todos_pagam":
        g.jogadores.forEach(function (j) { pagar(g, j.idx, e.valor); });
        efeitos.push("Todo mundo pagou até " + brl(e.valor) + ".");
        break;
      case "neutraliza_uf":
        var d2 = donoDe(e.uf);
        if (d2 === null) efeitos.push(e.uf + " já era neutro.");
        else if (g.blindados[e.uf]) efeitos.push(e.uf + " está blindado: a população não abre mão e " + jogador(g, d2).nome + " continua no controle.");
        else { g.dono[e.uf] = null; efeitos.push(jogador(g, d2).nome + " perdeu " + e.uf + ", que virou neutro."); }
        break;
    }
    g.descarteImpactos.push(carta);
    registrar(g, jogador(g, g.vez).nome + " jogou o impacto \"" + carta.titulo + "\". " + efeitos.join(" "));
    return efeitos;
  }

  function obrasDisponiveis(g, i) {
    return D.OBRAS.filter(function (o) { return g.dono[o.uf] === i && !g.obras[o.uf]; });
  }
  function precoObra(g, i, o) {
    return jogador(g, i).papel === "politico" ? Math.round(o.preco * (1 - R.descontoPolitico)) : o.preco;
  }
  function construirObra(g, obraId) {
    var o = obra(obraId), i = g.vez, j = jogador(g, i);
    if (g.dono[o.uf] !== i || g.obras[o.uf]) throw new Error("Obra indisponível.");
    var preco = precoObra(g, i, o);
    if (j.dinheiro < preco) throw new Error("Dinheiro insuficiente.");
    pagar(g, i, preco);
    g.obras[o.uf] = { id: o.id, contratado: i };
    registrar(g, j.nome + " construiu " + o.icone + " " + o.nome + " em " + o.uf + " por " + brl(preco) + ".");
    return preco;
  }
  function lanceMinimo(o) { return Math.round(o.preco * R.lanceMinimoLicitacao / 100) * 100; }
  /* lances: { idx: valor } — vence o maior lance válido (>= mínimo e <= dinheiro). Empate: quem abriu, depois ordem. */
  function licitar(g, obraId, lances) {
    var o = obra(obraId), i = g.vez;
    if (g.dono[o.uf] !== i || g.obras[o.uf]) throw new Error("Obra indisponível.");
    var min = lanceMinimo(o);
    var melhor = null;
    var ordem = [i].concat(quemVota(g, i));
    ordem.forEach(function (k) {
      var v = lances[k] || 0;
      var custo = jogador(g, k).papel === "politico" ? Math.round(v * (1 - R.descontoPolitico)) : v;
      if (v >= min && custo <= jogador(g, k).dinheiro && (!melhor || v > melhor.valor)) melhor = { idx: k, valor: v, custo: custo };
    });
    if (!melhor) {
      registrar(g, "A licitação de " + o.nome + " foi deserta: ninguém deu lance válido.");
      return null;
    }
    pagar(g, melhor.idx, melhor.custo);
    g.obras[o.uf] = { id: o.id, contratado: melhor.idx };
    registrar(g, "Licitação de " + o.icone + " " + o.nome + " (" + o.uf + "): " + jogador(g, melhor.idx).nome +
      " venceu com lance de " + brl(melhor.valor) + (melhor.custo !== melhor.valor ? " (pagou " + brl(melhor.custo) + ")" : "") + ".");
    return melhor;
  }

  function cumpriuObjetivo(g, i) {
    var o = objetivo(jogador(g, i).objetivo);
    var meus = estadosDe(g, i);
    function naRegiao(r) { return meus.filter(function (uf) { return D.ESTADOS[uf].regiao === r; }).length; }
    switch (o.tipo) {
      case "regiao": return naRegiao(o.regiao) >= o.min;
      case "combo": return o.partes.every(function (p) { return naRegiao(p.regiao) >= p.min; });
      case "lista": return o.ufs.every(function (uf) { return g.dono[uf] === i; });
      case "estados": return meus.length >= o.min;
      case "obras": return contratosDe(g, i) >= o.min;
      case "dinheiro": return jogador(g, i).dinheiro >= o.min;
      case "fatos": return jogador(g, i).conquistasFato >= o.min;
    }
    return false;
  }

  function progressoObjetivo(g, i) {
    var o = objetivo(jogador(g, i).objetivo);
    var meus = estadosDe(g, i);
    function naRegiao(r) { return meus.filter(function (uf) { return D.ESTADOS[uf].regiao === r; }).length; }
    switch (o.tipo) {
      case "regiao": return naRegiao(o.regiao) + "/" + o.min;
      case "combo": return o.partes.map(function (p) { return p.regiao + " " + naRegiao(p.regiao) + "/" + p.min; }).join(", ");
      case "lista": return o.ufs.filter(function (uf) { return g.dono[uf] === i; }).length + "/" + o.ufs.length;
      case "estados": return meus.length + "/" + o.min;
      case "obras": return contratosDe(g, i) + "/" + o.min;
      case "dinheiro": return brl(jogador(g, i).dinheiro) + "/" + brl(o.min);
      case "fatos": return jogador(g, i).conquistasFato + "/" + o.min;
    }
  }

  /* Chamar ao fim de cada ação. Verifica fim de jogo e passa a vez. */
  function encerrarTurno(g) {
    if (g.fim) return g.fim;
    if (g.termometro >= R.termometroMax) {
      g.fim = { tipo: "termometro", vencedor: null };
      registrar(g, "O termômetro estourou. O país polarizou e todo mundo perdeu.");
      return g.fim;
    }
    var ordem = [g.vez];
    for (var k = 1; k < g.jogadores.length; k++) ordem.push((g.vez + k) % g.jogadores.length);
    for (var t = 0; t < ordem.length; t++) {
      if (cumpriuObjetivo(g, ordem[t])) {
        g.fim = { tipo: "objetivo", vencedor: ordem[t] };
        registrar(g, jogador(g, ordem[t]).nome + " cumpriu o objetivo secreto e venceu!");
        return g.fim;
      }
    }
    g.vez = (g.vez + 1) % g.jogadores.length;
    if (g.vez === 0) g.rodada++;
    if (g.rodada > R.rodadasMax) {
      var rank = g.jogadores.slice().sort(function (a, b) {
        return estadosDe(g, b.idx).length - estadosDe(g, a.idx).length || b.dinheiro - a.dinheiro;
      });
      g.rodada = R.rodadasMax;
      g.fim = { tipo: "rodadas", vencedor: rank[0].idx };
      registrar(g, "Acabaram as " + R.rodadasMax + " rodadas. " + rank[0].nome + " venceu com mais estados.");
      return g.fim;
    }
    iniciarTurno(g);
    return null;
  }

  root.ZB_ENGINE = {
    novoJogo: novoJogo, alvosValidos: alvosValidos, comprarNoticia: comprarNoticia,
    podeReencaminhar: podeReencaminhar, estadosBlindaveis: estadosBlindaveis, podeBlindar: podeBlindar, usarBlindagem: usarBlindagem, pegarFakeDesmentida: pegarFakeDesmentida, quemVota: quemVota,
    espiar: espiar, resolverNoticia: resolverNoticia, contestar: contestar, comprarImpacto: comprarImpacto, aplicarImpacto: aplicarImpacto,
    obrasDisponiveis: obrasDisponiveis, precoObra: precoObra, construirObra: construirObra, lanceMinimo: lanceMinimo,
    licitar: licitar, cumpriuObjetivo: cumpriuObjetivo, progressoObjetivo: progressoObjetivo,
    encerrarTurno: encerrarTurno, estadosDe: estadosDe, contratosDe: contratosDe,
    papel: papel, objetivo: objetivo, obra: obra, brl: brl
  };
})(typeof window !== "undefined" ? window : globalThis);

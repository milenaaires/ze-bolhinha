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
          dinheiro: R.dinheiroInicial, conquistasFato: 0, blindagens: [], eliminado: false
        };
      }),
      dono: {}, obras: {}, // obras[uf] = { id, contratado }
      posse: {}, // posse[uf] = linha do tempo do estado: { rodada, de, para, motivo, manchete? } (índice do jogador ou null = neutro). Só mudarDono escreve aqui (#69)
      blindados: {}, // blindados[uf] = carta de blindagem usada ali (permanente)
      blindagensCompradas: [], // blindagens tiradas na última compra de notícia (a UI mostra)
      termometro: 0, rodada: 1, vez: 0,
      baralhoNoticias: shuffle(config.noticias.concat(config.blindagens || []), rand),
      descarteNoticias: [], fakesDesmentidas: [],
      baralhoImpactos: shuffle(config.impactos, rand), descarteImpactos: [],
      dividas: [], // dividas[k] = { idx, valor, motivo }: o que faltou numa cobrança obrigatória, até a Recuperação Judicial resolver
      extrato: [], // extrato[k] = { rodada, idx, valor (+ entrou, − saiu), motivo }: todo dinheiro que entrou ou saiu de um jogador
      inicioVez: {}, // inicioVez[idx] = posição no extrato em que começou a última vez do jogador (a renda já entra nela)
      log: [],
      stats: { fakesAcreditadas: 0, fakesDesmentidas: 0, fatosAcreditados: 0, fatosDuvidados: 0, blindagens: 0, historico: [],
        recuperacoes: 0, estadosPerdidos: 0, eliminacoes: 0,
        dividas: { registrada: 0, leilao: 0, estados: 0, eliminada: 0, fimDeJogo: 0 } },
      fim: null // { tipo: "objetivo"|"termometro"|"rodadas"|"ultimo", vencedor }
    };
    Object.keys(D.ESTADOS).forEach(function (uf) { g.dono[uf] = null; g.posse[uf] = []; });
    var ufs = shuffle(Object.keys(D.ESTADOS), rand);
    var k = 0;
    for (var r = 0; r < R.estadosIniciais; r++) {
      for (var p = 0; p < n; p++) mudarDono(g, ufs[k++], p, "inicial");
    }
    registrar(g, "A partida começou. " + n + " jogadores, " + (27 - n * R.estadosIniciais) + " estados neutros.");
    iniciarTurno(g);
    return g;
  }

  /* Único ponto que troca o dono de um estado: grava a entrada na linha do tempo (g.posse). Não faz nada se o dono não muda.
     motivo: inicial | noticia | unanimidade | devolucao | impacto | recuperacao | eliminacao. carta: só nas conquistas por notícia. */
  function mudarDono(g, uf, novoDono, motivo, carta) {
    var de = g.dono[uf];
    if (de === novoDono) return;
    var entrada = { rodada: g.rodada, de: de, para: novoDono, motivo: motivo };
    if (carta) entrada.manchete = carta.manchete;
    g.posse[uf].push(entrada);
    g.dono[uf] = novoDono;
  }
  function linhaDoTempo(g, uf) { return g.posse[uf] || []; }

  function registrar(g, txt) { g.log.push({ rodada: g.rodada, texto: txt }); }
  function jogador(g, i) { return g.jogadores[i]; }
  function papel(id) { return D.PAPEIS.filter(function (p) { return p.id === id; })[0]; }
  function objetivo(id) { return D.OBJETIVOS.filter(function (o) { return o.id === id; })[0]; }
  function obra(id) { return D.OBRAS.filter(function (o) { return o.id === id; })[0]; }

  function ativos(g) {
    return g.jogadores.filter(function (j) { return !j.eliminado; }).map(function (j) { return j.idx; });
  }
  /* Próximo jogador ativo depois de "de", na ordem da mesa. */
  function proximoAtivo(g, de) {
    for (var k = 1; k <= g.jogadores.length; k++) {
      var idx = (de + k) % g.jogadores.length;
      if (!g.jogadores[idx].eliminado) return idx;
    }
    return de;
  }
  function estadosDe(g, i) {
    return Object.keys(g.dono).filter(function (uf) { return g.dono[uf] === i; });
  }
  function contratosDe(g, i) {
    return Object.keys(g.obras).filter(function (uf) { return g.obras[uf].contratado === i; }).length;
  }
  /* Tipo ("publica" | "privada") da obra construída em uf; null se não há obra construída lá. */
  function tipoObraEm(g, uf) {
    return g.obras[uf] ? obra(g.obras[uf].id).tipo : null;
  }
  /* Só contratos de obra pública contam para o objetivo de obras. */
  function contratosPublicosDe(g, i) {
    return Object.keys(g.obras).filter(function (uf) {
      return g.obras[uf].contratado === i && tipoObraEm(g, uf) === "publica";
    }).length;
  }

  /* Cobrança obrigatória: paga o que tem; o que faltar vira dívida na fila da Recuperação Judicial.
     Devolve só o que foi pago. Gasto voluntário confere o saldo antes e nunca gera dívida. */
  function pagar(g, i, valor, motivo) {
    var j = jogador(g, i);
    var pago = Math.min(j.dinheiro, valor);
    j.dinheiro -= pago;
    lancar(g, i, -pago, motivo);
    if (valor > pago) {
      var falta = valor - pago;
      var aberta = g.dividas.filter(function (d) { return d.idx === i; })[0];
      if (aberta) aberta.valor += falta;
      else { g.dividas.push({ idx: i, valor: falta, motivo: motivo || "cobrança" }); g.stats.recuperacoes++; }
      g.stats.dividas.registrada += falta;
      registrar(g, j.nome + " não tinha o suficiente: faltaram " + brl(falta) + " e a Recuperação Judicial foi aberta.");
    }
    return pago;
  }
  function receber(g, i, valor, motivo) {
    jogador(g, i).dinheiro += valor;
    lancar(g, i, valor, motivo);
  }
  /* Anota no extrato todo dinheiro que entra (+) ou sai (−) de um jogador. */
  function lancar(g, i, valor, motivo) {
    if (valor) g.extrato.push({ rodada: g.rodada, idx: i, valor: valor, motivo: motivo || "outros" });
  }

  /* Renda do início do turno, item por item: a fixa, a do Empresário e uma por contrato de obra.
     O contrato rende para quem o tem, mesmo que o estado da obra já seja de outro jogador (dono). */
  function rendaDetalhada(g, i) {
    var itens = [{ tipo: "fixa", valor: R.renda }];
    if (jogador(g, i).papel === "empresario") itens.push({ tipo: "papel", valor: R.rendaEmpresario });
    Object.keys(g.obras).sort().forEach(function (uf) {
      if (g.obras[uf].contratado === i) itens.push({ tipo: "obra", valor: R.rendaPorObra, uf: uf, obra: g.obras[uf].id, dono: g.dono[uf] });
    });
    var total = itens.reduce(function (t, it) { return t + it.valor; }, 0);
    return { idx: i, total: total, itens: itens };
  }
  /* "R$ 200 fixos, R$ 150 do Empresário e R$ 200 de 2 obras (PE, RJ)" */
  function descreverRenda(det) {
    var partes = [brl(R.renda) + " fixos"];
    var papelExtra = det.itens.filter(function (it) { return it.tipo === "papel"; })[0];
    if (papelExtra) partes.push(brl(papelExtra.valor) + " do Empresário");
    var obras = det.itens.filter(function (it) { return it.tipo === "obra"; });
    if (obras.length === 1) partes.push(brl(obras[0].valor) + " da obra em " + obras[0].uf);
    else if (obras.length) partes.push(brl(R.rendaPorObra * obras.length) + " de " + obras.length + " obras (" + obras.map(function (it) { return it.uf; }).join(", ") + ")");
    return partes.length === 1 ? partes[0] : partes.slice(0, -1).join(", ") + " e " + partes[partes.length - 1];
  }

  function iniciarTurno(g) {
    if (g.fim) return;
    var j = jogador(g, g.vez);
    var det = rendaDetalhada(g, g.vez);
    g.inicioVez[g.vez] = g.extrato.length;
    receber(g, g.vez, det.total, "renda");
    g.rendaDoTurno = det.total;
    g.rendaDetalhe = det;
    registrar(g, j.nome + " recebeu " + brl(det.total) + " de renda: " + descreverRenda(det) + ".");
  }

  /* Lucro ou prejuízo do jogador na rodada dele: tudo o que entrou e saiu desde o começo da última vez dele
     (renda incluída). Antes da primeira vez, conta desde o começo da partida. */
  function balancoDaRodada(g, i) {
    var desde = g.inicioVez[i] || 0;
    var itens = g.extrato.slice(desde).filter(function (m) { return m.idx === i; });
    return { idx: i, total: itens.reduce(function (t, m) { return t + m.valor; }, 0), itens: itens };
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
  function quemVota(g, apresentador) {
    return ativos(g).filter(function (idx) { return idx !== apresentador; });
  }

  /* Jornalista espia o verso pagando. */
  function espiar(g, i) {
    var j = jogador(g, i);
    if (j.papel !== "jornalista" || j.dinheiro < R.custoEspiar) return false;
    pagar(g, i, R.custoEspiar, "espiar a fonte");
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
    // Influencer, Tio do Zap e Jornalista só somam +1 quando tentam tomar estado de outro jogador.
    if (g.dono[alvo] !== null && g.dono[alvo] !== ap) {
      if (jAp.papel === "influencer") { acredito++; extras.push("+1 dos seguidores do Influencer"); }
      if (jAp.papel === "tiodozap" && carta.tipo === "FAKE") { acredito++; extras.push("+1 do grupo da família do Tio do Zap"); }
      if (jAp.papel === "jornalista" && carta.tipo === "FATO") { acredito++; extras.push("+1 da credibilidade do Jornalista"); }
    }
    if (tipoObraEm(g, alvo) === "publica" && g.dono[alvo] !== null && g.dono[alvo] !== ap) {
      duvido++; extras.push("+1 de defesa da obra em " + alvo);
    }
    var pagos = g.pagosNaNoticia || {}; // post patrocinado e direito de resposta comprados para esta notícia (#52)
    delete g.pagosNaNoticia;
    if (pagos.patrocinio) { acredito += pagos.patrocinio; extras.push("+" + pagos.patrocinio + " do post patrocinado"); }
    if (pagos.resposta) { duvido += pagos.resposta; extras.push("+" + pagos.resposta + " do direito de resposta de " + jogador(g, g.dono[alvo]).nome); }
    var impulsionou = acredito > duvido;
    var empate = acredito === duvido;
    var unanime = impulsionou && eleitores.every(function (i) { return votos[i]; });
    var fake = carta.tipo === "FAKE";
    var res = { carta: carta, alvo: alvo, acredito: acredito, duvido: duvido, extras: extras,
      impulsionou: impulsionou, unanime: unanime, empate: empate, conquistas: [], multas: [], bonus: [], termometro: 0,
      apresentador: ap, donoAnterior: g.dono[alvo], contestada: false };

    var donoAnterior = g.dono[alvo];
    if (impulsionou) {
      mudarDono(g, alvo, ap, "noticia", carta);
      res.conquistas.push(alvo);
      if (unanime) {
        var neutros = D.VIZINHOS[alvo].filter(function (v) { return g.dono[v] === null; });
        if (neutros.length) {
          var extra = neutros[Math.floor(g.rand() * neutros.length)];
          mudarDono(g, extra, ap, "unanimidade", carta);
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
        var m = pagar(g, ap, R.multaFakeDesmentida, "fake desmentida");
        res.multas.push({ idx: ap, valor: m, motivo: "fake desmentida" });
        registrar(g, "Era FAKE e foi desmentida. " + jAp.nome + " pagou " + brl(m) + " de multa.");
      }
      eleitores.forEach(function (i) {
        // Checadora: só ganha quando a maioria acreditou na FAKE, e no máximo 1 vez por rodada.
        var ch = jogador(g, i);
        if (!votos[i] && ch.papel === "checadora" && impulsionou && ch.rodadaBonusChecadora !== g.rodada) {
          ch.rodadaBonusChecadora = g.rodada;
          receber(g, i, R.bonusChecadora, "bônus da Checadora");
          res.bonus.push({ idx: i, valor: R.bonusChecadora });
          registrar(g, jogador(g, i).nome + " (Checadora) ganhou " + brl(R.bonusChecadora) + " por duvidar certo.");
        }
      });
    } else {
      if (impulsionou) g.stats.fatosAcreditados++;
      eleitores.forEach(function (i) {
        if (!votos[i]) {
          g.stats.fatosDuvidados++;
          var m2 = pagar(g, i, R.multaNegacionismo, "negacionismo");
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

    res.pagos = pagos;
    g.stats.historico.push({ rodada: g.rodada, apresentador: ap, carta: carta, impulsionou: impulsionou,
      acredito: acredito, duvido: duvido });
    if (fake && !impulsionou) g.fakesDesmentidas.push(carta);
    else g.descarteNoticias.push(carta);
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
        mudarDono(g, uf, k === 0 ? res.donoAnterior : null, "devolucao");
        out.devolvidos.push(uf);
      });
      if (res.carta.tipo !== "FAKE") jAp.conquistasFato = Math.max(0, jAp.conquistasFato - out.devolvidos.length);
      registrar(g, "A mesa contestou a notícia de " + jAp.nome + " (" + contestam + " de " + total + "): perdeu " +
        out.devolvidos.join(" e ") + ".");
    } else {
      out.multa = pagar(g, res.apresentador, R.multaContestacao, "contestação");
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
        else if (e.tipo === "pagar_uf") efeitos.push(jogador(g, d).nome + " pagou " + brl(pagar(g, d, e.valor, "impacto")) + ".");
        else { receber(g, d, e.valor, "impacto"); efeitos.push(jogador(g, d).nome + " recebeu " + brl(e.valor) + "."); }
        break;
      case "pagar_regiao":
      case "receber_regiao":
        g.jogadores.forEach(function (j) {
          var qtd = estadosDe(g, j.idx).filter(function (uf) { return D.ESTADOS[uf].regiao === e.regiao; }).length;
          if (!qtd) return;
          if (e.tipo === "pagar_regiao") efeitos.push(j.nome + " pagou " + brl(pagar(g, j.idx, qtd * e.valor, "impacto")) + ".");
          else { receber(g, j.idx, qtd * e.valor, "impacto"); efeitos.push(j.nome + " recebeu " + brl(qtd * e.valor) + "."); }
        });
        if (!efeitos.length) efeitos.push("Ninguém domina o " + e.regiao + ".");
        break;
      case "termometro":
        g.termometro = Math.max(0, g.termometro + e.delta);
        efeitos.push("Termômetro de polarização " + (e.delta > 0 ? "subiu" : "baixou") + " para " + g.termometro + ".");
        break;
      case "todos_recebem":
        ativos(g).forEach(function (idx) { receber(g, idx, e.valor, "impacto"); });
        efeitos.push("Todo mundo recebeu " + brl(e.valor) + ".");
        break;
      case "todos_pagam":
        ativos(g).forEach(function (idx) { pagar(g, idx, e.valor, "impacto"); });
        efeitos.push("Todo mundo pagou " + brl(e.valor) + ".");
        break;
      case "neutraliza_uf":
        var d2 = donoDe(e.uf);
        if (d2 === null) efeitos.push(e.uf + " já era neutro.");
        else if (g.blindados[e.uf]) efeitos.push(e.uf + " está blindado: a população não abre mão e " + jogador(g, d2).nome + " continua no controle.");
        else { mudarDono(g, e.uf, null, "impacto"); efeitos.push(jogador(g, d2).nome + " perdeu " + e.uf + ", que virou neutro."); }
        break;
    }
    g.descarteImpactos.push(carta);
    registrar(g, jogador(g, g.vez).nome + " jogou o impacto \"" + carta.titulo + "\". " + efeitos.join(" "));
    return efeitos;
  }

  function obrasDisponiveis(g, i) {
    return D.OBRAS.filter(function (o) { return g.dono[o.uf] === i && !g.obras[o.uf]; });
  }
  /* Quanto o jogador i paga por um valor de obra ou de lance: o Político paga descontoPolitico a menos. */
  function custoDoLance(g, i, valor) {
    return jogador(g, i).papel === "politico" ? Math.round(valor * (1 - R.descontoPolitico)) : valor;
  }
  function precoObra(g, i, o) { return custoDoLance(g, i, o.preco); }
  function construirObra(g, obraId) {
    var o = obra(obraId), i = g.vez, j = jogador(g, i);
    if (g.dono[o.uf] !== i || g.obras[o.uf]) throw new Error("Obra indisponível.");
    var preco = precoObra(g, i, o);
    if (j.dinheiro < preco) throw new Error("Dinheiro insuficiente.");
    pagar(g, i, preco, "obra");
    g.obras[o.uf] = { id: o.id, contratado: i };
    registrar(g, j.nome + " construiu " + o.icone + " " + o.nome + " em " + o.uf + " por " + brl(preco) + ".");
    return preco;
  }
  /* Lance mínimo de licitação e leilão: lanceMinimoLicitacao do preço da obra (metade), sem arredondar. */
  function lanceMinimo(o) { return Math.round(o.preco * R.lanceMinimoLicitacao); }
  /* Ninguém dá lance maior que o dinheiro que tem em mãos, nem o Político, que paga menos do que o lance. */
  function lanceMaximo(g, i) { return jogador(g, i).dinheiro; }
  /* Situação de um lance: "sem" (zero), "abaixo" do mínimo, "acima" do dinheiro em mãos ou "valido". */
  function situacaoDoLance(g, o, i, valor) {
    if (!valor) return "sem";
    if (valor < lanceMinimo(o)) return "abaixo";
    if (valor > lanceMaximo(g, i)) return "acima";
    return "valido";
  }
  /* Ativos depois de "de", na ordem da mesa (sem "de"). */
  function ordemDaMesa(g, de) {
    var ordem = [];
    for (var k = 1; k < g.jogadores.length; k++) {
      var idx = (de + k) % g.jogadores.length;
      if (!jogador(g, idx).eliminado) ordem.push(idx);
    }
    return ordem;
  }
  /* A conta de uma licitação ou de um leilão. lances: { idx: valor }; ordem: quem dá lance, na ordem do desempate.
     Cada linha diz o lance, o que o jogador pagaria e se o lance vale. Vence o maior lance válido; no empate,
     quem vem primeiro na ordem. O vencedor paga custoDoLance, e desconto é a parte do lance que ele não paga. */
  function contaDoLance(g, o, lances, ordem) {
    var melhor = null;
    var linhas = ordem.map(function (k) {
      var v = Math.max(0, Math.floor(+(lances || {})[k] || 0));
      var linha = { idx: k, valor: v, custo: custoDoLance(g, k, v), dinheiro: jogador(g, k).dinheiro, situacao: situacaoDoLance(g, o, k, v) };
      if (linha.situacao === "valido" && (!melhor || v > melhor.valor)) melhor = linha;
      return linha;
    });
    return {
      preco: o.preco, minimo: lanceMinimo(o), linhas: linhas,
      vencedor: melhor ? melhor.idx : null, lance: melhor ? melhor.valor : 0, custo: melhor ? melhor.custo : 0,
      desconto: melhor ? melhor.valor - melhor.custo : 0,
      empate: !!melhor && linhas.filter(function (l) { return l.situacao === "valido" && l.valor === melhor.valor; }).length > 1
    };
  }
  function textoDoLance(g, c) {
    return jogador(g, c.vencedor).nome + " venceu com lance de " + brl(c.lance) +
      (c.desconto ? " e pagou " + brl(c.custo) + " (Político, " + Math.round(R.descontoPolitico * 100) + "% menos)" : "") +
      (c.empate ? ", no desempate" : "");
  }
  /* Licitação de quem está na vez: ele mesmo e os demais ativos dão lance; no empate, fica com quem abriu e
     depois com quem vem antes na ordem da mesa. Devolve a conta (vencedor null se ninguém deu lance válido). */
  function licitar(g, obraId, lances) {
    var o = obra(obraId), i = g.vez;
    if (g.dono[o.uf] !== i || g.obras[o.uf]) throw new Error("Obra indisponível.");
    var c = contaDoLance(g, o, lances, [i].concat(ordemDaMesa(g, i)));
    if (c.vencedor === null) {
      registrar(g, "A licitação de " + o.nome + " foi deserta: ninguém deu lance válido (mínimo " + brl(c.minimo) + ").");
      return c;
    }
    pagar(g, c.vencedor, c.custo, "licitação");
    g.obras[o.uf] = { id: o.id, contratado: c.vencedor };
    registrar(g, "Licitação de " + o.icone + " " + o.nome + " (" + o.uf + "): " + textoDoLance(g, c) + ".");
    return c;
  }

  /* ---------- Recuperação Judicial ----------
     Quem não paga uma cobrança obrigatória deixa a diferença na fila g.dividas. A interface e a simulação
     resolvem a fila, uma dívida por vez, antes de encerrarTurno: leilão das obras, entrega de estados,
     eliminação. O motor não escolhe pelo devedor. */

  function dividaDe(g, idx) {
    return g.dividas.filter(function (d) { return d.idx === idx; })[0];
  }
  function removerDivida(g, idx) {
    var resto = 0;
    g.dividas = g.dividas.filter(function (d) {
      if (d.idx !== idx) return true;
      resto += d.valor;
      return false;
    });
    return resto;
  }

  /* A próxima dívida, na ordem da mesa a partir de quem está na vez, com a etapa em que o devedor está:
     "obra" (tem contratos), "estado" (sem contratos, com estado não blindado) ou "eliminacao". */
  function proximaDivida(g) {
    var n = g.jogadores.length, d = null;
    for (var k = 0; k < n && !d; k++) {
      var idx = (g.vez + k) % n;
      d = dividaDe(g, idx);
    }
    if (!d) return null;
    var obras = Object.keys(g.obras).filter(function (uf) { return g.obras[uf].contratado === d.idx; });
    var estados = estadosDe(g, d.idx).filter(function (uf) { return !g.blindados[uf]; });
    var etapa = obras.length ? "obra" : estados.length ? "estado" : "eliminacao";
    var necessarios = Math.ceil(d.valor / R.valorPorEstadoRecuperacao);
    return { idx: d.idx, valor: d.valor, motivo: d.motivo, etapa: etapa, obras: obras, estados: estados,
      necessarios: necessarios, aEntregar: etapa === "estado" ? Math.min(necessarios, estados.length) : 0 };
  }

  /* O eliminado vira observador: os estados (só sobram blindados) voltam a neutro sem blindagem e as cartas
     de blindagem da mão vão para o descarte. Com um só ativo, ele vence e a fila é esvaziada. */
  function eliminar(g, idx) {
    var j = jogador(g, idx);
    j.eliminado = true;
    estadosDe(g, idx).forEach(function (uf) { mudarDono(g, uf, null, "eliminacao"); delete g.blindados[uf]; });
    j.blindagens.forEach(function (c) { g.descarteNoticias.push(c); });
    j.blindagens = [];
    g.stats.dividas.eliminada += removerDivida(g, idx);
    g.stats.eliminacoes++;
    registrar(g, j.nome + " foi eliminado: não conseguiu pagar a dívida nem entregando obras e estados.");
    var restantes = ativos(g);
    if (restantes.length === 1) {
      g.stats.dividas.fimDeJogo += g.dividas.reduce(function (t, d) { return t + d.valor; }, 0);
      g.dividas = [];
      g.fim = { tipo: "ultimo", vencedor: restantes[0] };
      registrar(g, jogador(g, restantes[0]).nome + " é o último jogador ativo e venceu!");
    }
  }

  /* Etapa 1. Leiloa uma obra do devedor com a regra da licitação: lance mínimo, teto no dinheiro em mãos,
     desconto do Político, devedor sem lance. O lance inteiro abate a dívida e a sobra vai para o devedor: o
     desconto do Político sai do banco. Sem lance válido, o banco arremata pelo mínimo e o contrato é cancelado.
     lances: { idx: valor }. Devolve a conta do lance com a dívida, o quitado, a sobra e o que resta dever. */
  function leiloarObra(g, uf, lances) {
    var d = proximaDivida(g);
    if (!d || d.etapa !== "obra") throw new Error("Não há obra a leiloar.");
    if (d.obras.indexOf(uf) < 0) throw new Error("Só dá para leiloar uma obra do devedor.");
    var o = obra(g.obras[uf].id);
    var c = contaDoLance(g, o, lances, ordemDaMesa(g, d.idx));
    var banco = c.vencedor === null;
    var valor = banco ? c.minimo : c.lance;
    var aberta = dividaDe(g, d.idx), divida = aberta.valor;
    var quitado = Math.min(valor, divida), sobra = valor - quitado;
    if (!banco) { pagar(g, c.vencedor, c.custo, "leilão"); g.obras[uf].contratado = c.vencedor; }
    else g.obras[uf].contratado = null;
    receber(g, d.idx, sobra, "sobra do leilão");
    aberta.valor -= quitado;
    g.stats.dividas.leilao += quitado;
    if (aberta.valor <= 0) removerDivida(g, d.idx);
    registrar(g, "Recuperação Judicial de " + jogador(g, d.idx).nome + ": " + o.icone + " " + o.nome + " (" + uf + ") foi a leilão. " +
      (banco ? "Ninguém deu lance válido e o banco arrematou pelo mínimo, " + brl(valor) + "; o contrato foi cancelado" : textoDoLance(g, c)) +
      ". Quitou " + brl(quitado) + " da dívida de " + brl(divida) + (sobra ? " e devolveu " + brl(sobra) + " ao devedor" : "") + ".");
    c.uf = uf; c.obra = o; c.devedor = d.idx; c.banco = banco; c.lance = valor;
    c.divida = divida; c.quitado = quitado; c.sobra = sobra; c.restante = aberta.valor > 0 ? aberta.valor : 0;
    return c;
  }

  /* Etapa 2. O devedor sem obras entrega os estados escolhidos (não blindados, e a quantidade exata de
     aEntregar). Cada um vira neutro e abate valorPorEstadoRecuperacao. Se a dívida não fecha, ele é eliminado. */
  function entregarEstados(g, ufs) {
    var d = proximaDivida(g);
    if (!d || d.etapa !== "estado") throw new Error("Não há estado a entregar.");
    if (!Array.isArray(ufs) || ufs.length !== d.aEntregar) throw new Error("Entregue exatamente " + d.aEntregar + " estado(s).");
    var vistos = {};
    ufs.forEach(function (uf) {
      if (vistos[uf]) throw new Error(uf + " foi escolhido duas vezes.");
      vistos[uf] = true;
      if (g.blindados[uf] && g.dono[uf] === d.idx) throw new Error(uf + " está blindado e não pode ser entregue.");
      if (d.estados.indexOf(uf) < 0) throw new Error(uf + " não é um estado do devedor.");
    });
    var devedor = jogador(g, d.idx), aberta = dividaDe(g, d.idx);
    ufs.forEach(function (uf) {
      var abate = Math.min(aberta.valor, R.valorPorEstadoRecuperacao);
      mudarDono(g, uf, null, "recuperacao");
      aberta.valor -= abate;
      g.stats.dividas.estados += abate;
      g.stats.estadosPerdidos++;
      registrar(g, "Recuperação Judicial de " + devedor.nome + ": entregou " + uf + ", que virou neutro, e abateu " + brl(abate) + " da dívida.");
    });
    var restante = aberta.valor;
    if (restante > 0) eliminar(g, d.idx);
    else removerDivida(g, d.idx);
    return { entregues: ufs.slice(), eliminado: restante > 0, restante: restante };
  }

  /* Etapa 3 sem as outras: o devedor não tem obra nem estado que possa entregar. */
  function eliminarDevedor(g) {
    var d = proximaDivida(g);
    if (!d || d.etapa !== "eliminacao") throw new Error("O devedor ainda pode entregar obras ou estados.");
    eliminar(g, d.idx);
    return d.idx;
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
      case "obras": return contratosPublicosDe(g, i) >= o.min;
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
      case "obras": return contratosPublicosDe(g, i) + "/" + o.min;
      case "dinheiro": return brl(jogador(g, i).dinheiro) + "/" + brl(o.min);
      case "fatos": return jogador(g, i).conquistasFato + "/" + o.min;
    }
  }

  /* ---------- Novas formas de gastar dinheiro (#52) ----------
     O dinheiro compra alcance, resposta ou checagem, mas quem decide continua sendo a mesa.
     Patrocínio e resposta valem para a notícia que está na mesa (entre comprarNoticia e resolverNoticia)
     e são pagos na hora: se a notícia não colar, o dinheiro não volta. */
  /* Votos pagos da notícia que está na mesa: { patrocinio, resposta } (quantos de cada lado). */
  function pagosAgora(g) { return g.pagosNaNoticia || { patrocinio: 0, resposta: 0 }; }
  function podePatrocinar(g) {
    return pagosAgora(g).patrocinio < R.maxPagosPorNoticia && jogador(g, g.vez).dinheiro >= R.custoPatrocinio;
  }
  /* Post patrocinado: quem apresenta paga e a notícia ganha +1 ACREDITO na contagem, até maxPagosPorNoticia.
     Público: a mesa sabe antes de votar. */
  function patrocinar(g) {
    if (!podePatrocinar(g)) throw new Error("Não dá para patrocinar esta notícia.");
    var j = jogador(g, g.vez), p = g.pagosNaNoticia = pagosAgora(g);
    pagar(g, g.vez, R.custoPatrocinio, "post patrocinado");
    p.patrocinio++;
    g.stats.patrocinios = (g.stats.patrocinios || 0) + 1;
    registrar(g, j.nome + " pagou " + brl(R.custoPatrocinio) + " para patrocinar o post: +" + p.patrocinio + " ACREDITO na contagem.");
  }
  /* Direito de resposta: só o dono do estado em disputa (que não é quem apresenta), até maxPagosPorNoticia. */
  function podeResponder(g, i, alvo) {
    return pagosAgora(g).resposta < R.maxPagosPorNoticia && g.dono[alvo] === i && i !== g.vez && !jogador(g, i).eliminado &&
      jogador(g, i).dinheiro >= R.custoResposta;
  }
  function responder(g, i, alvo) {
    if (!podeResponder(g, i, alvo)) throw new Error("Não dá para pagar o direito de resposta.");
    var p = g.pagosNaNoticia = pagosAgora(g);
    pagar(g, i, R.custoResposta, "direito de resposta");
    p.resposta++;
    g.stats.respostas = (g.stats.respostas || 0) + 1;
    registrar(g, jogador(g, i).nome + " pagou " + brl(R.custoResposta) + " pelo direito de resposta em " + alvo + ": +" + p.resposta + " DUVIDO na contagem.");
  }
  /* Financiar checagem: ação do turno. Paga e o termômetro de polarização baixa. Ajuda a mesa inteira. */
  function podeFinanciarChecagem(g) {
    return g.termometro > 0 && jogador(g, g.vez).dinheiro >= R.custoChecagem;
  }
  function financiarChecagem(g) {
    if (!podeFinanciarChecagem(g)) throw new Error("Não dá para financiar a checagem agora.");
    var j = jogador(g, g.vez), antes = g.termometro;
    pagar(g, g.vez, R.custoChecagem, "checagem financiada");
    g.termometro = Math.max(0, antes - R.checagemTermometro);
    g.stats.checagens = (g.stats.checagens || 0) + 1;
    registrar(g, j.nome + " financiou uma checagem por " + brl(R.custoChecagem) + ". O termômetro de polarização baixou para " +
      g.termometro + "/" + R.termometroMax + ".");
    return antes - g.termometro;
  }

  /* Progresso do objetivo para o painel do jogador (#54): quanto falta e, nos objetivos de território,
     quais estados contam. partes[k] = { rotulo, ufs: [{ uf, dono }], atual, meta }. Na combinação de regiões,
     cada parte só conta até a meta dela. No dinheiro, atual e meta são em reais. */
  function progressoDetalhado(g, i) {
    var j = jogador(g, i), o = objetivo(j.objetivo);
    function parte(rotulo, ufs, meta) {
      var lista = ufs.map(function (uf) { return { uf: uf, dono: g.dono[uf] }; });
      var atual = lista.filter(function (x) { return x.dono === i; }).length;
      return { rotulo: rotulo, ufs: lista, atual: atual, meta: meta };
    }
    function daRegiao(r) { return Object.keys(D.ESTADOS).filter(function (uf) { return D.ESTADOS[uf].regiao === r; }); }
    var partes = [], atual, meta;
    switch (o.tipo) {
      case "regiao": partes = [parte(o.regiao, daRegiao(o.regiao), o.min)]; break;
      case "combo": partes = o.partes.map(function (p) { return parte(p.regiao, daRegiao(p.regiao), p.min); }); break;
      case "lista": partes = [parte(null, o.ufs, o.ufs.length)]; break;
      case "estados": atual = estadosDe(g, i).length; meta = o.min; break;
      case "obras": atual = contratosPublicosDe(g, i); meta = o.min; break;
      case "dinheiro": atual = j.dinheiro; meta = o.min; break;
      case "fatos": atual = j.conquistasFato; meta = o.min; break;
    }
    if (partes.length) {
      atual = partes.reduce(function (t, p) { return t + Math.min(p.atual, p.meta); }, 0);
      meta = partes.reduce(function (t, p) { return t + p.meta; }, 0);
    }
    return { tipo: o.tipo, texto: o.texto, atual: atual, meta: meta, fracao: Math.max(0, Math.min(1, atual / meta)),
      partes: partes, cumprido: cumpriuObjetivo(g, i) };
  }

  /* Chamar ao fim de cada ação. Verifica fim de jogo e passa a vez. */
  function encerrarTurno(g) {
    if (g.fim) return g.fim;
    if (g.dividas.length) throw new Error("Há dívida na fila: resolva a Recuperação Judicial antes de passar a vez.");
    if (g.termometro >= R.termometroMax) {
      g.fim = { tipo: "termometro", vencedor: null };
      registrar(g, "O termômetro estourou. O país polarizou e todo mundo perdeu.");
      return g.fim;
    }
    var ordem = [g.vez];
    for (var k = 1; k < g.jogadores.length; k++) ordem.push((g.vez + k) % g.jogadores.length);
    ordem = ordem.filter(function (idx) { return !jogador(g, idx).eliminado; });
    for (var t = 0; t < ordem.length; t++) {
      if (cumpriuObjetivo(g, ordem[t])) {
        g.fim = { tipo: "objetivo", vencedor: ordem[t] };
        registrar(g, jogador(g, ordem[t]).nome + " cumpriu o objetivo secreto e venceu!");
        return g.fim;
      }
    }
    var proximo = proximoAtivo(g, g.vez);
    if (proximo <= g.vez) g.rodada++; // a vez deu a volta na mesa
    g.vez = proximo;
    if (g.rodada > R.rodadasMax) {
      var rank = g.jogadores.filter(function (j) { return !j.eliminado; }).sort(function (a, b) {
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
    estadosBlindaveis: estadosBlindaveis, podeBlindar: podeBlindar, usarBlindagem: usarBlindagem, quemVota: quemVota,
    espiar: espiar, resolverNoticia: resolverNoticia, contestar: contestar, comprarImpacto: comprarImpacto, aplicarImpacto: aplicarImpacto,
    obrasDisponiveis: obrasDisponiveis, precoObra: precoObra, construirObra: construirObra, lanceMinimo: lanceMinimo,
    licitar: licitar, cumpriuObjetivo: cumpriuObjetivo, progressoObjetivo: progressoObjetivo,
    proximaDivida: proximaDivida, leiloarObra: leiloarObra, entregarEstados: entregarEstados, eliminarDevedor: eliminarDevedor, ativos: ativos,
    encerrarTurno: encerrarTurno, estadosDe: estadosDe, contratosDe: contratosDe, contratosPublicosDe: contratosPublicosDe, tipoObraEm: tipoObraEm,
    papel: papel, objetivo: objetivo, obra: obra, brl: brl, mudarDono: mudarDono, linhaDoTempo: linhaDoTempo
  };
  // Renda e extrato (#48), progresso do objetivo (#54) e novos gastos (#52). Ficam fora do bloco acima para não brigar com outras mudanças nele.
  Object.assign(root.ZB_ENGINE, { rendaDetalhada: rendaDetalhada, descreverRenda: descreverRenda, balancoDaRodada: balancoDaRodada,
    progressoDetalhado: progressoDetalhado, podePatrocinar: podePatrocinar, patrocinar: patrocinar, podeResponder: podeResponder,
    responder: responder, pagosAgora: pagosAgora, podeFinanciarChecagem: podeFinanciarChecagem, financiarChecagem: financiarChecagem });
  // Conta da licitação e do leilão (#70).
  Object.assign(root.ZB_ENGINE, { custoDoLance: custoDoLance, lanceMaximo: lanceMaximo, situacaoDoLance: situacaoDoLance,
    contaDoLance: contaDoLance, ordemDaMesa: ordemDaMesa });
})(typeof window !== "undefined" ? window : globalThis);

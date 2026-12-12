/* Zé Bolhinha — interface do jogo (passa-e-joga + bots). */
(function () {
  var D = window.ZB_DATA, E = window.ZB_ENGINE, B = window.ZB_BOTS, A = window.ZB_ART, RD = window.ZB_RENDER, P = window.ZB_PAINEL;
  var R = D.REGRAS, esc = RD.esc, brl = RD.brl;
  var g = null;
  var escolhaAlvo = null; // { alvos: [], resolver }

  function $(id) { return document.getElementById(id); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function semEmoji(text) {
    return String(text == null ? "" : text).replace(/\p{Extended_Pictographic}\uFE0F?/gu, "").replace(/[\uFE0F\u200D]/g, "").replace(/\s{2,}/g, " ");
  }
  function humanos() { return g.jogadores.filter(function (j) { return !j.bot && !j.eliminado; }); }
  function atual() { return g.jogadores[g.vez]; }
  function nomeCor(j) { return '<b style="color:' + j.cor + ';text-shadow:0 0 1px #000">' + esc(j.nome) + "</b>"; }

  function tipoObra(o) { return o.tipo === "privada" ? "privada" : "pública"; }

  /* ---------- Narrador ---------- */
  var FALAS = {
    fakeColou: ["Au! Mentira bem contada viraliza mais rápido que a verdade…", "O algoritmo não checa nada: só quer engajamento.", "Mais uma fake no feed. Sentiu o clima esquentar?"],
    fakeCaiu: ["Desmentido! Alguém aí desconfiou na hora certa.", "Checagem salva! Essa não colou."],
    fatoDuvidado: ["Parece mentira, mas é verdade! O Brasil não é para amadores.", "Quem duvidou de fato pagou o pato."],
    fatoColou: ["Fato verdadeiro e impulsionado. Ponto para a realidade!"],
    termoAlto: ["Ih… o termômetro está fervendo. Cuidado, todo mundo pode perder!"],
    impacto: ["Isso aconteceu de verdade, acredita?", "A história do Brasil é mais doida que fake news."],
    obra: ["Obra pública! Será que fica pronta antes da próxima eleição?"],
    obraPrivada: ["Investimento privado! Rende igual, mas não defende o estado nem conta para o objetivo de obras públicas."],
    blindagem: ["Estado blindado! Ali ninguém mais escuta o outro lado…", "Bolha fechada: protege o seu, mas esquenta o país inteiro."],
    patrocinio: ["Post patrocinado! Quem paga aparece mais no feed.", "Dinheiro compra alcance. Mas convence?"],
    resposta: ["Direito de resposta! O outro lado também pagou para ser ouvido."],
    checagem: ["Checagem financiada. Esfriar o país custa caro, e alguém tem que pagar.", "Uma agência de checagem entrou em campo: o termômetro baixou."]
  };
  function falar(chave) {
    var arr = FALAS[chave] || [chave];
    $("fala").textContent = arr[Math.floor(Math.random() * arr.length)];
  }

  /* ---------- Modal ---------- */
  function modal(opts) {
    return new Promise(function (resolver) {
      var raiz = $("modalRaiz");
      var fundo = document.createElement("div");
      fundo.className = "modal-fundo" + (opts.classe ? " " + opts.classe : "");
      fundo.innerHTML = '<div class="modal' + (opts.classe ? " " + opts.classe : "") + '" role="dialog" aria-modal="true">' +
        (opts.titulo ? "<h2>" + semEmoji(opts.titulo) + "</h2>" : "") + '<div class="conteudo">' + semEmoji(opts.html || "") + "</div>" +
        '<div class="botoes"></div></div>';
      var caixaBotoes = fundo.querySelector(".botoes");
      function fechar(v) { fundo.remove(); resolver(v); }
      (opts.botoes || []).forEach(function (b) {
        var el = document.createElement("button");
        el.className = "btn " + (b.cls || "");
        el.innerHTML = semEmoji(b.txt);
        if (b.disabled) el.disabled = true;
        el.onclick = function () { fechar(b.valor); };
        caixaBotoes.appendChild(el);
      });
      if (!(opts.botoes || []).length) caixaBotoes.remove();
      raiz.appendChild(fundo);
      if (opts.montar) opts.montar(fundo.querySelector(".modal"), fechar);
      var primeiro = fundo.querySelector(".botoes .btn:last-child");
      if (primeiro) primeiro.focus();
    });
  }
  function passarPara(j, motivo) {
    if (humanos().length < 2 || j.bot) return Promise.resolve();
    vistaPrivada = false; // o painel de quem joga some antes de o aparelho mudar de mão
    renderBolha();
    atualizarMapa();
    return modal({
      titulo: "Passe o aparelho",
      html: '<p class="centro" style="font-size:20px">Entregue para ' + nomeCor(j) + ".</p>" +
        '<p class="centro dica">' + (motivo || "Os outros, nada de espiar!") + "</p>",
      botoes: [{ txt: "Sou " + esc(j.nome) + ", pode mostrar", cls: "verde grande" }]
    }).then(function () {
      if (j.idx === g.vez) { vistaPrivada = true; renderBolha(); atualizarMapa(); }
    });
  }

  /* ---------- Mapa ---------- */
  var OFFSET = { GO: [-22, 8], MG: [0, 6], PE: [12, 0], DF: [6, -2], RJ: [6, 4], ES: [8, 0], SE: [8, 2], AL: [10, 0], PB: [10, 0], RN: [6, -4], SC: [6, 0] };
  var centros = {}; // centros[uf] = [x, y] do selo do estado, no sistema do mapa
  function montarMapa() {
    var M = window.MAPA_BRASIL;
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", M.viewBox);
    svg.setAttribute("class", "mapa");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Mapa do Brasil com os estados de cada jogador");
    svg.innerHTML = '<defs><pattern id="padraoNeutro" width="8" height="8" patternUnits="userSpaceOnUse">' +
      '<rect width="8" height="8" fill="#d7d5cb"/></pattern></defs>';
    var gPaths = document.createElementNS(ns, "g"), gSelos = document.createElementNS(ns, "g");
    svg.appendChild(gPaths); svg.appendChild(gSelos);
    Object.keys(M.paths).forEach(function (uf) {
      var p = document.createElementNS(ns, "path");
      p.setAttribute("d", M.paths[uf]);
      p.setAttribute("class", "uf");
      p.setAttribute("data-uf", uf);
      var t = document.createElementNS(ns, "title");
      t.textContent = D.ESTADOS[uf].nome;
      p.appendChild(t);
      p.addEventListener("click", function () { cliqueUF(uf); });
      gPaths.appendChild(p);
    });
    $("mapa").innerHTML = "";
    $("mapa").appendChild(svg);
    // selos no centro de cada estado (calculado depois de desenhar)
    Object.keys(M.paths).forEach(function (uf) {
      var bb = svg.querySelector('path[data-uf="' + uf + '"]').getBBox();
      var off = OFFSET[uf] || [0, 0];
      var cx = bb.x + bb.width / 2 + off[0], cy = bb.y + bb.height / 2 + off[1];
      centros[uf] = [cx, cy];
      var s = document.createElementNS(ns, "g");
      s.setAttribute("class", "selo");
      s.setAttribute("data-uf", uf);
      s.innerHTML = '<circle cx="' + cx + '" cy="' + cy + '" r="10" fill="#fff"/>' +
        '<text x="' + cx + '" y="' + cy + '">' + uf + "</text>" +
        '<text class="obra-ic" x="' + (cx + 13) + '" y="' + (cy - 11) + '"></text>' +
        '<text class="blind-ic" x="' + (cx - 13) + '" y="' + (cy - 11) + '"></text>';
      s.addEventListener("click", function () { cliqueUF(uf); });
      gSelos.appendChild(s);
    });
    var gPops = document.createElementNS(ns, "g");
    gPops.setAttribute("class", "pops");
    svg.appendChild(gPops);
    new ResizeObserver(posicionarSobreMapa).observe(document.querySelector(".palco"));
  }

  /* A bolha e o narrador flutuam sobre as partes vazias do mapa: a bolha no canto de baixo à esquerda
     (Bolívia e Paraguai: x até 240 e y a partir de 367, no sistema do mapa) e o narrador no oceano, embaixo à direita
     (x a partir de 413 e y a partir de 488). Sem espaço para a bolha aberta, ela começa encolhida. */
  var VAZIO_BOLHA = { x1: 240, y0: 367 }, VAZIO_NARRADOR = { x0: 413, y0: 488 };
  var bolhaApertada = false;
  function posicionarSobreMapa() {
    var svg = document.querySelector("svg.mapa"), palco = document.querySelector(".palco");
    if (!svg || !palco) return;
    if (window.matchMedia("(max-width: 960px)").matches) { palco.removeAttribute("style"); bolhaApertada = false; return; }
    var ctm = svg.getScreenCTM(), r = palco.getBoundingClientRect();
    function ponto(x, y) { var pt = svg.createSVGPoint(); pt.x = x; pt.y = y; return pt.matrixTransform(ctm); }
    var cantoBolha = ponto(VAZIO_BOLHA.x1, VAZIO_BOLHA.y0), fundo = ponto(0, 639).y, narr = ponto(VAZIO_NARRADOR.x0, VAZIO_NARRADOR.y0);
    var larg = Math.round(cantoBolha.x - r.left - 20), alt = Math.round(fundo - cantoBolha.y - 8);
    palco.style.setProperty("--bolha-larg", Math.max(larg, 200) + "px");
    palco.style.setProperty("--bolha-alt", Math.max(alt, 160) + "px");
    palco.style.setProperty("--mapa-base", Math.round(r.bottom - fundo) + "px");
    palco.style.setProperty("--narrador-larg", Math.round(r.right - narr.x - 20) + "px");
    var apertada = larg < 280 || alt < 220;
    if (apertada !== bolhaApertada) { bolhaApertada = apertada; if (g) renderBolha(); }
  }

  /* ---------- Renda (#48) ---------- */
  var DURACAO_POP = 2600;
  /* Etiqueta pequena que sobe do ícone de obra do estado e some: "+R$ 100" na cor de quem recebeu. */
  function popNoMapa(uf, texto, cor, atraso) {
    var camada = document.querySelector("svg.mapa .pops"), c = centros[uf];
    if (!camada || !c) return;
    var x = c[0] + 13, y = c[1] - 25, w = 10 + texto.length * 4.4;
    var pop = document.createElementNS("http://www.w3.org/2000/svg", "g");
    pop.setAttribute("class", "renda-pop");
    pop.style.animationDelay = atraso + "ms";
    pop.innerHTML = '<rect x="' + (x - w / 2) + '" y="' + (y - 7) + '" width="' + w + '" height="14" rx="7" fill="' + cor + '"/>' +
      '<text x="' + x + '" y="' + y + '">' + esc(texto) + "</text>";
    camada.appendChild(pop);
    setTimeout(function () { pop.remove(); }, DURACAO_POP + atraso);
  }
  var ganhoNoSaldo = null; // { idx, valor, ate }: o "+R$" que flutua sobre o saldo de quem acabou de receber a renda
  /* Mostra de onde veio a renda que acabou de entrar: cada obra solta "+R$ 100" no mapa e o total sobe do saldo. */
  function anunciarRenda() {
    var det = g.rendaDetalhe;
    if (!det || det.idx !== g.vez || g.fim) return;
    var cor = g.jogadores[det.idx].cor;
    det.itens.filter(function (it) { return it.tipo === "obra"; }).forEach(function (it, k) {
      popNoMapa(it.uf, "+" + brl(it.valor), cor, 150 + k * 140);
    });
    ganhoNoSaldo = { idx: det.idx, valor: det.total, ate: Date.now() + DURACAO_POP };
    render();
  }

  /* ---------- Bolha do jogador (#54) ----------
     O painel com objetivo, progresso, habilidade e dinheiro. O objetivo é secreto: com mais de uma pessoa na mesa,
     a bolha só aparece para quem está na vez, depois de confirmar que pegou o aparelho, e some antes de o aparelho
     mudar de mão. Com uma pessoa só (o resto bots), a bolha dela fica sempre à vista. */
  var vistaPrivada = false;
  var feitos = {}; // feitos[idx] = o último feito do jogador, mostrado na mesa
  function feito(idx, texto) { feitos[idx] = texto; }
  var prefs = { minimizada: false, noMapa: false, habilidade: false };
  try { Object.assign(prefs, JSON.parse(localStorage.getItem("zb-bolha") || "{}")); } catch (e) { /* sem armazenamento: usa o padrão */ }
  function salvarPrefs() { try { localStorage.setItem("zb-bolha", JSON.stringify(prefs)); } catch (e) { /* ignora */ } }

  function donoDaBolha() {
    if (!g) return null;
    var hs = humanos();
    if (hs.length === 1) return hs[0].idx;
    if (g.fim || !vistaPrivada || atual().bot || atual().eliminado) return null;
    return g.vez;
  }
  function renderBolha() {
    var el = $("bolha"), i = donoDaBolha();
    document.body.classList.toggle("com-bolha", i !== null);
    if (i === null) { el.hidden = true; el.innerHTML = ""; return; }
    // encolhe enquanto escolhe um estado no mapa (para não cobrir o alvo) e quando a tela não tem espaço vazio para ela
    var minimizada = prefs.minimizada || !!escolhaAlvo || (bolhaApertada && !prefs.abertaMesmoApertada);
    el.hidden = false;
    el.classList.toggle("minimizada", minimizada);
    el.innerHTML = P.bolha(g, i, { privada: humanos().length > 1, minimizada: minimizada, noMapa: prefs.noMapa, habilidade: prefs.habilidade });
  }
  function ligarBolha() {
    var el = $("bolha");
    el.addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-bolha]");
      if (!b) return;
      var a = b.getAttribute("data-bolha");
      if (a === "minimizar") { prefs.minimizada = true; prefs.abertaMesmoApertada = false; }
      else if (a === "abrir") { prefs.minimizada = false; prefs.abertaMesmoApertada = bolhaApertada; }
      else if (a === "mapa") prefs.noMapa = !prefs.noMapa;
      salvarPrefs();
      renderBolha();
      atualizarMapa();
      var foco = el.querySelector('[data-bolha="' + (a === "minimizar" ? "abrir" : a === "abrir" ? "minimizar" : a) + '"]');
      if (foco) foco.focus();
    });
    el.addEventListener("toggle", function (ev) {
      if (ev.target.classList.contains("bolha-habilidade")) { prefs.habilidade = ev.target.open; salvarPrefs(); }
    }, true);
  }
  function atualizarMapa() {
    var svg = document.querySelector("svg.mapa");
    if (!svg) return;
    var donoBolha = donoDaBolha();
    var objetivoNoMapa = donoBolha !== null && prefs.noMapa ? P.estadosDoObjetivo(g, donoBolha) : [];
    svg.classList.toggle("escolhendo", !!escolhaAlvo);
    svg.classList.toggle("com-objetivo", objetivoNoMapa.length > 0);
    Object.keys(g.dono).forEach(function (uf) {
      var d = g.dono[uf];
      var p = svg.querySelector('path[data-uf="' + uf + '"]');
      var selo = svg.querySelector('.selo[data-uf="' + uf + '"]');
      p.classList.toggle("neutro", d === null);
      p.style.fill = d === null ? "" : g.jogadores[d].cor;
      var alvo = !!(escolhaAlvo && escolhaAlvo.alvos.indexOf(uf) >= 0);
      p.classList.toggle("alvo", alvo);
      selo.classList.toggle("alvo", alvo);
      selo.querySelector("circle").setAttribute("fill", d === null ? "#faf8f2" : g.jogadores[d].cor);
      selo.querySelector("text").setAttribute("fill", d === null ? "#252b27" : "#fff");
      var tipoObra = E.tipoObraEm(g, uf);
      selo.querySelector(".obra-ic").textContent = tipoObra === "publica" ? "O" : tipoObra === "privada" ? "P" : "";
      selo.querySelector(".blind-ic").textContent = g.blindados[uf] ? "B" : "";
      var doObjetivo = objetivoNoMapa.indexOf(uf) >= 0;
      p.classList.toggle("objetivo", doObjetivo);
      selo.classList.toggle("objetivo", doObjetivo);
    });
    $("legenda").innerHTML = g.jogadores.map(function (j) {
      return '<span><i style="background:' + j.cor + '"></i>' + esc(j.nome) + " (" + E.estadosDe(g, j.idx).length + ")</span>";
    }).join("") + '<span><i style="background:#d7d5cb"></i>Neutro</span><span><b class="lg-ic">O</b> obra pública</span>' +
      '<span><b class="lg-ic">P</b> obra privada</span><span><b class="lg-ic">B</b> blindado</span>' +
      (objetivoNoMapa.length ? '<span><i style="background:transparent;outline:2px dashed var(--amarelo-escuro);outline-offset:-2px"></i>seu objetivo</span>' : "") +
      (escolhaAlvo ? "" : '<span class="lg-dica">Clique num estado para ver o histórico</span>');
  }
  /* ---------- Cartão do estado (#69): dono atual e linha do tempo de posse ---------- */
  var MOTIVOS_POSSE = {
    inicial: "Distribuição inicial", noticia: "Conquista por notícia", unanimidade: "Conquista pela unanimidade",
    devolucao: "Devolução por contestação", impacto: "Neutralizado por impacto",
    recuperacao: "Entregue na Recuperação Judicial", eliminacao: "Eliminação do dono"
  };
  var cartaoAberto = null; // { uf, el }: o modal do cartão enquanto estiver na tela
  function nomeDono(i) { return i === null ? "Neutro" : nomeCor(g.jogadores[i]); }
  function htmlCartao(uf) {
    var d = g.dono[uf], linha = E.linhaDoTempo(g, uf);
    var topo = '<p class="cartao-dono">Dono agora: ' + nomeDono(d) + (g.blindados[uf] ? ' <span class="cartao-blind">blindado</span>' : "") + "</p>";
    if (!linha.length) return topo + '<p class="dica">' + esc(uf) + " é neutro e nunca teve dono.</p>";
    return topo + '<ol class="posse">' + linha.map(function (e) {
      return "<li><small>R" + e.rodada + "</small> " + nomeDono(e.de) + " → " + nomeDono(e.para) + " · " + MOTIVOS_POSSE[e.motivo] +
        (e.manchete ? '<div class="manchete">“' + esc(e.manchete) + "”</div>" : "") + "</li>";
    }).join("") + "</ol>";
  }
  function montarCartao(primeiraVez) {
    if (!cartaoAberto) return;
    var conteudo = cartaoAberto.el.querySelector(".conteudo");
    var anterior = conteudo.querySelector(".posse");
    var rolagem = anterior ? anterior.scrollTop : 0;
    conteudo.innerHTML = semEmoji(htmlCartao(cartaoAberto.uf));
    var lista = conteudo.querySelector(".posse");
    // ao abrir, a entrada mais recente aparece sem rolar; ao remontar, a rolagem fica onde estava
    if (lista) lista.scrollTop = primeiraVez ? lista.scrollHeight : rolagem;
  }
  function abrirCartao(uf) {
    modal({
      titulo: "Histórico de " + D.ESTADOS[uf].nome, html: "",
      botoes: [{ txt: "Fechar", cls: "verde", valor: true }],
      montar: function (el) { cartaoAberto = { uf: uf, el: el }; montarCartao(true); }
    }).then(function () { cartaoAberto = null; });
  }
  function cliqueUF(uf) {
    if (!escolhaAlvo) { if (!$("modalRaiz").firstChild) abrirCartao(uf); return; }
    if (escolhaAlvo.alvos.indexOf(uf) < 0) return;
    var r = escolhaAlvo.resolver;
    escolhaAlvo = null;
    renderBolha();
    r(uf);
  }

  /* ---------- Painéis ---------- */
  function render() {
    $("rodada").textContent = "Rodada " + g.rodada + "/" + R.rodadasMax;
      var cores = ["#78977e", "#78977e", "#78977e", "#a7833e", "#a7833e", "#a7833e", "#a85e49", "#a85e49", "#a3483e", "#a3483e"];
    var barra = "";
    for (var i = 0; i < R.termometroMax; i++) {
      barra += '<i class="' + (i < g.termometro ? "on" : "") + '" style="' + (i < g.termometro ? "background:" + cores[i] : "") + '"></i>';
    }
    $("termoBarra").innerHTML = barra;
    $("termoNum").textContent = g.termometro + "/" + R.termometroMax;

    var ganho = null;
    if (ganhoNoSaldo && ganhoNoSaldo.ate > Date.now()) {
      ganho = { idx: ganhoNoSaldo.idx, valor: ganhoNoSaldo.valor, atraso: ganhoNoSaldo.ate - Date.now() - DURACAO_POP };
    } else ganhoNoSaldo = null;
    $("jogadores").innerHTML = P.mesa(g, { feitos: feitos, ganho: ganho });
    renderBolha();

    $("log").innerHTML = g.log.slice(-40).reverse().map(function (l) {
      return "<li><small>R" + l.rodada + "</small> " + esc(semEmoji(l.texto)) + "</li>";
    }).join("");
    atualizarMapa();
    montarCartao();
  }

  function painel(html) { $("painelAcoes").innerHTML = semEmoji(html); }

  function painelHumano() {
    var j = atual();
    vistaPrivada = true;
    renderBolha();
    var obras = E.obrasDisponiveis(g, g.vez);
    var html = '<h2>Vez de ' + nomeCor(j) + "</h2>" +
      '<p class="dica recibo">Renda <b>+' + brl(g.rendaDoTurno) + "</b>: " + esc(E.descreverRenda(g.rendaDetalhe)) + ".</p>" +
      '<p class="dica">Escolha <b>uma</b> ação:</p>' +
      '<div class="acoes">' +
      '<button class="btn verde bloco" data-a="noticia"' + (E.alvosValidos(g, g.vez).length ? "" : " disabled") +
      '>Apresentar notícia <small>— convença a mesa e conquiste um estado</small></button>';
    if (E.podeBlindar(g, g.vez)) {
      html += '<button class="btn roxo bloco" data-a="blindagem">Usar blindagem <small>— um estado seu fica imune · polarização +' +
        R.blindagemTermometro + "</small></button>";
    }
    html += '<button class="btn azul bloco" data-a="impacto">Carta de impacto <small>— um fato absurdo mexe na economia</small></button>';
    html += '<button class="btn bloco" data-a="checagem"' + (E.podeFinanciarChecagem(g) ? "" : " disabled") + ">Financiar checagem <small>— " +
      brl(R.custoChecagem) + ", a polarização baixa " + R.checagemTermometro + "</small></button>";
    if (obras.length) {
      obras.forEach(function (o) {
        var preco = E.precoObra(g, g.vez, o);
        html += '<button class="btn bloco" data-a="obra" data-o="' + o.id + '"' + (j.dinheiro < preco ? " disabled" : "") + ">" +
          "Construir obra " + tipoObra(o) + ": " + esc(o.nome) + " (" + o.uf + ") <small>" + brl(preco) + "</small></button>" +
          '<button class="btn amarelo bloco" data-a="licitacao" data-o="' + o.id + '">Abrir licitação (obra ' + tipoObra(o) + ") de " + esc(o.nome) +
          " <small>lance mín. " + brl(E.lanceMinimo(o)) + "</small></button>";
      });
    } else {
      html += '<p class="dica">Nenhuma obra disponível nos seus estados.</p>';
    }
    html += "</div>";
    painel(html);
    Array.prototype.forEach.call(document.querySelectorAll("#painelAcoes [data-a]"), function (b) {
      b.onclick = function () { executar(b.getAttribute("data-a"), b.getAttribute("data-o")); };
    });
  }

  var ocupado = false;
  async function executar(acao, obraId) {
    if (ocupado) return;
    ocupado = true;
    try {
      var fez = true;
      if (acao === "noticia") fez = await fluxoNoticia();
      else if (acao === "impacto") await fluxoImpacto();
      else if (acao === "blindagem") fez = await fluxoBlindagem();
      else if (acao === "checagem") fez = await fluxoChecagem();
      else if (acao === "obra") fez = await fluxoObra(obraId);
      else if (acao === "licitacao") await fluxoLicitacao(obraId);
      ocupado = false;
      if (fez === false) { painelHumano(); return; }
      await fimDaAcao();
    } catch (e) {
      ocupado = false;
      console.error(e);
      painelHumano();
      modal({ titulo: "Ops, algo deu errado", html: "<p>" + esc(e.message) + "</p><p class='dica'>A jogada foi cancelada. Escolha outra ação.</p>", botoes: [{ txt: "Ok", cls: "verde" }] });
    }
  }

  /* ---------- Fluxos ---------- */
  function escolherAlvoHumano(alvos, titulo, dica) {
    return new Promise(function (resolver) {
      alvos = alvos || E.alvosValidos(g, g.vez);
      escolhaAlvo = { alvos: alvos, resolver: resolver };
      renderBolha();
      atualizarMapa();
      painel("<h2>" + (titulo || "🎯 Escolha o estado-alvo") + '</h2><p class="dica">' +
        (dica || "Clique num estado piscando no mapa (vizinho de um dos seus) ou escolha na lista:") + "</p>" +
        '<div class="acoes" style="grid-template-columns:repeat(auto-fill,minmax(120px,1fr))">' +
        alvos.map(function (uf) {
          var d = g.dono[uf];
          return '<button class="btn" data-uf="' + uf + '">' + uf + " <small>" + (d === null ? "neutro" : esc(g.jogadores[d].nome)) + "</small></button>";
        }).join("") + '</div><div class="acoes"><button class="btn bloco" id="cancelarAlvo">↩︎ Voltar</button></div>');
      Array.prototype.forEach.call(document.querySelectorAll("#painelAcoes [data-uf]"), function (b) {
        b.onclick = function () { cliqueUF(b.getAttribute("data-uf")); };
      });
      $("cancelarAlvo").onclick = function () { escolhaAlvo = null; renderBolha(); atualizarMapa(); resolver(null); };
    });
  }

  async function fluxoNoticia(botAlvo) {
    var j = atual();
    var alvo = botAlvo || await escolherAlvoHumano();
    atualizarMapa();
    if (!alvo) return false;
    painel("<h2>🗣️ " + nomeCor(j) + " quer " + alvo + '</h2><p class="dica">Notícia na mesa: debate e votação em andamento…</p>');
    var carta = E.comprarNoticia(g);
    var escandalos = g.blindagensCompradas.slice();
    if (escandalos.length) render();

    if (!j.bot) {
      await passarPara(j, "Só quem apresenta pode ver se a notícia é FATO ou FAKE.");
      if (escandalos.length) await avisoEscandalo(j, escandalos);
      await modal({
        titulo: "🤫 Só você vê isto",
        html: '<p class="dica">Esta é a notícia que você vai defender para conquistar <b>' + esc(D.ESTADOS[alvo].nome) +
          "</b>. Leia o verso, esconda e convença a mesa. Blefar vale!</p>" +
          '<p class="dica">🗣️ <b>Conte do seu jeito:</b> a mesa não vai ver esta manchete até a checagem. ' +
          "Você pode reformular, enfatizar uma parte, omitir detalhes ou carregar no tom. Só não troque o assunto: se a maioria achar que você passou do ponto, pode contestar na checagem.</p>" +
          '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px">' +
          RD.noticiaFrente(carta) + RD.noticiaVerso(carta) + "</div>" + ofertaPatrocinio(j),
        botoes: botoesDePagos(j, R.custoPatrocinio, "Esconder e começar o debate", "Patrocinar", "verde")
      }).then(function (n) { for (var k = 0; k < (n || 0); k++) E.patrocinar(g); });
    } else {
      if (escandalos.length) await avisoEscandalo(j, escandalos);
      while (B.querPatrocinar(g, g.vez, carta, alvo)) E.patrocinar(g);
      falar(j.nome + " (bot) quer " + alvo + ". Leiam a manchete em voz alta e decidam!");
    }

    if (E.pagosAgora(g).patrocinio) { render(); falar("patrocinio"); }
    await debate(carta, alvo, j);
    await direitoDeResposta(alvo);
    var votos = await votacao(carta, alvo);
    var donoAntes = g.dono[alvo];
    var res = E.resolverNoticia(g, carta, alvo, votos.votos);
    render();
    await revelar(carta, res, votos, donoAntes);
    var ficou = res.conquistas.filter(function (uf) { return g.dono[uf] === j.idx; });
    feito(j.idx, ficou.length
      ? (donoAntes !== null && donoAntes !== j.idx && ficou[0] === alvo ? "Tomou " + alvo + " de " + g.jogadores[donoAntes].nome : "Conquistou " + ficou.join(" e ")) +
        " com " + (carta.tipo === "FAKE" ? "uma FAKE" : "um FATO")
      : carta.tipo === "FAKE" && !res.impulsionou ? "Foi desmentido ao disputar " + alvo : "Disputou " + alvo + " e não levou");
    render();
    return true;
  }

  /* O que a mesa vê: a manchete original quando quem apresenta é bot; senão, só a versão contada. */
  function cartaNaMesa(carta, alvo, j) {
    return (j.bot ? RD.noticiaFrente(carta, { alvo: alvo }) : RD.noticiaContada(carta, { alvo: alvo, quem: j.nome })) + seloDePagos(alvo);
  }

  /* ---------- Novas formas de gastar dinheiro (#52) ---------- */
  /* O que já foi pago nesta notícia, à vista de todos antes do voto. */
  function seloDePagos(alvo) {
    var p = E.pagosAgora(g), itens = [];
    if (p.patrocinio) itens.push('<span class="pago patrocinio">Post patrocinado: +' + p.patrocinio + " ACREDITO</span>");
    if (p.resposta) itens.push('<span class="pago resposta">Direito de resposta de ' + esc(g.jogadores[g.dono[alvo]].nome) + ": +" + p.resposta + " DUVIDO</span>");
    return itens.length ? '<div class="pagos">' + itens.join("") + "</div>" : "";
  }
  function ofertaPatrocinio(j) {
    if (j.dinheiro < R.custoPatrocinio) return "";
    return '<p class="oferta-paga"><b>Quer patrocinar o post?</b> Cada ' + brl(R.custoPatrocinio) + " vira +1 ACREDITO na contagem, até " +
      R.maxPagosPorNoticia + ". A mesa fica sabendo antes de votar e o dinheiro não volta, mesmo que a notícia não cole.</p>";
  }
  /* Botões "+1", "+2" e "sem pagar", até o que o saldo e o limite permitem. O valor de cada botão é quantos votos comprar.
     Não pagar fica por último: é o botão principal e o que recebe o foco, para ninguém gastar sem querer. */
  function botoesDePagos(j, custo, txtNada, txtPagar, cls) {
    var max = Math.min(R.maxPagosPorNoticia, Math.floor(j.dinheiro / custo)), bs = [];
    for (var n = 1; n <= max; n++) bs.push({ txt: txtPagar + " +" + n + " (" + brl(n * custo) + ")", valor: n });
    bs.push({ txt: txtNada, cls: cls, valor: 0 });
    return bs;
  }
  /* Direito de resposta: depois do debate, o dono do estado em disputa pode pagar votos DUVIDO. Decisão pública, na tela de todos. */
  async function direitoDeResposta(alvo) {
    var d = g.dono[alvo];
    if (d === null || d === g.vez || !E.podeResponder(g, d, alvo)) return;
    var dono = g.jogadores[d], n = 0;
    if (dono.bot) {
      while (B.querResponder(g, d, alvo)) { E.responder(g, d, alvo); n++; }
    } else {
      n = await modal({
        titulo: "Direito de resposta",
        html: "<p>" + nomeCor(dono) + ", " + esc(D.ESTADOS[alvo].nome) + " é seu. Quer pagar para responder? Cada " + brl(R.custoResposta) +
          " vira +1 DUVIDO na contagem, até " + R.maxPagosPorNoticia + ". O dinheiro não volta, mesmo que a mesa duvide sem a sua ajuda.</p>" + seloDePagos(alvo),
        botoes: botoesDePagos(dono, R.custoResposta, "Não responder", "Responder", "verde")
      });
      for (var k = 0; k < n; k++) E.responder(g, d, alvo);
    }
    if (!n) return;
    render();
    falar("resposta");
    if (dono.bot) {
      await modal({
        titulo: "Direito de resposta de " + esc(dono.nome),
        html: "<p>" + nomeCor(dono) + " pagou " + brl(n * R.custoResposta) + " para responder em " + alvo + ".</p>" + seloDePagos(alvo),
        botoes: [{ txt: "Continuar", cls: "verde" }]
      });
    }
  }
  /* Financiar checagem: ação do turno. Baixa o termômetro de polarização para a mesa inteira. */
  async function fluxoChecagem(bot) {
    var j = atual(), depois = Math.max(0, g.termometro - R.checagemTermometro);
    if (!bot) {
      var ok = await modal({
        titulo: "Financiar checagem",
        html: "<p>Você paga " + brl(R.custoChecagem) + " e uma agência de checagem desmente os boatos que estão circulando. " +
          "O termômetro de polarização vai de <b>" + g.termometro + "</b> para <b>" + depois + "/" + R.termometroMax + "</b>.</p>" +
          '<p class="dica">Ajuda a mesa inteira, inclusive quem não pagou: se o termômetro estourar, todo mundo perde.</p>',
        botoes: [{ txt: "Cancelar", valor: false }, { txt: "Financiar", cls: "verde", valor: true }]
      });
      if (!ok) return false;
    }
    E.financiarChecagem(g);
    feito(j.idx, "Financiou uma checagem: polarização −" + R.checagemTermometro);
    render();
    falar("checagem");
    if (bot) {
      await modal({
        titulo: esc(j.nome) + " financiou uma checagem",
        html: "<p>" + nomeCor(j) + " pagou " + brl(R.custoChecagem) + ". O termômetro de polarização baixou para <b>" + g.termometro + "/" + R.termometroMax + "</b>.</p>",
        botoes: [{ txt: "Continuar", cls: "verde" }]
      });
    }
    return true;
  }

  function debate(carta, alvo, j) {
    var donoAlvo = g.dono[alvo];
    return modal({
      titulo: "🗣️ Debate: " + esc(j.nome) + " defende a notícia",
      html: '<div style="max-width:420px;margin:0 auto">' + cartaNaMesa(carta, alvo, j) + "</div>" +
        '<p class="centro dica">' + (j.bot
          ? "O bot não fala (ainda 😅). Alguém lê a manchete em voz alta e a mesa discute: é FATO ou FAKE?"
          : "Conte a notícia com as suas palavras e defenda! Mesa: prestem atenção no que é dito e em como é dito. " + (donoAlvo !== null ? esc(g.jogadores[donoAlvo].nome) + " é dono(a) de " + alvo + " e pode rebater." : alvo + " é neutro.")) +
        "</p>" + '<div class="cronometro" id="crono">' + R.tempoDebate + "</div>",
      botoes: [{ txt: "Encerrar debate e votar", cls: "verde grande" }],
      montar: function (el) {
        var t = R.tempoDebate, c = el.querySelector("#crono");
        var it = setInterval(function () {
          if (!document.body.contains(c)) return clearInterval(it);
          t--;
          c.textContent = Math.max(t, 0);
          c.classList.toggle("acabando", t <= 10);
          if (t <= 0) clearInterval(it);
        }, 1000);
      }
    });
  }

  async function votacao(carta, alvo) {
    var votos = {}, espiaram = [];
    var eleitores = E.quemVota(g, g.vez);
    for (var k = 0; k < eleitores.length; k++) {
      var i = eleitores[k], j = g.jogadores[i];
      if (j.bot) {
        var v = B.votar(g, i, carta, alvo);
        votos[i] = v.voto;
        if (v.espiou) espiaram.push(i);
        continue;
      }
      await passarPara(j, "Hora do voto secreto de " + esc(j.nome) + ".");
      votos[i] = await votoHumano(j, carta, alvo, espiaram);
    }
    render();
    return { votos: votos, espiaram: espiaram };
  }

  function votoHumano(j, carta, alvo, espiaram) {
    var podeEspiar = j.papel === "jornalista" && j.dinheiro >= R.custoEspiar;
    return modal({
      titulo: "🗳️ Voto de " + esc(j.nome),
      html: '<div style="max-width:420px;margin:0 auto">' + cartaNaMesa(carta, alvo, atual()) + "</div>" +
        (g.dono[alvo] === j.idx ? '<p class="centro"><b>⚠️ ' + alvo + " é seu!</b> Se a mesa acreditar, você perde o estado.</p>" : "") +
        '<p class="centro dica">Acreditou? Se for FAKE e a maioria acreditar, o termômetro sobe 1; se todos acreditarem, sobe 2. Empate também sobe 1. Se for FATO e você duvidar, paga ' +
        brl(R.multaNegacionismo) + " de multa.</p>" +
        '<div id="espiada"></div>' +
        (podeEspiar ? '<div class="centro"><button class="btn" id="btnEspiar">📰 Jornalista: espiar a fonte (' + brl(R.custoEspiar) + ")</button></div>" : ""),
      botoes: [{ txt: "🤨 Duvido", cls: "fake grande", valor: false }, { txt: "👍 Acredito", cls: "verde grande", valor: true }],
      montar: function (el) {
        var b = el.querySelector("#btnEspiar");
        if (b) b.onclick = function () {
          if (E.espiar(g, j.idx)) {
            espiaram.push(j.idx);
            el.querySelector("#espiada").innerHTML = '<div style="max-width:420px;margin:8px auto;display:grid;gap:8px">' +
              (atual().bot ? "" : RD.noticiaFrente(carta)) + RD.noticiaVerso(carta) + "</div>";
            b.remove();
            render();
          }
        };
      }
    });
  }

  async function revelar(carta, res, votos, donoAntes) {
    var ap = atual();
    var chips = Object.keys(votos.votos).map(function (i) {
      var j = g.jogadores[i];
      return '<span class="voto-chip ' + (votos.votos[i] ? "sim" : "nao") + '">' + esc(j.nome) + ": " +
        (votos.votos[i] ? "acredito" : "duvido") + (votos.espiaram.indexOf(+i) >= 0 ? " 🔎" : "") + "</span>";
    }).join("");
    var linhas = [];
    if (!ap.bot) linhas.push("🗣️ <b>Compare:</b> esta é a manchete que estava na carta. O que " + esc(ap.nome) + " contou foi igual?");
    linhas.push(res.impulsionou
      ? "📈 <b>O algoritmo impulsionou!</b> " + esc(ap.nome) + " conquistou " + res.conquistas.join(" e ") +
        (donoAntes !== null && donoAntes !== ap.idx ? " (tomou de " + esc(g.jogadores[donoAntes].nome) + ")" : "") +
        (res.unanime && res.conquistas.length > 1 ? " — unanimidade viraliza para o vizinho!" : "") + "."
      : "📉 <b>Não engajou.</b> " + res.alvo + " continua como estava.");
    if (carta.tipo === "FAKE" && res.impulsionou) linhas.push("🌡️ Era FAKE e colou: a polarização subiu <b>+" + res.termometro + "</b>" +
      (res.unanime ? " porque todos acreditaram" : "") + ", para <b>" + g.termometro + "/" + R.termometroMax + "</b>.");
    if (res.empate) linhas.push("🌡️ <b>Empate:</b> a mesa rachou e a polarização subiu <b>+" + res.termometro + "</b>, para <b>" +
      g.termometro + "/" + R.termometroMax + "</b>.");
    res.multas.forEach(function (m) {
      linhas.push("💸 " + esc(g.jogadores[m.idx].nome) + " pagou " + brl(m.valor) + " (" + m.motivo + ").");
    });
    res.bonus.forEach(function (b) { linhas.push("🕶️ " + esc(g.jogadores[b.idx].nome) + " (Checadora) ganhou " + brl(b.valor) + "."); });

    if (carta.tipo === "FAKE") falar(res.impulsionou ? (g.termometro >= 7 ? "termoAlto" : "fakeColou") : "fakeCaiu");
    else falar(res.multas.length ? "fatoDuvidado" : "fatoColou");

    // Contestar (#49): só quando quem apresentou é humano e há humanos votantes suficientes para formar maioria
    // (bots não contestam).
    var votantes = E.quemVota(g, ap.idx);
    var humanosVotantes = votantes.filter(function (i) { return !g.jogadores[i].bot; }).length;
    var podeContestar = !ap.bot && humanosVotantes >= Math.floor(votantes.length / 2) + 1;
    // Quando quem apresentou é humano, a mesa precisa ver a manchete original para comparar: frente e verso lado a lado.
    var cartaHtml = ap.bot
      ? '<div class="virar" id="virar" style="max-width:420px;margin:0 auto"><div class="lados">' +
        '<div class="lado">' + RD.noticiaFrente(carta) + '</div><div class="lado tras">' + RD.noticiaVerso(carta) + "</div></div></div>"
      : '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px">' +
        RD.noticiaFrente(carta) + RD.noticiaVerso(carta) + "</div>";
    var escolha = await modal({
      titulo: "🔎 Revelação",
      html: cartaHtml +
        '<p style="margin:12px 0 4px"><b>Placar:</b> ' + res.acredito + " acredito × " + res.duvido + " duvido" +
        (res.extras.length ? ' <span class="dica">(' + res.extras.join("; ") + ")</span>" : "") + "</p>" +
        '<div class="votos">' + chips + "</div>" + "<p>" + linhas.join("<br>") + "</p>",
      botoes: (podeContestar ? [{ txt: "⚖️ Contestar (" + R.tempoContestar + "s)", cls: "fake", valor: "contestar" }] : []).concat([{ txt: "Continuar", cls: "verde grande" }]),
      montar: function (el) {
        setTimeout(function () { var v = el.querySelector("#virar"); if (v) v.classList.add("virada"); }, 700);
        // A mesa tem R.tempoContestar segundos para decidir se contesta; depois o botão é desativado.
        var btn = Array.prototype.filter.call(el.querySelectorAll(".botoes .btn"), function (b) { return /Contestar/.test(b.textContent); })[0];
        if (!btn) return;
        var t = R.tempoContestar;
        var it = setInterval(function () {
          if (!document.body.contains(btn)) return clearInterval(it);
          t--;
          if (t > 0) { btn.textContent = "Contestar (" + t + "s)"; return; }
          clearInterval(it);
          btn.disabled = true;
          btn.textContent = "Tempo de contestar esgotado";
        }, 1000);
      }
    });
    if (escolha === "contestar") await contestacao(res);
  }

  /* Votação aberta da contestação: sem custo, vale com a maioria dos votantes. Bots não contestam. */
  async function contestacao(res) {
    var ap = g.jogadores[res.apresentador];
    var eleitores = E.quemVota(g, res.apresentador);
    var precisa = Math.floor(eleitores.length / 2) + 1;
    var caixa = null;
    var conf = await modal({
      titulo: "⚖️ Contestar a notícia de " + esc(ap.nome),
      html: '<p class="dica">Comparem o que ' + esc(ap.nome) + " contou com a manchete original. Quem acha que trocou o assunto ou distorceu demais marca abaixo. " +
        "O voto é aberto e não custa nada. Vale com a maioria dos votantes: <b>" + precisa + " de " + eleitores.length + "</b>.</p>" +
        '<div style="display:grid;gap:6px;margin:8px 0">' + eleitores.map(function (i) {
          var j = g.jogadores[i];
          return j.bot
            ? '<label class="dica"><input type="checkbox" disabled> ' + esc(j.nome) + " (bot, não contesta)</label>"
            : '<label><input type="checkbox" data-i="' + i + '"> ' + esc(j.nome) + " contesta</label>";
        }).join("") + "</div>" +
        '<p class="dica">Se valer: ' + (res.conquistas.length
          ? esc(ap.nome) + " perde " + res.conquistas.join(" e ") + "."
          : esc(ap.nome) + " paga " + brl(R.multaContestacao) + " de multa.") +
        " Termômetro, multas e bônus não mudam.</p>",
      botoes: [{ txt: "Desistir", valor: null }, { txt: "Confirmar", cls: "verde grande", valor: "ok" }],
      montar: function (el) { caixa = el; }
    });
    if (conf !== "ok") return;
    var n = caixa.querySelectorAll("input[data-i]:checked").length;
    var out = E.contestar(g, res, n);
    render();
    await modal({
      titulo: out.valida ? "⚖️ Contestação aceita" : "⚖️ Contestação rejeitada",
      html: "<p>" + n + " de " + out.total + " contestaram. " + (out.valida
        ? (out.devolvidos.length
          ? esc(ap.nome) + " perdeu " + out.devolvidos.join(" e ") + "."
          : esc(ap.nome) + " pagou " + brl(out.multa) + " de multa.")
        : "Não deu maioria: fica tudo como estava.") + "</p>",
      botoes: [{ txt: "Continuar", cls: "verde grande" }]
    });
  }

  async function fluxoImpacto() {
    var carta = E.comprarImpacto(g);
    var efeitos = E.aplicarImpacto(g, carta);
    feito(g.vez, "Jogou o impacto \u201c" + carta.titulo + "\u201d");
    render();
    falar("impacto");
    await modal({
      titulo: "⚡ " + esc(atual().nome) + " jogou um impacto",
      html: '<div style="max-width:420px;margin:0 auto">' + RD.impacto(carta) + "</div><p>" + efeitos.map(esc).join("<br>") + "</p>",
      botoes: [{ txt: "Continuar", cls: "verde grande" }]
    });
  }

  function avisoEscandalo(j, cartas) {
    return modal({
      titulo: "🛡️ Escândalo no feed!",
      html: '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px">' +
        cartas.map(RD.blindagem).join("") + "</div>" +
        '<p class="centro">' + nomeCor(j) + " guardou " + (cartas.length > 1 ? "as cartas" : "a carta") + " na mão" +
        (j.bot ? "." : " e compra outra notícia. Num turno futuro, use-a para blindar um estado seu.") + "</p>",
      botoes: [{ txt: j.bot ? "Continuar" : "Guardar e ver a notícia", cls: "verde" }]
    });
  }

  async function fluxoBlindagem(botUf) {
    var j = atual(), carta = j.blindagens[0];
    var uf = botUf;
    if (!j.bot) {
      uf = await escolherAlvoHumano(E.estadosBlindaveis(g, g.vez), "🛡️ Qual estado blindar?",
        "Clique num estado seu piscando no mapa ou escolha na lista. A blindagem é para sempre:");
      atualizarMapa();
      if (!uf) return false;
      var depois = g.termometro + R.blindagemTermometro;
      var ok = await modal({
        titulo: "🛡️ Blindar " + esc(D.ESTADOS[uf].nome) + "?",
        html: '<div style="max-width:300px;margin:0 auto">' + RD.blindagem(carta) + "</div>" +
          '<p class="centro">' + uf + " nunca mais poderá ser conquistado. O termômetro de polarização vai de <b>" +
          g.termometro + "</b> para <b>" + depois + "/" + R.termometroMax + "</b>.</p>" +
          (depois >= R.termometroMax ? '<p class="centro" style="color:var(--fake);font-weight:900">⚠️ Isso estoura o termômetro: todo mundo perde!</p>' : ""),
        botoes: [{ txt: "Cancelar", valor: false }, { txt: "Blindar", cls: "verde", valor: true }]
      });
      if (!ok) return false;
    }
    E.usarBlindagem(g, uf);
    feito(j.idx, "Blindou " + uf + " para sempre");
    render();
    falar("blindagem");
    if (j.bot) {
      await modal({
        titulo: "🛡️ " + esc(j.nome) + " blindou " + esc(D.ESTADOS[uf].nome),
        html: '<div style="max-width:300px;margin:0 auto">' + RD.blindagem(carta) + "</div>" +
          '<p class="centro">' + uf + " ficou imune. Polarização: <b>" + g.termometro + "/" + R.termometroMax + "</b>.</p>",
        botoes: [{ txt: "Continuar", cls: "verde" }]
      });
    }
    return true;
  }

  async function fluxoObra(obraId, bot) {
    var o = E.obra(obraId), preco = E.precoObra(g, g.vez, o);
    if (!bot) {
      var ok = await modal({
        titulo: "🏗️ Construir obra " + tipoObra(o),
        html: '<div style="max-width:300px;margin:0 auto">' + RD.obra(o) + "</div>" +
          '<p class="centro">Custo para você: <b>' + brl(preco) + "</b></p>",
        botoes: [{ txt: "Cancelar", valor: false }, { txt: "Construir", cls: "verde", valor: true }]
      });
      if (!ok) return false;
    }
    E.construirObra(g, obraId);
    feito(g.vez, "Construiu obra " + tipoObra(o) + " em " + o.uf);
    render();
    falar(o.tipo === "privada" ? "obraPrivada" : "obra");
    if (bot) {
      await modal({
        titulo: "🏗️ " + esc(atual().nome) + " construiu uma obra " + tipoObra(o),
        html: '<div style="max-width:300px;margin:0 auto">' + RD.obra(o) + "</div>",
        botoes: [{ txt: "Continuar", cls: "verde" }]
      });
    }
    return true;
  }

  /* rj (opcional): leilão de Recuperação Judicial { uf, devedor: dívida de proximaDivida }. O devedor não dá lance,
     o lance abate a dívida e, sem lance, o banco arremata pelo mínimo. Cada pessoa dá no máximo o dinheiro que
     tem; no fim, a conta mostra o lance de cada um, quem venceu, quanto pagou e o que sobrou (#70). */
  function avisoDoLance(o, j, v) {
    var sit = E.situacaoDoLance(g, o, j.idx, v);
    if (sit === "abaixo") return { erro: true, txt: "O mínimo é " + brl(E.lanceMinimo(o)) + ". Deixe 0 para não dar lance." };
    if (sit === "acima") return { erro: true, txt: esc(j.nome) + " tem só " + brl(E.lanceMaximo(g, j.idx)) + "." };
    if (sit === "valido" && E.custoDoLance(g, j.idx, v) !== v) return { erro: false, txt: "Se vencer, paga " + brl(E.custoDoLance(g, j.idx, v)) + " (Político)." };
    return { erro: false, txt: "" };
  }
  async function fluxoLicitacao(obraId, rj) {
    var o = E.obra(obraId), min = E.lanceMinimo(o);
    var lances = {};
    var devedor = rj ? rj.devedor.idx : -1;
    var aptos = E.ativos(g).filter(function (idx) { return idx !== devedor; });
    var hs = humanos().filter(function (j) { return j.idx !== devedor; });
    aptos.forEach(function (idx) { if (g.jogadores[idx].bot) lances[idx] = B.lance(g, idx, o); });
    var pct = Math.round(R.descontoPolitico * 100) + "%";
    var regra = "Lance mínimo <b>" + brl(min) + "</b> (metade de " + brl(o.preco) + "). Ninguém dá lance maior que o dinheiro que tem. " +
      "O Político paga " + pct + " menos do lance que vencer" + (rj ? ", e o banco cobre o desconto." : ". No empate, fica com quem abriu a licitação.");
    var intro = rj
      ? "<p><b>Recuperação Judicial:</b> " + nomeCor(g.jogadores[devedor]) + " deve " + brl(rj.devedor.valor) + " (" + esc(rj.devedor.motivo) +
        ") e não pode pagar. Quem der o maior lance fica com o contrato e a renda da obra. O lance quita a dívida e a sobra volta para o devedor, que não dá lance. Sem lance, o banco arremata pelo mínimo e o contrato é cancelado.</p>"
      : '<p class="dica">Leilão aberto! Quem der o maior lance fica com o contrato e recebe a renda da obra.</p>';
    await modal({
      titulo: rj ? "⚖️ Recuperação Judicial: leilão de " + esc(o.nome) : "🔨 Licitação de obra " + tipoObra(o) + ": " + esc(o.nome),
      html: '<div class="leilao">' + RD.obra(o) + "<div>" + intro + '<p class="dica">' + regra + "</p>" +
        (aptos.some(function (idx) { return g.jogadores[idx].bot; }) ? '<p class="dica">Os bots já deram seus lances em envelope fechado.</p>' : "") +
        hs.map(function (j) {
          var max = E.lanceMaximo(g, j.idx);
          return '<label class="lance"><span>' + esc(j.nome) + " <small>tem " + brl(max) + (j.papel === "politico" ? ", Político" : "") + "</small></span>" +
            '<input type="number" inputmode="numeric" step="50" min="0" max="' + max + '" value="0" data-lance="' + j.idx + '">' +
            '<small class="lance-aviso" data-aviso="' + j.idx + '" aria-live="polite"></small></label>';
        }).join("") + "</div></div>",
      botoes: [{ txt: "Abrir envelopes", cls: "verde grande" }],
      montar: function (el, fechar) {
        var btn = el.querySelector(".botoes .btn");
        var inputs = el.querySelectorAll("[data-lance]");
        function ler(inp) { return Math.max(0, Math.floor(+inp.value || 0)); }
        function conferir() {
          var algumErro = false;
          Array.prototype.forEach.call(inputs, function (inp) {
            var j = g.jogadores[+inp.getAttribute("data-lance")], a = avisoDoLance(o, j, ler(inp));
            var aviso = el.querySelector('[data-aviso="' + j.idx + '"]');
            aviso.innerHTML = a.txt;
            aviso.classList.toggle("erro", a.erro);
            inp.setAttribute("aria-invalid", a.erro ? "true" : "false");
            if (a.erro) algumErro = true;
          });
          btn.disabled = algumErro;
        }
        Array.prototype.forEach.call(inputs, function (inp) { inp.addEventListener("input", conferir); });
        btn.onclick = function () {
          conferir();
          if (btn.disabled) return;
          Array.prototype.forEach.call(inputs, function (inp) { lances[+inp.getAttribute("data-lance")] = ler(inp); });
          fechar();
        };
      }
    });
    if (rj) {
      var r = E.leiloarObra(g, rj.uf, lances);
      feito(devedor, "Teve a obra de " + rj.uf + " leiloada por dívida");
      if (r.vencedor !== null) feito(r.vencedor, "Arrematou a obra de " + rj.uf + " por " + brl(r.custo));
      render();
      await modal({
        titulo: r.vencedor !== null ? "🏆 Contrato leiloado!" : "🏦 O banco arrematou",
        html: P.contaDoLance(g, o, r) + "<p>" + (r.vencedor !== null
          ? "<b>" + esc(g.jogadores[r.vencedor].nome) + "</b> fica com o contrato e a renda de " + o.icone + " " + esc(o.nome) + "."
          : "O contrato foi cancelado e a obra continua no estado, sem renda.") + " " +
          (r.restante ? "" : "<b>Dívida quitada.</b>") + "</p>",
        botoes: [{ txt: "Continuar", cls: "verde" }]
      });
      return;
    }
    var c = E.licitar(g, obraId, lances);
    feito(g.vez, c.vencedor === null ? "Abriu licitação em " + o.uf + " e ninguém deu lance" : c.vencedor === g.vez ? "Ganhou a própria licitação em " + o.uf : "Abriu licitação em " + o.uf);
    if (c.vencedor !== null && c.vencedor !== g.vez) feito(c.vencedor, "Ganhou o contrato de " + o.uf + " por " + brl(c.custo));
    render();
    await modal({
      titulo: c.vencedor !== null ? "🏆 Contrato fechado!" : "🦗 Licitação deserta",
      html: P.contaDoLance(g, o, c) +
        (c.vencedor !== null ? "<p><b>" + esc(g.jogadores[c.vencedor].nome) + "</b> fica com o contrato. " + o.icone + " " + esc(o.nome) + " vai sair do papel (talvez).</p>"
          : "<p>A obra continua só na maquete.</p>"),
      botoes: [{ txt: "Continuar", cls: "verde" }]
    });
  }

  /* ---------- Recuperação Judicial ---------- */
  function escolherObraRJ(d) {
    return modal({
      titulo: "⚖️ Recuperação Judicial",
      html: "<p>" + nomeCor(g.jogadores[d.idx]) + " deve <b>" + brl(d.valor) + "</b> (" + esc(d.motivo) + ") e não tem dinheiro. " +
        "Escolha uma obra sua para leiloar. Se o lance não cobrir a dívida, outra obra vai a leilão.</p>",
      botoes: d.obras.map(function (uf) {
        var o = E.obra(g.obras[uf].id);
        return { txt: o.icone + " " + esc(o.nome) + " (" + uf + ", " + tipoObra(o) + ") · preço " + brl(o.preco), cls: "bloco", valor: uf };
      })
    });
  }

  function escolherEstadosRJ(d) {
    var escolhidos = [];
    return modal({
      titulo: "⚖️ Recuperação Judicial: entregue estados",
      html: "<p>" + nomeCor(g.jogadores[d.idx]) + " deve <b>" + brl(d.valor) + "</b> (" + esc(d.motivo) + ") e não tem obra para leiloar. " +
        "Cada estado entregue abate " + brl(R.valorPorEstadoRecuperacao) + " da dívida e vira neutro. Estados blindados não podem ser entregues.</p>" +
        (d.aEntregar < d.necessarios
          ? "<p><b>Atenção:</b> a dívida pede " + d.necessarios + " estados e só há " + d.aEntregar + " para entregar. Depois disso, se ainda sobrar dívida, o jogador é eliminado.</p>" : "") +
        '<div class="rj-estados">' + d.estados.map(function (uf) {
          return '<button class="btn" data-uf="' + uf + '">' + uf + " · " + esc(D.ESTADOS[uf].nome) + "</button>";
        }).join("") + "</div>" + '<p class="centro" id="rjContagem"></p>',
      botoes: [{ txt: "Entregar", cls: "verde grande", disabled: true }],
      montar: function (el) {
        var confirmar = el.querySelector(".botoes .btn"), contagem = el.querySelector("#rjContagem");
        function atualizar() {
          contagem.textContent = "Escolhidos " + escolhidos.length + " de " + d.aEntregar;
          confirmar.disabled = escolhidos.length !== d.aEntregar;
        }
        Array.prototype.forEach.call(el.querySelectorAll("[data-uf]"), function (b) {
          b.onclick = function () {
            var uf = b.getAttribute("data-uf"), k = escolhidos.indexOf(uf);
            if (k >= 0) { escolhidos.splice(k, 1); b.classList.remove("verde"); }
            else if (escolhidos.length < d.aEntregar) { escolhidos.push(uf); b.classList.add("verde"); }
            atualizar();
          };
        });
        atualizar();
      }
    }).then(function () { return escolhidos; });
  }

  function avisoEliminacao(j, blindados) {
    return modal({
      titulo: "🚪 " + esc(j.nome) + " foi eliminado",
      html: "<p>" + nomeCor(j) + " não conseguiu pagar a dívida nem entregando obras e estados. Agora só observa a partida: não joga, não vota e sai do ranking final.</p>" +
        (blindados.length ? "<p>Os estados blindados (" + blindados.join(", ") + ") voltaram a ser neutros e a blindagem acabou: qualquer um pode conquistá-los.</p>" : ""),
      botoes: [{ txt: "Continuar", cls: "verde" }]
    });
  }

  /* Resolve a fila de dívidas, uma por vez, na ordem da mesa. Devedor humano escolhe; devedor bot usa bots.js. */
  async function resolverDividas() {
    var houve = false;
    for (var d = E.proximaDivida(g); d && !g.fim; d = E.proximaDivida(g)) {
      houve = true;
      var j = g.jogadores[d.idx];
      var blindados = E.estadosDe(g, d.idx).filter(function (uf) { return g.blindados[uf]; });
      if (!j.bot) await passarPara(j, "Você não tem dinheiro para pagar tudo: a Recuperação Judicial decide o que fazer com a dívida.");
      if (d.etapa === "obra") {
        var uf = j.bot ? B.obraParaLeiloar(g, d.idx, d.obras) : await escolherObraRJ(d);
        await fluxoLicitacao(g.obras[uf].id, { uf: uf, devedor: d });
      } else if (d.etapa === "estado") {
        var ufs;
        if (j.bot) {
          ufs = B.estadosParaEntregar(g, d.idx, d.estados, d.aEntregar);
          await modal({
            titulo: "⚖️ Recuperação Judicial: " + esc(j.nome),
            html: "<p>" + nomeCor(j) + " deve " + brl(d.valor) + " (" + esc(d.motivo) + "), não tem obras e entrega " + ufs.join(", ") + ". Os estados viram neutros.</p>",
            botoes: [{ txt: "Continuar", cls: "verde" }]
          });
        } else ufs = await escolherEstadosRJ(d);
        var res = E.entregarEstados(g, ufs);
        feito(j.idx, res.eliminado ? "Eliminado por dívida" : "Entregou " + ufs.join(", ") + " por dívida");
        render();
        if (res.eliminado) await avisoEliminacao(j, blindados);
      } else {
        E.eliminarDevedor(g);
        feito(j.idx, "Eliminado por dívida");
        render();
        await avisoEliminacao(j, blindados);
      }
    }
    return houve;
  }

  /* ---------- Turno do bot ---------- */
  async function turnoBot() {
    var j = atual();
    painel("<h2>🤖 Vez de " + nomeCor(j) + '</h2><p class="dica">O bot está pensando…</p>');
    anunciarRenda();
    await sleep(900);
    var a = B.escolherAcao(g, g.vez);
    if (a.acao === "noticia") await fluxoNoticia(B.escolherAlvo(g, g.vez));
    else if (a.acao === "impacto") await fluxoImpacto();
    else if (a.acao === "blindagem") await fluxoBlindagem(a.uf);
    else if (a.acao === "checagem") await fluxoChecagem(true);
    else if (a.acao === "obra") await fluxoObra(a.obra, true);
    else if (a.acao === "licitacao") await fluxoLicitacao(a.obra);
    await fimDaAcao();
  }

  /* ---------- Fim de ação / turno ---------- */
  async function fimDaAcao() {
    var houveRJ = await resolverDividas();
    // o aparelho passou pelos devedores: volta para quem joga antes de passar a vez
    if (houveRJ && !g.fim && !atual().eliminado) await passarPara(atual(), "Sua jogada terminou: confira o resultado e passe a vez.");
    E.encerrarTurno(g);
    render();
    if (g.fim) return telaFinal();
    proximoTurno();
  }

  async function proximoTurno() {
    vistaPrivada = false;
    render();
    var j = atual();
    if (j.bot) return turnoBot();
    if (humanos().length > 1) {
      painel("<h2>Vez de " + nomeCor(j) + "</h2>");
      await passarPara(j, "É a sua vez de jogar.");
    }
    painelHumano();
    anunciarRenda();
  }

  function telaFinal() {
    var f = g.fim, s = g.stats;
    var titulo = f.tipo === "termometro" ? "🔥 O Brasil polarizou. Todo mundo perdeu!"
      : f.tipo === "objetivo" ? "🏆 " + esc(g.jogadores[f.vencedor].nome) + " cumpriu o objetivo secreto!"
      : f.tipo === "ultimo" ? "🏆 " + esc(g.jogadores[f.vencedor].nome) + " é o último jogador ativo e venceu!"
      : "⏱️ Fim das rodadas: " + esc(g.jogadores[f.vencedor].nome) + " venceu com mais estados!";
    var totalFakes = s.fakesAcreditadas + s.fakesDesmentidas;
    painel('<h2>Fim de jogo</h2><div class="acoes"><button class="btn verde bloco" onclick="location.reload()">🔄 Nova partida</button></div>');
    $("fala").textContent = s.fakesAcreditadas
      ? "Viu como é fácil? " + s.fakesAcreditadas + " fake(s) colaram só porque eram convincentes."
      : "Ninguém caiu em fake. Vocês são bons mesmo… ou tiveram sorte?";
    var linhasHist = s.historico.map(function (h) {
      return "<tr><td>" + esc(h.carta.manchete) + "</td><td><b style='color:" + (h.carta.tipo === "FAKE" ? "var(--fake)" : "var(--fato)") + "'>" +
        h.carta.tipo + "</b></td><td>" + (h.impulsionou ? "acreditou" : "duvidou") + "</td><td>" +
        (h.carta.fonte_url ? '<a href="' + esc(h.carta.fonte_url) + '" target="_blank" rel="noopener">' + esc(h.carta.fonte_nome) + "</a>" : esc(h.carta.fonte_nome || "")) +
        "</td></tr>";
    }).join("");
    /* #67: a tabela de notícias vem primeiro, numa aba própria. Só o painel da aba rola;
       título, abas e botões ficam fixos, e o modal final não usa o efeito de vidro. */
    return modal({
      titulo: titulo,
      classe: "modal-final",
      html: '<p class="dica" style="margin:0 0 8px">O algoritmo do jogo só olhava a votação: quem convencia mais, conquistava, fosse verdade ou não. É assim que bolhas e fake news se alimentam.</p>' +
        '<div class="abas" role="tablist">' +
        '<button class="aba ativa" role="tab" aria-selected="true" data-aba="hist">🗞️ Tudo o que circulou (' + s.historico.length + ")</button>" +
        '<button class="aba" role="tab" aria-selected="false" data-aba="placar">📊 Placar da manipulação</button></div>' +
        '<div class="aba-painel" data-painel="hist" role="tabpanel">' +
        (s.historico.length
          ? '<table class="hist"><thead><tr><th>Notícia</th><th>Era</th><th>Mesa</th><th>Fonte</th></tr></thead><tbody>' + linhasHist + "</tbody></table>"
          : '<p class="dica">Nenhuma notícia foi apresentada nesta partida.</p>') +
        "</div>" +
        '<div class="aba-painel" data-painel="placar" role="tabpanel" hidden>' +
        '<div class="placar">' +
        "<div><b>" + s.fakesAcreditadas + "</b>fakes acreditadas" + (totalFakes ? " de " + totalFakes : "") + "</div>" +
        "<div><b>" + s.fakesDesmentidas + "</b>fakes desmentidas</div>" +
        "<div><b>" + s.fatosDuvidados + "</b>votos duvidando de FATO</div>" +
        "<div><b>" + s.blindagens + "</b>estados blindados</div>" +
        "<div><b>" + (s.patrocinios || 0) + "</b>votos comprados com post patrocinado</div>" +
        "<div><b>" + (s.respostas || 0) + "</b>votos comprados com direito de resposta</div>" +
        "<div><b>" + (s.checagens || 0) + "</b>checagens financiadas</div>" +
        "<div><b>" + s.recuperacoes + "</b>Recuperações Judiciais</div>" +
        "<div><b>" + s.estadosPerdidos + "</b>estados entregues à dívida</div>" +
        "<div><b>" + s.eliminacoes + "</b>jogadores eliminados</div>" +
        "<div><b>" + g.termometro + "/" + R.termometroMax + "</b>polarização final</div></div></div>",
      botoes: [{ txt: "Ver o mapa", valor: "mapa" }, { txt: "🔄 Nova partida", cls: "verde grande", valor: "nova" }],
      montar: function (el) {
        var abas = el.querySelectorAll("[data-aba]");
        Array.prototype.forEach.call(abas, function (b) {
          b.onclick = function () {
            Array.prototype.forEach.call(abas, function (x) {
              var ativa = x === b;
              x.classList.toggle("ativa", ativa);
              x.setAttribute("aria-selected", ativa ? "true" : "false");
              el.querySelector('[data-painel="' + x.getAttribute("data-aba") + '"]').hidden = !ativa;
            });
          };
        });
      }
    }).then(function (v) { if (v === "nova") location.reload(); });
  }

  /* ---------- Setup ---------- */
  var NOMES_BOT = ["Capivara", "Lobo-guará", "Mico-leão", "Tucano", "Jabuti", "Tamanduá"];
  function setup() {
    var assentos = [
      { nome: "Jogador 1", bot: false },
      { nome: NOMES_BOT[0], bot: true },
      { nome: NOMES_BOT[1], bot: true },
      { nome: NOMES_BOT[2], bot: true }
    ];
    function linhas() {
      return assentos.map(function (a, i) {
        return '<div class="assento"><span class="cor" style="background:' + D.CORES[i].hex + '"></span>' +
          '<input aria-label="Nome do jogador ' + (i + 1) + '" data-nome="' + i + '" value="' + esc(a.nome) + '">' +
          '<select aria-label="Tipo do jogador ' + (i + 1) + '" data-bot="' + i + '"><option value="0"' + (a.bot ? "" : " selected") + '>Pessoa</option>' +
          '<option value="1"' + (a.bot ? " selected" : "") + ">Bot</option></select>" +
          '<button class="btn" data-rem="' + i + '" title="Remover"' + (assentos.length <= 3 ? " disabled" : "") + ">✕</button></div>";
      }).join("");
    }
    return modal({
      titulo: "Nova partida",
      html: '<div style="display:flex;gap:14px;align-items:center;margin-bottom:10px"><span style="width:90px;flex:none">' + A.caramelo + "</span>" +
        "<p style='margin:0'>Cada jogador recebe um <b>papel</b>, um <b>objetivo secreto</b>, " + brl(R.dinheiroInicial) + " e 3 estados. " +
        "Para conquistar território, você não rola dados: <b>apresenta uma notícia e convence a mesa</b>. " +
        "O algoritmo impulsiona o que a maioria acredita, seja FATO ou FAKE.</p></div>" +
        '<div class="assentos" id="assentos">' + linhas() + "</div>" +
        '<div style="margin-top:10px"><button class="btn" id="addAssento">＋ Adicionar jogador</button></div>' +
        '<p class="dica">3 a 6 jogadores. Pessoas jogam passando o aparelho; bots completam a mesa. Precisa de pelo menos 1 pessoa.</p>' +
        '<p id="avisoSetup" role="alert" style="color:var(--fake);font-weight:800;margin:0"></p>',
      botoes: [{ txt: "Começar!", cls: "verde grande" }],
      montar: function (el, fechar) {
        function ler() {
          Array.prototype.forEach.call(el.querySelectorAll("[data-nome]"), function (inp) { assentos[+inp.getAttribute("data-nome")].nome = inp.value.trim(); });
          Array.prototype.forEach.call(el.querySelectorAll("[data-bot]"), function (s) { assentos[+s.getAttribute("data-bot")].bot = s.value === "1"; });
        }
        function redesenhar() {
          el.querySelector("#assentos").innerHTML = semEmoji(linhas());
          el.querySelector("#addAssento").disabled = assentos.length >= 6;
          Array.prototype.forEach.call(el.querySelectorAll("[data-rem]"), function (b) {
            b.onclick = function () { ler(); assentos.splice(+b.getAttribute("data-rem"), 1); redesenhar(); };
          });
        }
        el.querySelector("#addAssento").onclick = function () {
          ler();
          if (assentos.length < 6) assentos.push({ nome: NOMES_BOT[assentos.length] || "Bot", bot: true });
          redesenhar();
        };
        el.querySelector(".botoes .btn").onclick = function () {
          ler();
          if (!assentos.some(function (a) { return !a.bot; })) { el.querySelector("#avisoSetup").textContent = "Coloque pelo menos uma pessoa na mesa."; return; }
          assentos.forEach(function (a, i) { if (!a.nome) a.nome = "Jogador " + (i + 1); });
          fechar(assentos);
        };
        redesenhar();
      }
    });
  }

  async function revelarPapeis() {
    for (var k = 0; k < g.jogadores.length; k++) {
      var j = g.jogadores[k];
      if (j.bot) continue;
      await passarPara(j, "Você vai ver seu papel e seu objetivo secreto.");
      await modal({
        titulo: "Suas cartas, " + esc(j.nome),
        html: '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px">' +
          RD.papel(E.papel(j.papel)) + RD.objetivo(E.objetivo(j.objetivo)) + "</div>" +
          '<p class="dica centro">O papel é público. O objetivo é segredo: ele fica no seu painel, que só aparece na sua vez.</p>',
        botoes: [{ txt: "Entendi, esconder", cls: "verde" }]
      });
    }
  }

  async function iniciar() {
    $("logoTopo").innerHTML = A.caramelo;
    $("logoNarrador").innerHTML = A.caramelo;
    ligarBolha();
    var assentos = await setup();
    g = E.novoJogo({ jogadores: assentos, noticias: window.ZB_NOTICIAS, impactos: window.ZB_IMPACTOS, blindagens: window.ZB_BLINDAGENS });
    montarMapa();
    render();
    posicionarSobreMapa();
    await revelarPapeis();
    falar("Começou! Lembrem: o algoritmo não checa nada, só conta votos.");
    proximoTurno();
  }

  iniciar();
})();

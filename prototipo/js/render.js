/* Zé Bolhinha — desenho das cartas (usado no jogo e na página de impressão). */
(function (root) {
  var D = root.ZB_DATA, A = root.ZB_ART;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function brl(v) { return "R$ " + Number(v).toLocaleString("pt-BR"); }

  function noticiaFrente(c, opts) {
    opts = opts || {};
    return '<div class="carta noticia">' +
      '<div class="cab"><span>NOTÍCIA</span><span>' + (c.reencaminhada ? "COMPARTILHADA" : "FATO OU FAKE?") + '</span></div>' +
      '<div class="corpo">' +
      '<div class="zap"><div class="encaminhada">COMPARTILHADA COM FREQUÊNCIA</div>' +
      '<div class="manchete">' + esc(c.manchete) + '</div><div class="hora">' + (c.ano ? esc(c.ano) + " · " : "") + '✓✓</div></div>' +
      (opts.alvo ? '<div class="alvo-txt">Estado em disputa: ' + esc(D.ESTADOS[opts.alvo].nome) + " (" + opts.alvo + ")</div>" : "") +
      '</div></div>';
  }

  /* Notícia contada com as palavras de quem apresenta: a mesa não vê a manchete original até a checagem. */
  function noticiaContada(c, opts) {
    opts = opts || {};
    return '<div class="carta noticia">' +
      '<div class="cab"><span>📰 NOTÍCIA</span><span>' + (c.reencaminhada ? "🔁 REENCAMINHADA" : "FATO OU FAKE?") + '</span></div>' +
      '<div class="corpo">' +
      '<div class="zap"><div class="encaminhada">↪︎ Encaminhada com frequência</div>' +
      '<div class="manchete">🗣️ ' + (opts.quem ? esc(opts.quem) + " está contando a notícia" : "Notícia contada") + ' do seu jeito</div>' +
      '<div class="hora">A manchete original só aparece na checagem · ✓✓</div></div>' +
      (opts.alvo ? '<div class="alvo-txt">🎯 Alvo: ' + esc(D.ESTADOS[opts.alvo].nome) + " (" + opts.alvo + ")</div>" : "") +
      '</div></div>';
  }

  function noticiaVerso(c) {
    return '<div class="carta noticia verso">' +
      '<div class="cab"><span>CHECAGEM</span><span>' + (c.ano ? esc(c.ano) : "") + '</span></div>' +
      '<div class="corpo">' +
      '<div><span class="carimbo ' + c.tipo + '">' + c.tipo + '</span></div>' +
      (c.inventada ? '<div class="selo-inventada">boato criado para o jogo</div>' : "") +
      '<div class="explica">' + esc(c.explicacao) + '</div>' +
      '<div class="fonte">Fonte: ' + (c.fonte_url
        ? '<a href="' + esc(c.fonte_url) + '" target="_blank" rel="noopener">' + esc(c.fonte_nome || c.fonte_url) + "</a>"
        : esc(c.fonte_nome)) + '</div>' +
      '</div></div>';
  }

  function impacto(c) {
    return '<div class="carta impacto">' +
      '<div class="cab"><span>IMPACTO</span><span>' + (c.ano ? esc(c.ano) : "") + '</span></div>' +
      '<div class="corpo">' +
      '<div style="font-weight:900;font-size:18px;line-height:1.2">' + esc(c.titulo) + '</div>' +
      '<div style="font-size:14px">' + esc(c.explicacao) + '</div>' +
      '<div style="background:var(--amarelo);border:2px solid var(--borda);border-radius:10px;padding:6px 10px;font-weight:900">' +
      esc(c.efeitoTexto) + '</div>' +
      '<div class="fonte" style="font-size:12px;color:var(--tinta-suave)">Fato real · Fonte: ' +
      (c.fonte_url ? '<a href="' + esc(c.fonte_url) + '" target="_blank" rel="noopener">' + esc(c.fonte_nome) + "</a>" : esc(c.fonte_nome)) +
      '</div></div></div>';
  }

  /* Carta de escândalo (blindagem). Vai misturada ao baralho de notícias. */
  function blindagem(c) {
    return '<div class="carta blindagem">' +
      '<div class="cab"><span>ESCÂNDALO</span><span>BLINDAGEM</span></div>' +
      '<div class="corpo">' +
      '<div class="simbolo">' + esc(c.simbolo) + '</div>' +
      '<div style="font-weight:900;font-size:18px;line-height:1.2">' + esc(c.titulo) + '</div>' +
      '<div style="font-size:13px">' + esc(c.texto) + '</div>' +
      '<div class="efeito">Ao usar: polarização +' + D.REGRAS.blindagemTermometro + '</div>' +
      '</div></div>';
  }
  function blindagemVerso(c) {
    return '<div class="carta blindagem verso">' +
      '<div class="cab"><span>ESCÂNDALO</span><span>GUARDE NA MÃO</span></div>' +
      '<div class="corpo">' +
      '<div class="simbolo">BLINDAGEM</div>' +
      '<div style="font-size:13px;text-align:left">' +
      '<b>Tirou esta carta?</b> Guarde na mão e compre outra notícia.<br>' +
      '<b>Num turno seu,</b> use-a como ação: escolha um estado seu. Ele fica blindado até o fim do jogo, ' +
      'ninguém pode conquistá-lo e a blindagem não pode ser derrubada.<br>' +
      '<b>Preço coletivo:</b> o termômetro de polarização sobe ' + D.REGRAS.blindagemTermometro + '.</div>' +
      '</div></div>';
  }

  function papel(p) {
    return '<div class="carta papel">' +
      '<div class="cab"><span>PAPEL</span><span>PÚBLICO</span></div>' +
      '<div class="corpo" style="align-items:center;text-align:center">' +
      '<div style="font-size:40px;line-height:1">' + A.ICONES_PAPEL[p.id].replace("ic-oculos", "ic-oculos grande") + '</div>' +
      '<div style="font-family:var(--display);font-size:22px">' + esc(p.nome) + '</div>' +
      '<div style="font-size:14px">' + esc(p.poder) + '</div>' +
      '</div></div>';
  }

  function objetivo(o) {
    return '<div class="carta objetivo">' +
      '<div class="cab"><span>OBJETIVO SECRETO</span><span>NÃO MOSTRE</span></div>' +
      '<div class="corpo" style="align-items:center;justify-content:center;text-align:center">' +
      '<div style="font-size:12px;letter-spacing:.15em;text-transform:uppercase;color:var(--tinta-suave)">Condição de vitória</div>' +
      '<div style="font-weight:900;font-size:19px;line-height:1.25">' + esc(o.texto) + '</div>' +
      '<div style="font-size:12px;color:var(--tinta-suave)">Cumpriu? Mostre a carta e vença a partida.</div>' +
      '</div></div>';
  }

  function obra(o) {
    var privada = o.tipo === "privada";
    return '<div class="carta obra' + (privada ? " privada" : "") + '">' +
      '<div class="cab"><span>' + (privada ? "INVESTIMENTO PRIVADO" : "OBRA PÚBLICA") + '</span><span>' + o.uf + '</span></div>' +
      '<div class="corpo" style="text-align:center;align-items:center">' +
      '<div class="obra-selo">CONTRATO</div>' +
      '<div style="font-weight:900;font-size:17px;line-height:1.2">' + esc(o.nome) + '</div>' +
      '<div class="obra-descricao">' + esc(o.descricao || "Descrição não disponível.") + '</div>' +
      '<div style="font-size:13px">' + esc(D.ESTADOS[o.uf].nome) + '</div>' +
      '<div style="font-family:var(--display);font-size:20px">' + brl(o.preco) + '</div>' +
      '<div class="obra-efeito"><b>Rende:</b> R$ 100 por turno ao dono do contrato.<br>' +
      '<b>Defesa:</b> ' + (privada ? "não defende o estado; não conta como obra pública." : "+1 voto DUVIDO; conta para o objetivo de obras públicas.") + '</div>' +
      '<div class="obra-licitacao">Lance mínimo: ' + brl(Math.round(o.preco * D.REGRAS.lanceMinimoLicitacao / 100) * 100) + '</div>' +
      '</div></div>';
  }

  root.ZB_RENDER = { esc: esc, brl: brl, noticiaFrente: noticiaFrente, noticiaVerso: noticiaVerso,
    noticiaContada: noticiaContada, impacto: impacto, blindagem: blindagem, blindagemVerso: blindagemVerso,
    papel: papel, objetivo: objetivo, obra: obra };
})(typeof window !== "undefined" ? window : globalThis);

/* Zé Bolhinha — vidro líquido (#54).
   Todo elemento .vidro, .caixa, .modal e .topo já é um vidro fosco pelo CSS (desfoque + brilho nas bordas).
   Aqui entra a refração das bordas, à moda do Liquid Glass da Apple: para cada painel, um mapa de deslocamento
   do tamanho dele empurra o que está atrás para dentro perto da borda, como uma lente.
   Só o Chrome e o Edge aplicam filtro SVG em backdrop-filter; nos outros navegadores o vidro continua fosco.
   Sem dependências: funciona abrindo o arquivo direto, sem servidor. */
(function () {
  var marcas = (navigator.userAgentData && navigator.userAgentData.brands) || [];
  var chromium = marcas.some(function (m) { return /Chromium/i.test(m.brand); });
  var reduzir = window.matchMedia && window.matchMedia("(prefers-reduced-transparency: reduce)").matches;
  if (!chromium || reduzir || !(window.CSS && CSS.supports("backdrop-filter", "blur(1px)"))) return;
  document.documentElement.classList.add("vidro-liquido");

  var NS = "http://www.w3.org/2000/svg";
  var svg = document.createElementNS(NS, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
  var defs = document.createElementNS(NS, "defs");
  svg.appendChild(defs);
  document.body.appendChild(svg);

  var SELETOR = ".vidro, .caixa, .modal, .topo"; // tudo o que é vidro na tela (ver css/style.css)
  var seq = 0;
  var estado = new WeakMap(); // el -> { id, filtro, imagem, deslocamento, chave }

  /* Mapa de deslocamento de um retângulo arredondado w×h, raio r: dentro da faixa "borda", o vermelho e o verde
     apontam para o centro (o pixel mostra o que está mais para dentro); no miolo, 128/128 (sem deslocamento). */
  function mapa(w, h, r, borda) {
    var c = document.createElement("canvas");
    c.width = w; c.height = h;
    var ctx = c.getContext("2d"), img = ctx.createImageData(w, h), px = img.data;
    var hx = w / 2, hy = h / 2, ix = hx - r, iy = hy - r;
    for (var y = 0; y < h; y++) {
      var py = y + 0.5 - hy, ay = Math.abs(py), qy = ay - iy;
      for (var x = 0; x < w; x++) {
        var px0 = x + 0.5 - hx, ax = Math.abs(px0), qx = ax - ix;
        var nx = 0, ny = 0, dist;
        if (qx > 0 && qy > 0) {
          var len = Math.sqrt(qx * qx + qy * qy);
          dist = r - len;
          nx = qx / len; ny = qy / len;
        } else if (qx > qy) { dist = r - qx; nx = 1; } else { dist = r - qy; ny = 1; }
        var k = (y * w + x) * 4, f = 0;
        if (dist < borda && dist > -1) { var t = 1 - Math.max(0, dist) / borda; f = t * t; }
        // a normal aponta para fora; o deslocamento puxa de dentro
        px[k] = 128 - Math.round((px0 < 0 ? -nx : nx) * f * 127);
        px[k + 1] = 128 - Math.round((py < 0 ? -ny : ny) * f * 127);
        px[k + 2] = 128;
        px[k + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c.toDataURL();
  }

  function aplicar(el) {
    var w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
    if (w < 8 || h < 8) return;
    var raio = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2);
    var forte = el.classList.contains("vidro-forte");
    var borda = Math.min(forte ? 34 : 22, w / 3, h / 3);
    var chave = w + "x" + h + "r" + raio + (forte ? "f" : "");
    var s = estado.get(el);
    if (s && s.chave === chave) return;
    if (!s) {
      var id = "vidro-" + (++seq);
      var filtro = document.createElementNS(NS, "filter");
      filtro.setAttribute("id", id);
      filtro.setAttribute("filterUnits", "userSpaceOnUse");
      filtro.setAttribute("primitiveUnits", "userSpaceOnUse");
      filtro.setAttribute("color-interpolation-filters", "sRGB");
      var imagem = document.createElementNS(NS, "feImage");
      imagem.setAttribute("result", "mapa");
      imagem.setAttribute("preserveAspectRatio", "none");
      var desl = document.createElementNS(NS, "feDisplacementMap");
      desl.setAttribute("in", "SourceGraphic");
      desl.setAttribute("in2", "mapa");
      desl.setAttribute("xChannelSelector", "R");
      desl.setAttribute("yChannelSelector", "G");
      filtro.appendChild(imagem);
      filtro.appendChild(desl);
      defs.appendChild(filtro);
      s = { id: id, filtro: filtro, imagem: imagem, deslocamento: desl };
      estado.set(el, s);
    }
    s.chave = chave;
    ["x", "y"].forEach(function (a) { s.filtro.setAttribute(a, "0"); s.imagem.setAttribute(a, "0"); });
    s.filtro.setAttribute("width", w); s.filtro.setAttribute("height", h);
    s.imagem.setAttribute("width", w); s.imagem.setAttribute("height", h);
    s.imagem.setAttribute("href", mapa(w, h, raio, borda));
    s.deslocamento.setAttribute("scale", forte ? 70 : 44);
    el.style.setProperty("--refracao", "url(#" + s.id + ")");
    el.setAttribute("data-refracao", "");
  }

  var pendentes = new Set(), agendado = false;
  function agendar(el) {
    pendentes.add(el);
    if (agendado) return;
    agendado = true;
    requestAnimationFrame(function () {
      agendado = false;
      pendentes.forEach(function (e) { if (e.isConnected) aplicar(e); });
      pendentes.clear();
    });
  }
  var ro = new ResizeObserver(function (entradas) { entradas.forEach(function (e) { agendar(e.target); }); });
  function observar(raiz) {
    if (raiz.nodeType !== 1) return;
    if (raiz.matches(SELETOR)) ro.observe(raiz);
    Array.prototype.forEach.call(raiz.querySelectorAll(SELETOR), function (el) { ro.observe(el); });
  }
  /* Janelas abrem e fecham o tempo todo: quando um vidro sai da página, o filtro dele sai junto. */
  function esquecer(raiz) {
    if (raiz.nodeType !== 1 || raiz.isConnected) return;
    var els = raiz.matches(SELETOR) ? [raiz] : [];
    Array.prototype.push.apply(els, raiz.querySelectorAll(SELETOR));
    els.forEach(function (el) {
      ro.unobserve(el);
      var s = estado.get(el);
      if (s) { s.filtro.remove(); estado.delete(el); }
    });
  }
  observar(document.body);
  new MutationObserver(function (mudancas) {
    mudancas.forEach(function (m) {
      Array.prototype.forEach.call(m.addedNodes, observar);
      Array.prototype.forEach.call(m.removedNodes, esquecer);
      if (m.type === "attributes" && m.target.matches(SELETOR)) ro.observe(m.target);
    });
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
})();

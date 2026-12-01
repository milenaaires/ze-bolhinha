/* Zé Bolhinha — ilustrações em SVG (desenhadas para o protótipo, sem imagens de terceiros). */
(function (root) {
  // Zé Bolhinha: vira-lata caramelo dentro de uma bolha
  var caramelo =
    '<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Zé Bolhinha, o vira-lata caramelo dentro de uma bolha">' +
    '<defs><radialGradient id="zbBolha" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#ffffff" stop-opacity=".95"/>' +
    '<stop offset=".55" stop-color="#bfe7ff" stop-opacity=".55"/><stop offset="1" stop-color="#6fc3f0" stop-opacity=".8"/></radialGradient></defs>' +
    '<circle cx="60" cy="60" r="56" fill="url(#zbBolha)" stroke="#3aa0d8" stroke-width="3"/>' +
    // orelhas
    '<path d="M30 40 L24 12 L48 30 Z" fill="#a8652a"/><path d="M90 40 L96 12 L72 30 Z" fill="#a8652a"/>' +
    '<path d="M32 36 L28 19 L43 31 Z" fill="#e7a868"/><path d="M88 36 L92 19 L77 31 Z" fill="#e7a868"/>' +
    // cabeça
    '<ellipse cx="60" cy="58" rx="33" ry="30" fill="#d18b45"/>' +
    '<path d="M60 30 C52 40 52 52 60 56 C68 52 68 40 60 30 Z" fill="#f3d2a5"/>' +
    // focinho
    '<ellipse cx="60" cy="72" rx="20" ry="15" fill="#f3d2a5"/>' +
    '<ellipse cx="60" cy="64" rx="7" ry="5" fill="#2a1a10"/>' +
    '<path d="M60 69 V75 M60 75 C56 80 50 79 48 76 M60 75 C64 80 70 79 72 76" stroke="#2a1a10" stroke-width="2" fill="none" stroke-linecap="round"/>' +
    '<path d="M55 79 C55 88 65 88 65 79 Z" fill="#e8577a"/>' +
    // olhos
    '<circle cx="46" cy="52" r="5" fill="#2a1a10"/><circle cx="74" cy="52" r="5" fill="#2a1a10"/>' +
    '<circle cx="47.5" cy="50.5" r="1.6" fill="#fff"/><circle cx="75.5" cy="50.5" r="1.6" fill="#fff"/>' +
    // brilho da bolha
    '<path d="M28 32 C34 22 44 17 54 16" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".85"/>' +
    '</svg>';

  // Lobo-guará estilizado para a nota de R$ 200
  var loboGuara =
    '<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
    '<path d="M16 8 L28 30 L22 34 Z" fill="#7a4a1e"/><path d="M64 8 L52 30 L58 34 Z" fill="#7a4a1e"/>' +
    '<path d="M22 30 C22 20 58 20 58 30 L54 52 C50 62 30 62 26 52 Z" fill="#b8642b"/>' +
    '<path d="M32 50 C34 66 46 66 48 50 Z" fill="#f2e3c9"/>' +
    '<ellipse cx="40" cy="60" rx="5" ry="3.5" fill="#2a1a10"/>' +
    '<circle cx="32" cy="38" r="3" fill="#2a1a10"/><circle cx="48" cy="38" r="3" fill="#2a1a10"/>' +
    '<path d="M26 58 C22 66 24 74 30 78 L50 78 C56 74 58 66 54 58" fill="#2a1a10" opacity=".85"/>' +
    '</svg>';

  function nota200(compacta) {
    return '<div class="nota200' + (compacta ? " compacta" : "") + '">' +
      '<div class="nota200-lobo">' + loboGuara + '</div>' +
      '<div class="nota200-txt"><span class="nota200-valor">200</span><span class="nota200-banco">BANCO DA BOLHA</span>' +
      (compacta ? "" : '<span class="nota200-aviso">dinheiro de mentirinha · vale só no jogo</span>') + '</div></div>';
  }

  // Óculos estilo "diva" para a Checadora
  var oculos =
    '<svg viewBox="0 0 100 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
    '<path d="M4 10 C4 4 44 4 44 10 C44 26 36 34 24 34 C12 34 4 26 4 10 Z" fill="#e0457b" stroke="#2a1a10" stroke-width="3"/>' +
    '<path d="M56 10 C56 4 96 4 96 10 C96 26 88 34 76 34 C64 34 56 26 56 10 Z" fill="#e0457b" stroke="#2a1a10" stroke-width="3"/>' +
    '<path d="M44 12 C48 8 52 8 56 12" stroke="#2a1a10" stroke-width="3" fill="none"/>' +
    '<path d="M12 12 L20 12" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>' +
    '<path d="M64 12 L72 12" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>' +
    '</svg>';

  var ICONES_PAPEL = {
    influencer: '<span class="ic-emoji">📱</span>',
    politico: '<span class="ic-emoji">🎤</span>',
    jornalista: '<span class="ic-emoji">📰</span>',
    empresario: '<span class="ic-emoji">💼</span>',
    tiodozap: '<span class="ic-emoji">👴</span>',
    checadora: '<span class="ic-oculos">' + oculos + '</span>'
  };

  root.ZB_ART = { caramelo: caramelo, loboGuara: loboGuara, nota200: nota200, oculos: oculos, ICONES_PAPEL: ICONES_PAPEL };
})(typeof window !== "undefined" ? window : globalThis);

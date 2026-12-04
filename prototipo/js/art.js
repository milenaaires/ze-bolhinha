/* Zé Bolhinha — ilustrações em SVG (desenhadas para o protótipo, sem imagens de terceiros). */
(function (root) {
  // Marca vetorial original: o vira-lata caramelo em um selo editorial.
  var caramelo =
    '<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Marca do jogo Zé Bolhinha: retrato vetorial de um vira-lata caramelo">' +
    '<circle cx="60" cy="60" r="55" fill="#e9e5dc" stroke="#d0ad62" stroke-width="3"/>' +
    '<path d="M31 42 C27 31 20 13 29 11 C39 9 45 23 48 32 C56 28 65 28 73 32 C76 23 82 9 92 11 C101 13 94 31 89 42 C96 55 93 75 81 87 C69 98 50 97 38 87 C26 77 24 55 31 42 Z" fill="#b57b45" stroke="#433c32" stroke-width="2.5" stroke-linejoin="round"/>' +
    '<path d="M59 34 C54 42 54 52 60 57 C66 52 66 42 61 34 Z" fill="#e9d8bb"/>' +
    '<ellipse cx="60" cy="68" rx="22" ry="16" fill="#e9d8bb" stroke="#433c32" stroke-width="1.8"/>' +
    '<ellipse cx="60" cy="61" rx="7" ry="5" fill="#433c32"/>' +
    '<circle cx="45" cy="52" r="3.4" fill="#302f2a"/><circle cx="75" cy="52" r="3.4" fill="#302f2a"/>' +
    '<path d="M60 66 V73 M60 73 C56 78 50 77 47 74 M60 73 C64 78 70 77 73 74" fill="none" stroke="#433c32" stroke-width="2" stroke-linecap="round"/>' +
    '<path d="M39 87 C49 95 71 95 81 87" fill="none" stroke="#23483d" stroke-width="4"/>' +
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
    influencer: '<span class="ic-papel">IF</span>',
    politico: '<span class="ic-papel">PL</span>',
    jornalista: '<span class="ic-papel">JR</span>',
    empresario: '<span class="ic-papel">EM</span>',
    tiodozap: '<span class="ic-papel">TZ</span>',
    checadora: '<span class="ic-papel">CH</span>'
  };

  root.ZB_ART = { caramelo: caramelo, loboGuara: loboGuara, nota200: nota200, oculos: oculos, ICONES_PAPEL: ICONES_PAPEL };
})(typeof window !== "undefined" ? window : globalThis);

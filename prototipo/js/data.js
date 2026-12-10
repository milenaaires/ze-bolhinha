/* Zé Bolhinha — dados do jogo (estados, papéis, objetivos, obras).
   As notícias e os impactos ficam em js/noticias.js. */
(function (root) {
  var ESTADOS = {
    AC: { nome: "Acre", regiao: "Norte" },
    AM: { nome: "Amazonas", regiao: "Norte" },
    RR: { nome: "Roraima", regiao: "Norte" },
    PA: { nome: "Pará", regiao: "Norte" },
    AP: { nome: "Amapá", regiao: "Norte" },
    RO: { nome: "Rondônia", regiao: "Norte" },
    TO: { nome: "Tocantins", regiao: "Norte" },
    MA: { nome: "Maranhão", regiao: "Nordeste" },
    PI: { nome: "Piauí", regiao: "Nordeste" },
    CE: { nome: "Ceará", regiao: "Nordeste" },
    RN: { nome: "Rio Grande do Norte", regiao: "Nordeste" },
    PB: { nome: "Paraíba", regiao: "Nordeste" },
    PE: { nome: "Pernambuco", regiao: "Nordeste" },
    AL: { nome: "Alagoas", regiao: "Nordeste" },
    SE: { nome: "Sergipe", regiao: "Nordeste" },
    BA: { nome: "Bahia", regiao: "Nordeste" },
    MT: { nome: "Mato Grosso", regiao: "Centro-Oeste" },
    MS: { nome: "Mato Grosso do Sul", regiao: "Centro-Oeste" },
    GO: { nome: "Goiás", regiao: "Centro-Oeste" },
    DF: { nome: "Distrito Federal", regiao: "Centro-Oeste" },
    MG: { nome: "Minas Gerais", regiao: "Sudeste" },
    ES: { nome: "Espírito Santo", regiao: "Sudeste" },
    RJ: { nome: "Rio de Janeiro", regiao: "Sudeste" },
    SP: { nome: "São Paulo", regiao: "Sudeste" },
    PR: { nome: "Paraná", regiao: "Sul" },
    SC: { nome: "Santa Catarina", regiao: "Sul" },
    RS: { nome: "Rio Grande do Sul", regiao: "Sul" }
  };

  // Fronteiras terrestres entre estados
  var VIZINHOS = {
    AC: ["AM", "RO"],
    AM: ["AC", "RO", "MT", "PA", "RR"],
    RR: ["AM", "PA"],
    PA: ["AM", "RR", "AP", "MA", "TO", "MT"],
    AP: ["PA"],
    RO: ["AC", "AM", "MT"],
    TO: ["PA", "MA", "PI", "BA", "GO", "MT"],
    MA: ["PA", "TO", "PI"],
    PI: ["MA", "TO", "BA", "PE", "CE"],
    CE: ["PI", "PE", "PB", "RN"],
    RN: ["CE", "PB"],
    PB: ["RN", "CE", "PE"],
    PE: ["PB", "CE", "PI", "BA", "AL"],
    AL: ["PE", "BA", "SE"],
    SE: ["AL", "BA"],
    BA: ["SE", "AL", "PE", "PI", "TO", "GO", "MG", "ES"],
    MT: ["RO", "AM", "PA", "TO", "GO", "MS"],
    MS: ["MT", "GO", "MG", "SP", "PR"],
    GO: ["MT", "TO", "BA", "MG", "MS", "DF"],
    DF: ["GO", "MG"],
    MG: ["BA", "GO", "DF", "MS", "SP", "RJ", "ES"],
    ES: ["BA", "MG", "RJ"],
    RJ: ["ES", "MG", "SP"],
    SP: ["RJ", "MG", "MS", "PR"],
    PR: ["SP", "MS", "SC"],
    SC: ["PR", "RS"],
    RS: ["SC"]
  };

  var PAPEIS = [
    { id: "influencer", nome: "Influencer", icone: "📱",
      poder: "Quando apresenta uma notícia para tomar estado de outro jogador, seus seguidores somam +1 voto ACREDITO." },
    { id: "politico", nome: "Político", icone: "🎤",
      poder: "Paga 50% menos em obras e em licitações que vencer." },
    { id: "jornalista", nome: "Jornalista", icone: "📰",
      poder: "Credibilidade: quando apresenta uma notícia FATO para tomar estado de outro jogador, soma +1 voto ACREDITO. Antes de votar, pode pagar R$ 100 para espiar o verso da notícia." },
    { id: "empresario", nome: "Empresário", icone: "💼",
      poder: "Recebe +R$ 150 de renda a cada turno." },
    { id: "tiodozap", nome: "Tio do Zap", icone: "👴",
      poder: "Grupo da família: quando apresenta uma notícia FAKE para tomar estado de outro jogador, soma +1 voto ACREDITO." },
    { id: "checadora", nome: "Checadora", icone: "🕶️",
      poder: "Ganha R$ 200 do banco quando DUVIDA de uma FAKE em que a maioria acreditou. No máximo 1 vez por rodada." }
  ];

  // tipo: regiao (min estados da região), estados (total), obras, dinheiro, fatos, combo
  var OBJETIVOS = [
    { id: "nordeste", texto: "Domine 6 estados do Nordeste.", tipo: "regiao", regiao: "Nordeste", min: 6 },
    { id: "norte", texto: "Domine 5 estados do Norte.", tipo: "regiao", regiao: "Norte", min: 5 },
    { id: "sudeste_sul", texto: "Domine 3 estados do Sudeste e mais 1 estado do Sul.", tipo: "combo",
      partes: [{ regiao: "Sudeste", min: 3 }, { regiao: "Sul", min: 1 }] },
    { id: "sul_ms", texto: "Domine todo o Sul e o Mato Grosso do Sul.", tipo: "lista", ufs: ["PR", "SC", "RS", "MS"] },
    { id: "centro", texto: "Domine todo o Centro-Oeste.", tipo: "lista", ufs: ["MT", "MS", "GO", "DF"] },
    { id: "estados", texto: "Domine 8 estados quaisquer.", tipo: "estados", min: 8 },
    { id: "obras", texto: "Tenha 4 contratos de obras públicas.", tipo: "obras", min: 4 },
    { id: "dinheiro", texto: "Junte R$ 3.200 no bolso.", tipo: "dinheiro", min: 3200 },
    { id: "fatos", texto: "Conquiste 3 estados usando notícias que eram FATO.", tipo: "fatos", min: 3 }
  ];

  // tipo "publica": defende o estado (+1 DUVIDO) e conta para o objetivo de obras.
  // tipo "privada": rende igual, mas não defende e não conta para o objetivo.
  var OBRAS = [
    { id: "ponte", nome: "Ponte que liga nada a lugar nenhum", descricao: "Ponte pública sem destino útil, símbolo de obra mal planejada.", uf: "RJ", tipo: "publica", preco: 800, icone: "🌉" },
    { id: "transposicao", nome: "Transposição de rio", descricao: "Canaliza água entre bacias para abastecimento e irrigação.", uf: "PE", tipo: "publica", preco: 900, icone: "🚰" },
    { id: "estadio", nome: "Estádio padrão Copa", descricao: "Arena esportiva construída para grandes partidas e eventos.", uf: "AM", tipo: "publica", preco: 1000, icone: "🏟️" },
    { id: "rodoanel", nome: "Rodoanel que nunca termina", descricao: "Anel viário para desviar o trânsito pesado da cidade.", uf: "SP", tipo: "publica", preco: 1000, icone: "🛣️" },
    { id: "ferrovia", nome: "Ferrovia da soja", descricao: "Ferrovia privada para levar grãos até os portos.", uf: "MT", tipo: "privada", preco: 900, icone: "🚂" },
    { id: "porto", nome: "Porto de águas profundas", descricao: "Terminal marítimo que recebe navios de grande porte.", uf: "BA", tipo: "publica", preco: 800, icone: "⚓" },
    { id: "metro", nome: "Metrô de 3 estações", descricao: "Pequena linha de metrô operada por uma concessionária.", uf: "MG", tipo: "privada", preco: 700, icone: "🚇" },
    { id: "eolico", nome: "Parque eólico", descricao: "Turbinas que geram eletricidade a partir dos ventos.", uf: "RN", tipo: "publica", preco: 600, icone: "🌬️" },
    { id: "usina", nome: "Usina hidrelétrica", descricao: "Barragem que usa a força da água para gerar energia.", uf: "PA", tipo: "publica", preco: 1000, icone: "⚡" },
    { id: "aeroporto", nome: "Aeroporto internacional", descricao: "Terminal para voos nacionais e ligações com outros países.", uf: "DF", tipo: "publica", preco: 700, icone: "✈️" },
    { id: "ponte_sul", nome: "Ponte estaiada", descricao: "Ponte sustentada por cabos que conecta margens urbanas.", uf: "SC", tipo: "publica", preco: 700, icone: "🌁" },
    { id: "canal", nome: "Canal de irrigação", descricao: "Leva água para lavouras em períodos de pouca chuva.", uf: "CE", tipo: "publica", preco: 600, icone: "💧" },
    { id: "bondinho", nome: "Teleférico turístico", descricao: "Transporte por cabos que leva visitantes a pontos turísticos.", uf: "PR", tipo: "privada", preco: 600, icone: "🚡" },
    { id: "hospital", nome: "Hospital regional", descricao: "Unidade de saúde que atende pacientes de vários municípios.", uf: "GO", tipo: "publica", preco: 700, icone: "🏥" },
    { id: "rodovia_eleicao", nome: "Rodovia asfaltada só em ano de eleição", descricao: "Estrada asfaltada às pressas perto do período eleitoral.", uf: "RO", tipo: "publica", preco: 800, icone: "🚧" },
    { id: "ponte_binacional", nome: "Ponte binacional que esperou anos pela aduana", descricao: "Ligação internacional que depende de uma aduana para operar.", uf: "AP", tipo: "publica", preco: 700, icone: "🛃" },
    { id: "hotel_selva", nome: "Hotel de selva com wi-fi via satélite", descricao: "Hospedagem na floresta com conexão de internet por satélite.", uf: "AC", tipo: "privada", preco: 700, icone: "🏨" },
    { id: "shopping", nome: "Shopping de fronteira", descricao: "Centro comercial voltado a moradores e visitantes da fronteira.", uf: "RR", tipo: "privada", preco: 600, icone: "🛍️" },
    { id: "condominio", nome: "Condomínio na beira do lago da usina", descricao: "Conjunto residencial construído às margens de um reservatório.", uf: "TO", tipo: "privada", preco: 700, icone: "🏘️" },
    { id: "foguetes", nome: "Base de foguetes que nunca decola", descricao: "Centro de lançamento espacial que ainda não saiu do papel.", uf: "MA", tipo: "publica", preco: 1000, icone: "🚀" },
    { id: "parque_solar", nome: "Parque solar no sertão", descricao: "Painéis solares geram energia em uma região de sol intenso.", uf: "PI", tipo: "privada", preco: 700, icone: "☀️" },
    { id: "resort", nome: "Resort pé na areia", descricao: "Complexo turístico com hospedagem junto à praia.", uf: "PB", tipo: "privada", preco: 600, icone: "🏖️" },
    { id: "usina_acucar", nome: "Usina de açúcar com selo verde", descricao: "Fábrica que processa cana e aproveita resíduos como biomassa.", uf: "AL", tipo: "privada", preco: 700, icone: "🌾" },
    { id: "plataforma", nome: "Plataforma de petróleo", descricao: "Estrutura marítima que perfura poços e extrai petróleo.", uf: "SE", tipo: "privada", preco: 900, icone: "🛢️" },
    { id: "celulose", nome: "Fábrica de celulose", descricao: "Unidade industrial que transforma madeira em matéria-prima.", uf: "MS", tipo: "privada", preco: 800, icone: "🌲" },
    { id: "porto_minerio", nome: "Porto de minério", descricao: "Terminal para embarque e exportação de minério.", uf: "ES", tipo: "privada", preco: 800, icone: "⛴️" },
    { id: "vinicola", nome: "Vinícola com enoturismo", descricao: "Produz vinhos e recebe visitantes para conhecer a propriedade.", uf: "RS", tipo: "privada", preco: 600, icone: "🍇" }
  ];

  var CORES = [
    { id: "verde", hex: "#315f4d", nome: "Verde-mata" },
    { id: "amarelo", hex: "#946b1d", nome: "Ouro-velho" },
    { id: "azul", hex: "#405f78", nome: "Azul-ardósia" },
    { id: "rosa", hex: "#9a574f", nome: "Terracota" },
    { id: "laranja", hex: "#4d7975", nome: "Verde-petróleo" },
    { id: "roxo", hex: "#705c80", nome: "Ameixa" }
  ];

  var REGRAS = {
    dinheiroInicial: 1000,
    estadosIniciais: 3,
    renda: 200,
    rendaPorObra: 100,
    rendaEmpresario: 150,
    multaFakeDesmentida: 200,
    multaNegacionismo: 100,
    multaContestacao: 200,
    bonusChecadora: 200,
    custoEspiar: 100,
    descontoPolitico: 0.5,
    lanceMinimoLicitacao: 0.5,
    termometroMax: 10,
    rodadasMax: 10,
    tempoDebate: 45,
    tempoContestar: 10,
    blindagemTermometro: 2,
    valorPorEstadoRecuperacao: 200,
    empateTermometro: 1,
    // Novas formas de gastar dinheiro (#52)
    custoPatrocinio: 300, // post patrocinado: quem apresenta paga e ganha +1 ACREDITO
    custoResposta: 300, // direito de resposta: o dono do estado em disputa paga e ganha +1 DUVIDO
    maxPagosPorNoticia: 2, // cada lado compra até 2 votos extras por notícia
    custoChecagem: 700, // financiar checagem: ação do turno que baixa o termômetro
    checagemTermometro: 1
  };

  root.ZB_DATA = { ESTADOS: ESTADOS, VIZINHOS: VIZINHOS, PAPEIS: PAPEIS, OBJETIVOS: OBJETIVOS,
    OBRAS: OBRAS, CORES: CORES, REGRAS: REGRAS };
})(typeof window !== "undefined" ? window : globalThis);

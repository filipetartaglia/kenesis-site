/**
 * Dados estáticos para a página "Serviços e Cartório" (/cartorio).
 *
 * Sistemas cartoriais online e mapas de cartórios do Estado do RJ.
 */

export interface CartorioSistema {
  name: string;
  desc: string;
  url: string;
  icon: string;
}

export interface CartorioMapa {
  name: string;
  desc: string;
  url: string;
  icon: string;
  color: string;
}

export const cartorioSistemas: CartorioSistema[] = [
  {
    name: "Central de Registradores",
    desc: "RI Digital — acesso aos registradores de imóveis",
    url: "https://ridigital.org.br/",
    icon: "🗂️",
  },
  {
    name: "Serviço Notarial",
    desc: "e-Notariado — atos notariais online",
    url: "https://www.e-notariado.org.br/customer",
    icon: "📜",
  },
  {
    name: "Registro Civil Nacional",
    desc: "Consulta de registros civis",
    url: "https://www.registrocivil.org.br/",
    icon: "👤",
  },
  {
    name: "Centro dos Cartórios TD/PJ",
    desc: "RTD Brasil — títulos e documentos",
    url: "https://www.rtdbrasil.org.br/",
    icon: "📋",
  },
  {
    name: "CENPROT — Central de Protestos",
    desc: "Pesquisa de protestos em cartório",
    url: "https://www.pesquisaprotesto.com.br/",
    icon: "🔍",
  },
  {
    name: "Tribunal de Justiça do Estado",
    desc: "TJRJ — portal extrajudicial",
    url: "https://www3.tjrj.jus.br/portalextrajudicial/",
    icon: "⚖️",
  },
  {
    name: "Central de Certidões",
    desc: "e-Cartório do Brasil",
    url: "https://e-cartoriodobrasil.com/",
    icon: "📄",
  },
  {
    name: "PGV-CNM",
    desc: "Central Nacional de Matrículas ONR",
    url: "https://cnm.onr.org.br/",
    icon: "🏛️",
  },
];

export const cartorioMapas: CartorioMapa[] = [
  {
    name: "RGI",
    desc: "Registro Geral de Imóveis — RJ",
    url: "https://www.google.com/maps/d/u/1/viewer?mid=1SUqrMayCzevLCcJhGfOLAiivcaNEnk4&ll=-22.06662656375957%2C-42.923989&z=8",
    icon: "🏠",
    color: "#1A7A60",
  },
  {
    name: "RCPN",
    desc: "Registro Civil das Pessoas Naturais — RJ",
    url: "https://www.google.com/maps/d/u/1/viewer?mid=1XG_VumZ_rF3uN2rb-HnOjtx4aBWvfF4&ll=-22.06662656375957%2C-42.923989&z=8",
    icon: "👤",
    color: "#185FA5",
  },
  {
    name: "Notas",
    desc: "Tabelionatos de Notas — RJ",
    url: "https://www.google.com/maps/d/u/1/viewer?mid=14Crrml1XWiwv4lsQDSI52R_M-OsfrQI&ll=-22.06662656375957%2C-42.923989&z=8",
    icon: "📝",
    color: "#854F0B",
  },
  {
    name: "Protesto",
    desc: "Cartórios de Protesto — RJ",
    url: "https://www.google.com/maps/d/u/1/viewer?mid=1W2j1VWyW0fSKnc9F0HDAEQrpa8gY7P8&ll=-22.06662656375957%2C-42.923989&z=8",
    icon: "🔔",
    color: "#993556",
  },
];

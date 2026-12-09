import * as XLSX from "xlsx";

export type ExtractedPropertyData = {
  title?: string;
  suggestedSlug?: string;
  propertyType?: "casa" | "apartamento" | "terreno" | "empreendimento" | "cobertura" | "comercial";
  segment?: "medio_padrao" | "alto_padrao" | null;
  purpose?: "venda" | "locacao";
  priceCents?: number | null;
  priceLabel?: string | null;
  priceVisible?: boolean;
  condoFeeCents?: number | null;
  iptuCents?: number | null;
  areaTotalM2?: string | null;
  areaBuiltM2?: string | null;
  areasOptions?: string[] | null;
  bedrooms?: number | null;
  suites?: number | null;
  bathrooms?: number | null;
  parkingSpaces?: number | null;
  neighborhood?: string | null;
  city?: string;
  state?: string;
  zip?: string | null;
  addressStreet?: string | null;
  addressNumber?: string | null;
  features?: string[] | null;
  developer?: string | null;
  deliveryEstimate?: string | null; // YYYY-MM-DD
  description?: string | null;
  missingFields: string[];
  conflicts: Record<string, { sourceA: string; valueA: any; sourceB: string; valueB: any }>;
};

// Converte texto em slug limpo
export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

// Converte string monetária brasileira em centavos
export function parseBrlToCents(str: string): number | null {
  if (!str) return null;
  const match = str.match(/R\$\s*([0-9.]+)(?:,([0-9]{2}))?/i);
  if (!match) return null;
  const intPart = match[1].replace(/\./g, "");
  const decPart = match[2] || "00";
  const num = parseInt(`${intPart}${decPart}`, 10);
  return isNaN(num) ? null : num;
}

// Normaliza inteiros
function parseIntSafe(val: any): number | null {
  if (!val) return null;
  const match = String(val).match(/\d+/);
  return match ? parseInt(match[0], 10) : null;
}

// Bairros conhecidos de Niterói e região (para matching inteligente)
const KNOWN_NEIGHBORHOODS = [
  "Icaraí", "Santa Rosa", "Ingá", "Boa Viagem", "Charitas", "São Francisco",
  "Jurujuba", "Piratininga", "Camboinhas", "Itaipu", "Itacoatiara",
  "Fonseca", "Barreto", "Centro", "Gragoatá", "Ponta d'Areia", "Fátima",
  "Pé Pequeno", "Vital Brazil", "Maravista", "Serra Grande", "Pendotiba",
  "Badu", "Cantagalo", "Cafubá", "Engenho do Mato", "Rio do Ouro"
];

// Lista de comodidades e diferenciais para detecção
const KNOWN_FEATURES = [
  "Piscina", "Piscina Aquecida", "Piscina Infantil", "Sauna", "Academia",
  "Espaço Gourmet", "Churrasqueira", "Salão de Festas", "Salão de Jogos",
  "Playground", "Brinquedoteca", "Quadra Poliesportiva", "Quadra de Tênis",
  "Portaria 24h", "Segurança 24h", "Elevador", "Varanda Gourmet", "Coworking",
  "Pet Place", "Bicicletário", "Gerador", "Vaga para Carro Elétrico", "Spa",
  "Deck Molhado", "Rooftop", "Cinema", "Lavanderia Compartilhada"
];

/**
 * Classifica a imagem com base no nome do arquivo e/ou pasta
 */
export function classifyImageCategory(
  filename: string,
  folderContext: string = ""
): "fachada" | "area_comum" | "interior" | "planta" | "perspectiva" | "outro" {
  const text = `${folderContext} ${filename}`.toLowerCase();

  if (/planta|layout|implantacao|tipologia|humanizada|corte/i.test(text)) {
    return "planta";
  }
  if (/fachada|front|exterior|vista.?externa|acesso/i.test(text)) {
    return "fachada";
  }
  if (/perspectiva|render|3d|maquete|projecao/i.test(text)) {
    return "perspectiva";
  }
  if (
    /piscina|lazer|academia|fitness|gourmet|churrasqueira|festa|jogos|playground|brinquedo|hall|lobby|spa|quadra/i.test(
      text
    )
  ) {
    return "area_comum";
  }
  if (
    /sala|living|quarto|suite|dormitorio|cozinha|banho|banheiro|varanda|lavabo|closet|decorado/i.test(
      text
    )
  ) {
    return "interior";
  }

  return "outro";
}

/**
 * Extrai informações textuais de PDFs
 */
export async function extractFromPdf(buffer: Buffer): Promise<Partial<ExtractedPropertyData>> {
  try {
    // Importa o módulo interno para evitar o bug de auto-teste do index.js do pdf-parse@1.1.1 em ESM/Next.js
    const pdfParseModule = (await import("pdf-parse/lib/pdf-parse.js")) as {
      default?: (dataBuffer: Buffer) => Promise<{ text: string }>;
    };
    const pdfParse = pdfParseModule.default ?? (pdfParseModule as unknown as (dataBuffer: Buffer) => Promise<{ text: string }>);
    const textResult = await pdfParse(buffer);
    const text = textResult.text || "";

    const result: Partial<ExtractedPropertyData> = {
      features: [],
      areasOptions: [],
    };

    // Extrair Preço / Valores
    const priceMatch = text.match(/(?:valor|preço|a partir de|venda)\s*:?\s*(?:R\$\s*)?([0-9]{1,3}(?:\.[0-9]{3})+(?:,[0-9]{2})?)/i);
    if (priceMatch) {
      const cents = parseBrlToCents(`R$ ${priceMatch[1]}`);
      if (cents) {
        result.priceCents = cents;
        result.priceVisible = true;
      }
    }

    // Condomínio e IPTU
    const condoMatch = text.match(/condom[ií]nio\s*:?\s*(?:R\$\s*)?([0-9]{1,3}(?:\.[0-9]{3})*(?:,[0-9]{2})?)/i);
    if (condoMatch) {
      result.condoFeeCents = parseBrlToCents(`R$ ${condoMatch[1]}`);
    }

    const iptuMatch = text.match(/iptu\s*:?\s*(?:R\$\s*)?([0-9]{1,3}(?:\.[0-9]{3})*(?:,[0-9]{2})?)/i);
    if (iptuMatch) {
      result.iptuCents = parseBrlToCents(`R$ ${iptuMatch[1]}`);
    }

    // Quartos / Suítes / Vagas / Banheiros
    const quartosMatch = text.match(/(\d+)\s*(?:quartos?|dormit[oó]rios?)/i);
    if (quartosMatch) result.bedrooms = parseInt(quartosMatch[1], 10);

    const suitesMatch = text.match(/(\d+)\s*su[ií]tes?/i);
    if (suitesMatch) result.suites = parseInt(suitesMatch[1], 10);

    const vagasMatch = text.match(/(\d+)\s*vagas?/i);
    if (vagasMatch) result.parkingSpaces = parseInt(vagasMatch[1], 10);

    const banheirosMatch = text.match(/(\d+)\s*banheiros?/i);
    if (banheirosMatch) result.bathrooms = parseInt(banheirosMatch[1], 10);

    // Metragem
    const areaMatch = text.match(/(\d+(?:[.,]\d+)?)\s*(?:m²|m2|metros\s*quadrados)/i);
    if (areaMatch) {
      result.areaBuiltM2 = areaMatch[1].replace(",", ".");
    }

    // Múltiplas áreas (típico de empreendimentos: "de 45m² a 90m²" ou lista de m²)
    const multipleAreas = Array.from(text.matchAll(/(\d+(?:[.,]\d+)?)\s*m[²2]/gi));
    const uniqueAreas = new Set<string>();
    for (const m of multipleAreas) {
      const val = parseFloat(m[1].replace(",", "."));
      if (val >= 20 && val <= 1000) {
        uniqueAreas.add(`${val} m²`);
      }
    }
    if (uniqueAreas.size > 1) {
      result.areasOptions = Array.from(uniqueAreas).slice(0, 10);
    }

    // Bairro
    for (const b of KNOWN_NEIGHBORHOODS) {
      const regex = new RegExp(`\\b${b}\\b`, "i");
      if (regex.test(text)) {
        result.neighborhood = b;
        break;
      }
    }

    // Comodidades / Features
    const detectedFeatures: string[] = [];
    for (const feat of KNOWN_FEATURES) {
      const regex = new RegExp(`\\b${feat}\\b`, "i");
      if (regex.test(text)) {
        detectedFeatures.push(feat);
      }
    }
    if (detectedFeatures.length > 0) {
      result.features = detectedFeatures;
    }

    // Incorporadora / Construtora
    const devMatch = text.match(/(?:incorporadora|construtora|realiza[cç][aã]o|desenvolvimento)\s*:?\s*([A-Z0-9\s]{3,30})/i);
    if (devMatch) {
      result.developer = devMatch[1].trim();
    }

    // Previsão de entrega
    const entregaMatch = text.match(/(?:entrega|previs[aã]o|conclus[aã]o)\s*(?:em|para)?\s*:?\s*([a-zç]+\s*de\s*\d{4}|\d{2}\/\d{4})/i);
    if (entregaMatch) {
      result.description = `Previsão de entrega: ${entregaMatch[1]}`;
    }

    return result;
  } catch (err) {
    console.error("Erro ao analisar PDF:", err);
    return {};
  }
}

/**
 * Extrai dados de planilhas de vendas / disponibilidade
 */
export function extractFromSpreadsheet(buffer: Buffer): Partial<ExtractedPropertyData> {
  try {
    const workbook = XLSX.read(buffer, { type: "buffer" });
    const sheetNames = workbook.SheetNames;
    if (!sheetNames || sheetNames.length === 0) return {};

    const sheet = workbook.Sheets[sheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { header: 1 }) as any[][];

    if (!rows || rows.length < 2) return {};

    let headerRowIdx = -1;
    let colMap: Record<string, number> = {};

    // Procurar linha de cabeçalho
    for (let r = 0; r < Math.min(rows.length, 15); r++) {
      const row = rows[r];
      if (!Array.isArray(row)) continue;
      const rowStr = row.map((cell) => String(cell || "").toLowerCase()).join(" ");

      if (
        /unidade|bloco|valor|pre[cç]o|m[²2]|metragem|[aá]rea|dormit[oó]rio|quarto|status/i.test(
          rowStr
        )
      ) {
        headerRowIdx = r;
        row.forEach((cell, idx) => {
          const str = String(cell || "").toLowerCase();
          if (/unidade|apto|casa|lote/i.test(str)) colMap.unit = idx;
          if (/m[²2]|metragem|[aá]rea/i.test(str)) colMap.area = idx;
          if (/quarto|dormit[oó]rio/i.test(str)) colMap.bedrooms = idx;
          if (/vaga/i.test(str)) colMap.parking = idx;
          if (/valor|pre[cç]o|tabela/i.test(str)) colMap.price = idx;
          if (/status|situa[cç][aã]o|disp/i.test(str)) colMap.status = idx;
        });
        break;
      }
    }

    if (headerRowIdx === -1) return {};

    const prices: number[] = [];
    const areas: number[] = [];
    const bedroomsList: number[] = [];

    for (let r = headerRowIdx + 1; r < rows.length; r++) {
      const row = rows[r];
      if (!Array.isArray(row)) continue;

      if (colMap.price !== undefined && row[colMap.price]) {
        const val = row[colMap.price];
        let cents: number | null = null;
        if (typeof val === "number") {
          cents = Math.round(val * 100);
        } else if (typeof val === "string") {
          cents = parseBrlToCents(val) || (parseFloat(val.replace(/\./g, "").replace(",", ".")) * 100);
        }
        if (cents && cents > 5000000) { // pelo menos R$ 50.000
          prices.push(cents);
        }
      }

      if (colMap.area !== undefined && row[colMap.area]) {
        const a = parseFloat(String(row[colMap.area]).replace(",", "."));
        if (!isNaN(a) && a > 15 && a < 2000) areas.push(a);
      }

      if (colMap.bedrooms !== undefined && row[colMap.bedrooms]) {
        const b = parseIntSafe(row[colMap.bedrooms]);
        if (b !== null && b > 0 && b < 10) bedroomsList.push(b);
      }
    }

    const result: Partial<ExtractedPropertyData> = {};

    if (prices.length > 0) {
      prices.sort((a, b) => a - b);
      result.priceCents = prices[0];
      const minFormatted = new Intl.NumberFormat("pt-BR", {
        style: "currency",
        currency: "BRL",
        maximumFractionDigits: 0,
      }).format(prices[0] / 100);
      result.priceLabel = `A partir de ${minFormatted}`;
      result.priceVisible = true;
    }

    if (areas.length > 0) {
      const uniqueAreas = Array.from(new Set(areas)).sort((a, b) => a - b);
      result.areasOptions = uniqueAreas.map((a) => `${a} m²`).slice(0, 10);
      result.areaBuiltM2 = uniqueAreas[0].toString();
    }

    if (bedroomsList.length > 0) {
      const minBeds = Math.min(...bedroomsList);
      const maxBeds = Math.max(...bedroomsList);
      result.bedrooms = minBeds;
    }

    return result;
  } catch (err) {
    console.error("Erro ao analisar planilha:", err);
    return {};
  }
}

/**
 * Combina os dados extraídos de múltiplas fontes de uma pasta
 */
export function consolidateExtractedData(
  folderName: string,
  sources: Array<{ name: string; data: Partial<ExtractedPropertyData> }>
): ExtractedPropertyData {
  const consolidated: ExtractedPropertyData = {
    title: folderName.replace(/[-_]/g, " ").trim(),
    suggestedSlug: slugify(folderName),
    propertyType: "apartamento",
    purpose: "venda",
    city: "Niterói",
    state: "RJ",
    missingFields: [],
    conflicts: {},
  };

  // Se o nome da pasta tiver palavras-chave do tipo
  const fn = folderName.toLowerCase();
  if (/casa/i.test(fn)) consolidated.propertyType = "casa";
  else if (/cobertura/i.test(fn)) consolidated.propertyType = "cobertura";
  else if (/terreno|lote/i.test(fn)) consolidated.propertyType = "terreno";
  else if (/comercial|sala/i.test(fn)) consolidated.propertyType = "comercial";
  else if (/residencial|edif[ií]cio|empreendimento/i.test(fn)) {
    consolidated.propertyType = "empreendimento";
  }

  // Se tiver indício de alto padrão
  if (/alto.padrao|luxo|prime|exclusive|residence/i.test(fn)) {
    consolidated.segment = "alto_padrao";
  }

  const allFeatures = new Set<string>();
  const allAreas = new Set<string>();

  for (const src of sources) {
    const d = src.data;

    // Verificar conflitos de preço
    if (d.priceCents && consolidated.priceCents && d.priceCents !== consolidated.priceCents) {
      consolidated.conflicts["priceCents"] = {
        sourceA: "Fonte anterior",
        valueA: consolidated.priceCents,
        sourceB: src.name,
        valueB: d.priceCents,
      };
    } else if (d.priceCents && !consolidated.priceCents) {
      consolidated.priceCents = d.priceCents;
      consolidated.priceLabel = d.priceLabel || null;
      consolidated.priceVisible = true;
    }

    if (d.areaBuiltM2 && !consolidated.areaBuiltM2) consolidated.areaBuiltM2 = d.areaBuiltM2;
    if (d.bedrooms && !consolidated.bedrooms) consolidated.bedrooms = d.bedrooms;
    if (d.suites && !consolidated.suites) consolidated.suites = d.suites;
    if (d.bathrooms && !consolidated.bathrooms) consolidated.bathrooms = d.bathrooms;
    if (d.parkingSpaces && !consolidated.parkingSpaces) consolidated.parkingSpaces = d.parkingSpaces;
    if (d.neighborhood && !consolidated.neighborhood) consolidated.neighborhood = d.neighborhood;
    if (d.developer && !consolidated.developer) consolidated.developer = d.developer;
    if (d.condoFeeCents && !consolidated.condoFeeCents) consolidated.condoFeeCents = d.condoFeeCents;
    if (d.iptuCents && !consolidated.iptuCents) consolidated.iptuCents = d.iptuCents;

    if (d.features) d.features.forEach((f) => allFeatures.add(f));
    if (d.areasOptions) d.areasOptions.forEach((a) => allAreas.add(a));
  }

  if (allFeatures.size > 0) consolidated.features = Array.from(allFeatures);
  if (allAreas.size > 0) consolidated.areasOptions = Array.from(allAreas);

  // Identificar campos pendentes obrigatórios ou essenciais
  if (!consolidated.priceCents && !consolidated.priceLabel) {
    consolidated.missingFields.push("Preço / Valores");
  }
  if (!consolidated.neighborhood) {
    consolidated.missingFields.push("Bairro");
  }
  if (!consolidated.areaBuiltM2 && (!consolidated.areasOptions || consolidated.areasOptions.length === 0)) {
    consolidated.missingFields.push("Metragem (m²)");
  }
  if (!consolidated.bedrooms) {
    consolidated.missingFields.push("Quartos");
  }

  return consolidated;
}

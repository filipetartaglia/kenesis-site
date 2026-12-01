import assert from "node:assert";
import * as XLSX from "xlsx";
import {
  classifyImageCategory,
  consolidateExtractedData,
  extractFromSpreadsheet,
  parseBrlToCents,
  slugify,
} from "./extractor";

// 1. Slugify e moeda BRL
assert.equal(slugify("Residencial São Francisco II"), "residencial-sao-francisco-ii");
assert.equal(parseBrlToCents("R$ 850.000,00"), 85000000);
assert.equal(parseBrlToCents("R$ 1.250.000"), 125000000);
assert.equal(parseBrlToCents("sem valor"), null);

// 2. Classificação de imagens por nome e contexto de pasta
assert.equal(classifyImageCategory("IMG_001.jpg", "Plantas"), "planta");
assert.equal(classifyImageCategory("fachada-principal.webp"), "fachada");
assert.equal(classifyImageCategory("piscina-deck.png", "Lazer"), "area_comum");
assert.equal(classifyImageCategory("suite-master.jpg"), "interior");
assert.equal(classifyImageCategory("render-3d.jpg"), "perspectiva");
assert.equal(classifyImageCategory("foto-aleatoria.jpg"), "outro");

// 3. Extração de planilha XLSX em memória
const ws = XLSX.utils.aoa_to_sheet([
  ["Tabela de Vendas - Residencial Teste"],
  ["Unidade", "Área (m²)", "Quartos", "Vagas", "Valor", "Status"],
  ["101", 72.5, 2, 1, 680000, "Disponível"],
  ["202", 95, 3, 2, 890000, "Disponível"],
]);
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, ws, "Unidades");
const xlsxBuffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;

const sheetResult = extractFromSpreadsheet(xlsxBuffer);
assert.equal(sheetResult.priceCents, 68000000);
assert.ok(sheetResult.priceLabel?.includes("680.000"));
assert.deepEqual(sheetResult.areasOptions, ["72.5 m²", "95 m²"]);
assert.equal(sheetResult.bedrooms, 2);

// 4. Consolidação de múltiplas fontes + detecção de conflitos e campos pendentes
const consolidated = consolidateExtractedData("Edifício Kenesis Prime", [
  {
    name: "lamina.pdf",
    data: {
      priceCents: 75000000,
      neighborhood: "Icaraí",
      features: ["Piscina", "Academia"],
      bedrooms: 3,
      areaBuiltM2: "90",
    },
  },
  {
    name: "tabela.xlsx",
    data: {
      priceCents: 79000000, // conflito proposital com lamina.pdf
      features: ["Academia", "Elevador"],
    },
  },
]);

assert.equal(consolidated.propertyType, "empreendimento");
assert.equal(consolidated.segment, "alto_padrao");
assert.equal(consolidated.neighborhood, "Icaraí");
assert.deepEqual(consolidated.features, ["Piscina", "Academia", "Elevador"]);
assert.ok(consolidated.conflicts.priceCents, "Deve registrar conflito entre os dois valores");
assert.equal(consolidated.conflicts.priceCents.valueA, 75000000);
assert.equal(consolidated.conflicts.priceCents.valueB, 79000000);
assert.equal(consolidated.missingFields.length, 0);

// 5. Campos pendentes quando informações não existem (nunca inventar dados)
const incomplete = consolidateExtractedData("Casa Itaipu", [
  { name: "vazio.pdf", data: {} },
]);
assert.equal(incomplete.propertyType, "casa");
assert.equal(incomplete.priceCents, undefined);
assert.ok(incomplete.missingFields.includes("Preço / Valores"));
assert.ok(incomplete.missingFields.includes("Bairro"));
assert.ok(incomplete.missingFields.includes("Metragem (m²)"));
assert.ok(incomplete.missingFields.includes("Quartos"));

console.log("OK — todos os testes do extrator Kenesis Import passaram!");

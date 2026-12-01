"use client";

import { useState, useTransition } from "react";
import { AdminCard } from "./admin-card";
import { StatusBadge } from "./status-badge";
import {
  approveDraftAndCreatePropertyAction,
  DraftDetail,
  rejectDraftAction,
  setDraftImageCoverAction,
  toggleDraftImageSelectionAction,
  updateDraftAction,
  updateDraftImageCategoryAction,
} from "@/server/import/actions";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  ImageIcon,
  Loader2,
  Save,
  Star,
  Trash2,
  XCircle,
} from "lucide-react";
import { useRouter } from "next/navigation";

function getImagePreviewUrl(supabaseUrl: string | undefined, storagePath: string | null): string | null {
  if (!storagePath) return null;
  if (storagePath.startsWith("/") || storagePath.startsWith("http")) return storagePath;
  if (!supabaseUrl) return null;
  return `${supabaseUrl}/storage/v1/object/public/properties/${storagePath}`;
}

export function ImportDraftReview({
  data,
  supabaseUrl,
}: {
  data: DraftDetail;
  supabaseUrl?: string;
}) {
  const { draft, images, sourceFiles, parsedConflicts, parsedDuplicates } = data;
  const router = useRouter();

  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(
    null
  );
  const [imageList, setImageList] = useState(images);

  const handleCategoryChange = (imageId: string, newCategory: string) => {
    setImageList((prev) =>
      prev.map((img) => (img.id === imageId ? { ...img, imageCategory: newCategory } : img))
    );
    startTransition(async () => {
      await updateDraftImageCategoryAction(imageId, newCategory);
    });
  };

  const formatCents = (cents: number | null | undefined): string => {
    if (!cents) return "";
    return (cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 });
  };

  const handleToggleImage = (imageId: string, currentSelected: boolean) => {
    const nextSelected = !currentSelected;
    setImageList((prev) =>
      prev.map((img) => (img.id === imageId ? { ...img, selected: nextSelected } : img))
    );
    startTransition(async () => {
      await toggleDraftImageSelectionAction(imageId, nextSelected);
    });
  };

  const handleSetCover = (imageId: string) => {
    setImageList((prev) =>
      prev.map((img) => ({
        ...img,
        isCover: img.id === imageId,
      }))
    );
    startTransition(async () => {
      await setDraftImageCoverAction(imageId, draft.id);
    });
  };

  const handleSaveDraft = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFeedback(null);
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const res = await updateDraftAction(draft.id, formData);
      if (res.success) {
        setFeedback({ type: "success", message: "Alterações do rascunho salvas com sucesso!" });
        router.refresh();
      } else {
        setFeedback({ type: "error", message: res.error || "Erro ao salvar rascunho." });
      }
    });
  };

  const handleReject = () => {
    if (!confirm("Tem certeza que deseja rejeitar este rascunho de importação?")) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await rejectDraftAction(draft.id);
      if (res.success) {
        setFeedback({ type: "success", message: "Rascunho marcado como rejeitado." });
        router.push("/admin/import/rascunhos");
      } else {
        setFeedback({ type: "error", message: res.error || "Erro ao rejeitar rascunho." });
      }
    });
  };

  const handleApprove = () => {
    if (
      !confirm(
        "Atenção: Ao aprovar, o imóvel será criado no catálogo oficial com status RASCUNHO e suas fotos serão enviadas ao Storage. Deseja prosseguir?"
      )
    ) {
      return;
    }

    setFeedback(null);
    startTransition(async () => {
      const res = await approveDraftAndCreatePropertyAction(draft.id);
      if (res.success) {
        setFeedback({
          type: "success",
          message: "Imóvel aprovado e criado com sucesso no catálogo oficial como rascunho!",
        });
        setTimeout(() => {
          router.push("/admin/imoveis");
        }, 1200);
      } else {
        setFeedback({
          type: "error",
          message: res.error || "Erro ao aprovar e cadastrar imóvel.",
        });
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Feedback banner */}
      {feedback && (
        <div
          className={`flex items-center gap-3 rounded-lg p-4 text-sm font-medium shadow-sm transition-all ${
            feedback.type === "success"
              ? "border border-green-200 bg-green-50 text-green-800"
              : "border border-red-200 bg-red-50 text-red-800"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 size={18} className="text-green-600" />
          ) : (
            <XCircle size={18} className="text-red-600" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Alerta de Possíveis Duplicidades */}
      {parsedDuplicates && parsedDuplicates.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 text-amber-900 shadow-sm">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="text-amber-600" size={20} />
            <span>Atenção: Possíveis Duplicidades Identificadas</span>
          </div>
          <p className="mt-1 text-xs text-amber-800">
            O motor de deduplicação encontrou registros semelhantes. Verifique com atenção antes de
            aprovar para não cadastrar imóveis repetidos.
          </p>
          <ul className="mt-3 space-y-2 text-xs">
            {parsedDuplicates.map((dup, i) => (
              <li
                key={i}
                className="flex items-center justify-between rounded-lg border border-amber-200 bg-white/70 p-2.5"
              >
                <div>
                  <span className="font-semibold text-gray-900">{dup.title}</span>{" "}
                  <span className="text-gray-500">({dup.slug})</span>
                  <p className="text-amber-700">{dup.matchReason}</p>
                </div>
                <span className="rounded bg-amber-200 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                  Confiança {dup.confidence}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Alerta de Conflitos entre Documentos de Origem */}
      {parsedConflicts && Object.keys(parsedConflicts).length > 0 && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-900 shadow-sm">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="text-red-600" size={20} />
            <span>Conflitos Encontrados entre Fontes do Drive</span>
          </div>
          <p className="mt-1 text-xs text-red-800">
            Foram identificadas divergências de informações entre diferentes materiais (ex: PDF vs
            Planilha). Confira abaixo e confirme o valor correto no formulário.
          </p>
          <div className="mt-3 overflow-x-auto rounded-lg border border-red-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-red-100 bg-red-50/50 text-gray-600">
                <tr>
                  <th className="p-2 font-semibold">Campo</th>
                  <th className="p-2 font-semibold">Fonte A</th>
                  <th className="p-2 font-semibold">Valor A</th>
                  <th className="p-2 font-semibold">Fonte B</th>
                  <th className="p-2 font-semibold">Valor B</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(parsedConflicts).map(([field, conf]: any, i) => (
                  <tr key={i} className="border-b border-gray-100">
                    <td className="p-2 font-semibold text-gray-900">{field}</td>
                    <td className="p-2 text-gray-500">{conf.sourceA}</td>
                    <td className="p-2 font-medium text-red-700">{String(conf.valueA)}</td>
                    <td className="p-2 text-gray-500">{conf.sourceB}</td>
                    <td className="p-2 font-medium text-red-700">{String(conf.valueB)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Informações Pendentes / Faltantes */}
      {draft.missingFields && draft.missingFields.length > 0 && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-blue-900 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <FileText className="text-blue-600" size={18} />
            <span>Campos Pendentes para Revisão Humana</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {draft.missingFields.map((field, i) => (
              <span
                key={i}
                className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-800"
              >
                Pendente: {field}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Grid Principal: Formulário de Revisão (Esquerda) + Curadoria de Mídias (Direita) */}
      <form onSubmit={handleSaveDraft} className="grid items-start gap-6 lg:grid-cols-12">
        {/* COLUNA ESQUERDA: DADOS DO IMÓVEL */}
        <div className="space-y-6 lg:col-span-7">
          <AdminCard className="p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold text-gray-900">Dados do Imóvel Extraído</h3>
              <StatusBadge status={draft.status} />
            </div>

            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-700">
                  Título do Imóvel / Empreendimento *
                </label>
                <input
                  name="title"
                  type="text"
                  required
                  defaultValue={draft.title}
                  className="w-full rounded-md border border-gray-300 p-2.5 text-sm outline-none focus:border-kenesis-green focus:ring-1 focus:ring-kenesis-green"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-700">
                    Slug sugerido (URL) *
                  </label>
                  <input
                    name="suggestedSlug"
                    type="text"
                    required
                    defaultValue={draft.suggestedSlug}
                    className="w-full rounded-md border border-gray-300 p-2.5 text-sm outline-none focus:border-kenesis-green focus:ring-1 focus:ring-kenesis-green"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-700">
                    Tipo de Imóvel *
                  </label>
                  <select
                    name="propertyType"
                    defaultValue={draft.propertyType}
                    className="w-full rounded-md border border-gray-300 p-2.5 text-sm outline-none focus:border-kenesis-green focus:ring-1 focus:ring-kenesis-green"
                  >
                    <option value="apartamento">Apartamento</option>
                    <option value="casa">Casa</option>
                    <option value="empreendimento">Empreendimento</option>
                    <option value="cobertura">Cobertura</option>
                    <option value="terreno">Terreno</option>
                    <option value="comercial">Comercial</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-700">
                    Padrão
                  </label>
                  <select
                    name="segment"
                    defaultValue={draft.segment || ""}
                    className="w-full rounded-md border border-gray-300 p-2.5 text-sm outline-none focus:border-kenesis-green focus:ring-1 focus:ring-kenesis-green"
                  >
                    <option value="">Padrão</option>
                    <option value="medio_padrao">Médio Padrão</option>
                    <option value="alto_padrao">Alto Padrão</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-700">
                    Finalidade
                  </label>
                  <select
                    name="purpose"
                    defaultValue={draft.purpose}
                    className="w-full rounded-md border border-gray-300 p-2.5 text-sm outline-none focus:border-kenesis-green focus:ring-1 focus:ring-kenesis-green"
                  >
                    <option value="venda">Venda</option>
                    <option value="locacao">Locação</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-700">
                    Incorporadora / Construtora
                  </label>
                  <input
                    name="developer"
                    type="text"
                    defaultValue={draft.developer || ""}
                    placeholder="Ex: Construtora XYZ"
                    className="w-full rounded-md border border-gray-300 p-2.5 text-sm outline-none focus:border-kenesis-green focus:ring-1 focus:ring-kenesis-green"
                  />
                </div>
              </div>

              {/* Valores */}
              <div className="rounded-lg border border-gray-200 bg-gray-50/70 p-4">
                <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-gray-600">
                  Precificação
                </h4>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-700">
                      Preço Principal (R$)
                    </label>
                    <input
                      name="priceCents"
                      type="text"
                      defaultValue={formatCents(draft.priceCents)}
                      placeholder="0,00"
                      className="w-full rounded-md border border-gray-300 bg-white p-2 text-sm outline-none focus:border-kenesis-green"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-700">
                      Rótulo de Preço (Livre)
                    </label>
                    <input
                      name="priceLabel"
                      type="text"
                      defaultValue={draft.priceLabel || ""}
                      placeholder='Ex: "A partir de R$ 650.000"'
                      className="w-full rounded-md border border-gray-300 bg-white p-2 text-sm outline-none focus:border-kenesis-green"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-700">
                      Condomínio (R$)
                    </label>
                    <input
                      name="condoFeeCents"
                      type="text"
                      defaultValue={formatCents(draft.condoFeeCents)}
                      placeholder="0,00"
                      className="w-full rounded-md border border-gray-300 bg-white p-2 text-sm outline-none focus:border-kenesis-green"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-700">
                      IPTU (R$)
                    </label>
                    <input
                      name="iptuCents"
                      type="text"
                      defaultValue={formatCents(draft.iptuCents)}
                      placeholder="0,00"
                      className="w-full rounded-md border border-gray-300 bg-white p-2 text-sm outline-none focus:border-kenesis-green"
                    />
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="priceVisible"
                    name="priceVisible"
                    defaultChecked={draft.priceVisible}
                    className="h-4 w-4 rounded border-gray-300 text-kenesis-green focus:ring-kenesis-green"
                  />
                  <label htmlFor="priceVisible" className="text-xs text-gray-700">
                    Exibir valor publicamente no site
                  </label>
                </div>
              </div>

              {/* Dimensões e cômodos */}
              <div className="grid gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">
                    Área Útil (m²)
                  </label>
                  <input
                    name="areaBuiltM2"
                    type="text"
                    defaultValue={draft.areaBuiltM2 || ""}
                    placeholder="Ex: 85.5"
                    className="w-full rounded-md border border-gray-300 p-2 text-sm outline-none focus:border-kenesis-green"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">
                    Quartos
                  </label>
                  <input
                    name="bedrooms"
                    type="number"
                    defaultValue={draft.bedrooms ?? ""}
                    className="w-full rounded-md border border-gray-300 p-2 text-sm outline-none focus:border-kenesis-green"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">
                    Suítes
                  </label>
                  <input
                    name="suites"
                    type="number"
                    defaultValue={draft.suites ?? ""}
                    className="w-full rounded-md border border-gray-300 p-2 text-sm outline-none focus:border-kenesis-green"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">
                    Vagas
                  </label>
                  <input
                    name="parkingSpaces"
                    type="number"
                    defaultValue={draft.parkingSpaces ?? ""}
                    className="w-full rounded-md border border-gray-300 p-2 text-sm outline-none focus:border-kenesis-green"
                  />
                </div>
              </div>

              {/* Localização */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-gray-700">
                    Endereço
                  </label>
                  <input
                    name="addressStreet"
                    type="text"
                    defaultValue={draft.addressStreet || ""}
                    placeholder="Rua / Avenida"
                    className="w-full rounded-md border border-gray-300 p-2 text-sm outline-none focus:border-kenesis-green"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-700">
                    Bairro *
                  </label>
                  <input
                    name="neighborhood"
                    type="text"
                    defaultValue={draft.neighborhood || ""}
                    placeholder="Ex: Icaraí"
                    className="w-full rounded-md border border-gray-300 p-2 text-sm outline-none focus:border-kenesis-green"
                  />
                </div>
              </div>

              {/* Descrição */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-gray-700">
                  Descrição do Imóvel
                </label>
                <textarea
                  name="description"
                  rows={4}
                  defaultValue={draft.description || ""}
                  placeholder="Descrição comercial extraída dos memoriais e materiais..."
                  className="w-full rounded-md border border-gray-300 p-2.5 text-sm outline-none focus:border-kenesis-green focus:ring-1 focus:ring-kenesis-green"
                />
              </div>

              {/* Botão de Salvar Alterações */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isPending}
                  className="flex items-center gap-2 rounded-lg bg-gray-900 px-4 py-2.5 text-xs font-medium text-white transition-colors hover:bg-gray-800 disabled:opacity-50"
                >
                  <Save size={14} />
                  {isPending ? "Salvando..." : "Salvar Alterações do Rascunho"}
                </button>
              </div>
            </div>
          </AdminCard>
        </div>

        {/* COLUNA DIREITA: CURADORIA DE IMAGENS E DOCUMENTOS DE ORIGEM */}
        <div className="space-y-6 lg:col-span-5">
          {/* Curadoria de Imagens */}
          <AdminCard className="p-6">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-gray-900">Curadoria de Imagens</h3>
                <p className="text-xs text-gray-500">
                  Selecione as fotos que irão para o cadastro oficial e defina a foto de capa.
                </p>
              </div>
              <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">
                {imageList.filter((i) => i.selected).length}/{imageList.length} selecionadas
              </span>
            </div>

            {imageList.length === 0 ? (
              <div className="py-8 text-center text-xs text-gray-500">
                <ImageIcon size={32} className="mx-auto mb-2 text-gray-300" />
                Nenhuma imagem encontrada neste rascunho.
              </div>
            ) : (
              <div className="grid max-h-[540px] grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-3">
                {imageList.map((img) => {
                  const previewUrl = getImagePreviewUrl(supabaseUrl, img.storagePath);
                  return (
                    <div
                      key={img.id}
                      className={`group relative overflow-hidden rounded-lg border text-left transition-all ${
                        img.selected
                          ? "border-kenesis-green/40 bg-white ring-2 ring-kenesis-green/30"
                          : "border-gray-200 bg-gray-50 opacity-50"
                      }`}
                    >
                      <div className="relative flex aspect-square items-center justify-center overflow-hidden bg-gray-100">
                        {previewUrl ? (
                          <img
                            src={previewUrl}
                            alt={img.originalName}
                            className="h-full w-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <ImageIcon size={24} className="text-gray-400" />
                        )}
                        {img.isCover && (
                          <span className="absolute left-1.5 top-1.5 flex items-center gap-1 rounded bg-kenesis-green px-1.5 py-0.5 text-[9px] font-bold text-white shadow-sm">
                            <Star size={10} fill="currentColor" /> Capa
                          </span>
                        )}
                      </div>

                      <div className="p-2">
                        <p className="truncate text-[11px] font-medium text-gray-800" title={img.originalName}>
                          {img.originalName}
                        </p>

                        <select
                          aria-label={`Categoria de ${img.originalName}`}
                          value={img.imageCategory}
                          onChange={(e) => handleCategoryChange(img.id, e.target.value)}
                          className="mt-1 w-full rounded border border-gray-200 bg-gray-50 px-1.5 py-0.5 text-[10px] font-medium text-gray-700 outline-none focus:border-kenesis-green"
                        >
                          <option value="fachada">Fachada</option>
                          <option value="area_comum">Área Comum</option>
                          <option value="interior">Interior</option>
                          <option value="planta">Planta</option>
                          <option value="perspectiva">Perspectiva</option>
                          <option value="outro">Outro</option>
                        </select>

                        <div className="mt-2 flex items-center justify-between border-t border-gray-100 pt-1.5 text-xs">
                          <button
                            type="button"
                            onClick={() => handleToggleImage(img.id, img.selected)}
                            className={`text-[10px] font-semibold ${
                              img.selected ? "text-red-600 hover:underline" : "text-kenesis-green hover:underline"
                            }`}
                          >
                            {img.selected ? "Remover" : "Incluir"}
                          </button>

                          {img.selected && !img.isCover && (
                            <button
                              type="button"
                              onClick={() => handleSetCover(img.id)}
                              className="flex items-center gap-0.5 text-[10px] text-gray-500 hover:text-kenesis-green"
                            >
                              <Star size={10} /> Tornar Capa
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </AdminCard>

          {/* Documentos e Materiais de Origem */}
          <AdminCard className="p-6">
            <h3 className="mb-2 text-sm font-semibold text-gray-900">Materiais de Origem</h3>
            <p className="mb-4 text-xs text-gray-500">
              Arquivos analisados que originaram os dados deste rascunho.
            </p>

            {sourceFiles.length === 0 ? (
              <p className="text-xs text-gray-400">Nenhum documento associado.</p>
            ) : (
              <ul className="space-y-2">
                {sourceFiles.map((file) => (
                  <li
                    key={file.id}
                    className="flex items-center justify-between rounded-lg border border-gray-100 bg-gray-50/70 p-2.5 text-xs transition-colors hover:bg-gray-100"
                  >
                    <div className="flex items-center gap-2 overflow-hidden">
                      {file.mimeType.includes("pdf") ? (
                        <FileText size={16} className="shrink-0 text-red-500" />
                      ) : file.mimeType.includes("spreadsheet") || /\.(xlsx|xls|csv)$/i.test(file.name) ? (
                        <FileSpreadsheet size={16} className="shrink-0 text-emerald-600" />
                      ) : file.mimeType.startsWith("image/") ? (
                        <ImageIcon size={16} className="shrink-0 text-blue-500" />
                      ) : (
                        <FileText size={16} className="shrink-0 text-gray-400" />
                      )}
                      <span className="truncate font-medium text-gray-700">{file.name}</span>
                    </div>

                    {file.webViewLink ? (
                      <a
                        href={file.webViewLink}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1 font-semibold text-kenesis-green hover:underline"
                      >
                        Ver no Drive <ExternalLink size={12} />
                      </a>
                    ) : (
                      <span className="shrink-0 rounded bg-gray-200/70 px-1.5 py-0.5 text-[10px] font-medium text-gray-600">
                        Upload Direto
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </AdminCard>

          {/* Ações Finais: Aprovação ou Rejeição */}
          <AdminCard className="p-6">
            <h3 className="mb-2 text-sm font-semibold text-gray-900">Decisão e Aprovação Humana</h3>
            <p className="mb-4 text-xs text-gray-500">
              Nenhum imóvel é publicado automaticamente. Ao aprovar, o imóvel é inserido no catálogo
              com status <strong>Rascunho</strong> para posterior revisão e publicação pela equipe.
            </p>

            <div className="flex flex-col gap-2.5">
              {draft.status === "importado" && draft.importedPropertyId ? (
                <Link
                  href={`/admin/imoveis/editar/${draft.importedPropertyId}`}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-800"
                >
                  <CheckCircle2 size={16} />
                  Ver Imóvel Criado no Catálogo Oficial
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={handleApprove}
                  disabled={isPending || draft.status === "importado"}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-kenesis-green py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-kenesis-greenDark disabled:opacity-50"
                >
                  {isPending ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : (
                    <CheckCircle2 size={16} />
                  )}
                  Aprovar e Criar Imóvel Oficial
                </button>
              )}

              <button
                type="button"
                onClick={handleReject}
                disabled={isPending || draft.status === "rejeitado" || draft.status === "importado"}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-red-200 py-2.5 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
              >
                <Trash2 size={14} />
                Rejeitar Rascunho
              </button>
            </div>
          </AdminCard>
        </div>
      </form>
    </div>
  );
}

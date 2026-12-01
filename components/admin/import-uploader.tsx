"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  UploadCloud,
  FileText,
  FileSpreadsheet,
  ImageIcon,
  FolderOpen,
  FileArchive,
  Loader2,
  CheckCircle2,
  AlertCircle,
  X,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { createDraftFromUploadAction } from "@/server/import/actions";
import type { ExtractedPropertyData } from "@/server/import/extractor";

type StagedItem = {
  id: string;
  file: File;
  kind: "document" | "image";
  folderContext: string;
  sizeBytes: number;
};

const DOC_EXTENSIONS = ["pdf", "xlsx", "xls", "csv"];
const IMG_EXTENSIONS = ["jpg", "jpeg", "png", "webp", "avif"];
const MAX_VERCEL_SAFE_IMAGE_BYTES = 3.8 * 1024 * 1024; // 3.8MB para ficar abaixo do limite de 4.5MB da Vercel

function getExt(name: string): string {
  return name.split(".").pop()?.toLowerCase() || "";
}

function isIgnoredSystemFile(path: string): boolean {
  const lower = path.toLowerCase();
  const base = path.split("/").pop() || "";
  return (
    lower.includes("__macosx") ||
    base.startsWith(".") ||
    base === "thumbs.db" ||
    base === "desktop.ini"
  );
}

function cleanDriveZipName(rawName: string): string {
  // Remove extensão .zip e sufixo padrão do Google Drive (ex: "Minha Pasta-20261201T140000Z-001.zip")
  return rawName
    .replace(/\.zip$/i, "")
    .replace(/-\d{8}T\d{6}Z-\d+$/i, "")
    .replace(/[-_]+/g, " ")
    .trim();
}

/**
 * Redimensiona/comprime suavemente imagens grandes (> 3.8MB) no navegador para
 * garantir envio sem erro de payload na Vercel mantendo alta qualidade visual.
 */
async function ensureUploadSafeImage(file: File): Promise<File> {
  if (file.size <= MAX_VERCEL_SAFE_IMAGE_BYTES) {
    return file;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      const maxDim = 2400;
      let { naturalWidth: w, naturalHeight: h } = img;
      if (w > maxDim || h > maxDim) {
        const ratio = Math.min(maxDim / w, maxDim / h);
        w = Math.round(w * ratio);
        h = Math.round(h * ratio);
      }

      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
        return;
      }

      ctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(objectUrl);

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file);
            return;
          }
          const newName = file.name.replace(/\.[^.]+$/, ".webp");
          resolve(new File([blob], newName, { type: "image/webp" }));
        },
        "image/webp",
        0.88
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

function sanitizeFolderSegment(str: string): string {
  return (
    str
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 32) || "lote"
  );
}

export function ImportUploader() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [isReadingZip, setIsReadingZip] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const [propertyName, setPropertyName] = useState("");
  const [items, setItems] = useState<StagedItem[]>([]);
  const [ignoredNotes, setIgnoredNotes] = useState<string[]>([]);
  const [progressText, setProgressText] = useState<string | null>(null);
  const [progressPercent, setProgressPercent] = useState(0);

  const [result, setResult] = useState<{
    type: "success" | "error";
    message: string;
    draftId?: string;
  } | null>(null);

  const ingestFileList = async (fileList: FileList | File[]) => {
    setResult(null);
    setIgnoredNotes([]);
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const newItems: StagedItem[] = [];
    const ignored: string[] = [];
    let inferredName = propertyName;

    const hasZip = files.some((f) => getExt(f.name) === "zip");
    if (hasZip) setIsReadingZip(true);

    try {
      for (const file of files) {
        const relPath = (file as any).webkitRelativePath || file.name;
        if (isIgnoredSystemFile(relPath)) continue;

        const ext = getExt(file.name);

        // Descompactar .zip diretamente no navegador
        if (ext === "zip") {
          if (!inferredName) {
            inferredName = cleanDriveZipName(file.name);
          }
          const JSZip = (await import("jszip")).default;
          const zip = await JSZip.loadAsync(file);

          const entries = Object.values(zip.files);
          for (const entry of entries) {
            if (entry.dir || isIgnoredSystemFile(entry.name)) continue;

            const innerName = entry.name.split("/").pop() || entry.name;
            const innerExt = getExt(innerName);
            const pathParts = entry.name.split("/");
            const folderContext = pathParts.length > 1 ? pathParts.slice(0, -1).join(" ") : "";

            if (!inferredName && pathParts.length > 1 && pathParts[0]) {
              inferredName = pathParts[0].replace(/[-_]+/g, " ").trim();
            }

            if (DOC_EXTENSIONS.includes(innerExt)) {
              const blob = await entry.async("blob");
              const extractedFile = new File([blob], innerName, {
                type:
                  innerExt === "pdf"
                    ? "application/pdf"
                    : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
              });
              if (extractedFile.size > 10 * 1024 * 1024) {
                ignored.push(`${innerName} (documento maior que 10MB)`);
                continue;
              }
              newItems.push({
                id: `${innerName}-${Math.random().toString(36).slice(2, 7)}`,
                file: extractedFile,
                kind: "document",
                folderContext,
                sizeBytes: extractedFile.size,
              });
            } else if (IMG_EXTENSIONS.includes(innerExt)) {
              const blob = await entry.async("blob");
              const mime =
                innerExt === "png"
                  ? "image/png"
                  : innerExt === "webp"
                  ? "image/webp"
                  : innerExt === "avif"
                  ? "image/avif"
                  : "image/jpeg";
              const extractedFile = new File([blob], innerName, { type: mime });
              newItems.push({
                id: `${innerName}-${Math.random().toString(36).slice(2, 7)}`,
                file: extractedFile,
                kind: "image",
                folderContext,
                sizeBytes: extractedFile.size,
              });
            } else {
              ignored.push(`${innerName} (formato .${innerExt || "?"} não suportado)`);
            }
          }
          continue;
        }

        // Pasta selecionada via webkitdirectory
        if (!inferredName && relPath.includes("/")) {
          inferredName = relPath.split("/")[0].replace(/[-_]+/g, " ").trim();
        }

        const folderContext = relPath.includes("/")
          ? relPath.split("/").slice(0, -1).join(" ")
          : "";

        if (DOC_EXTENSIONS.includes(ext)) {
          if (file.size > 10 * 1024 * 1024) {
            ignored.push(`${file.name} (documento maior que 10MB)`);
            continue;
          }
          newItems.push({
            id: `${file.name}-${Math.random().toString(36).slice(2, 7)}`,
            file,
            kind: "document",
            folderContext,
            sizeBytes: file.size,
          });
        } else if (IMG_EXTENSIONS.includes(ext)) {
          newItems.push({
            id: `${file.name}-${Math.random().toString(36).slice(2, 7)}`,
            file,
            kind: "image",
            folderContext,
            sizeBytes: file.size,
          });
        } else {
          ignored.push(`${file.name} (formato .${ext || "?"} não suportado)`);
        }
      }

      if (!inferredName && newItems.length > 0) {
        const firstDoc = newItems.find((i) => i.kind === "document") || newItems[0];
        inferredName = firstDoc.file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
      }

      if (!propertyName && inferredName) {
        setPropertyName(inferredName);
      }

      setItems((prev) => [...prev, ...newItems]);
      if (ignored.length > 0) {
        setIgnoredNotes(ignored);
      }
    } catch (err: any) {
      setResult({
        type: "error",
        message: `Não foi possível ler o arquivo selecionado: ${err.message || "arquivo inválido"}`,
      });
    } finally {
      setIsReadingZip(false);
    }
  };

  const handleRemoveItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClear = () => {
    setItems([]);
    setPropertyName("");
    setIgnoredNotes([]);
    setResult(null);
    setProgressText(null);
    setProgressPercent(0);
  };

  const handleProcessAndCreateDraft = async () => {
    if (items.length === 0) return;

    const finalTitle = propertyName.trim() || "Novo Imóvel Importado";
    setIsProcessing(true);
    setResult(null);
    setProgressPercent(5);

    const docs = items.filter((i) => i.kind === "document");
    const imgs = items.filter((i) => i.kind === "image");
    const totalSteps = docs.length + imgs.length + 1;
    let completed = 0;

    const extractedSources: Array<{
      fileId: string;
      name: string;
      alreadyImported?: boolean;
      data: Partial<ExtractedPropertyData>;
    }> = [];

    const uploadedImages: Array<{
      storagePath: string;
      originalName: string;
      folderContext: string;
      sizeBytes: number;
    }> = [];

    const errors: string[] = [];
    const stagingFolder = `imports-${sanitizeFolderSegment(finalTitle)}-${Date.now().toString(36)}`;

    try {
      // 1. Processar PDFs e Planilhas individualmente
      for (const doc of docs) {
        setProgressText(`Analisando documento: ${doc.file.name}...`);
        const formData = new FormData();
        formData.append("file", doc.file);
        formData.append("folderName", finalTitle);

        const res = await fetch("/api/import/extract", {
          method: "POST",
          body: formData,
        });
        const data = await res.json();

        if (res.ok) {
          extractedSources.push({
            fileId: data.fileId,
            name: data.name,
            alreadyImported: data.alreadyImported,
            data: data.extracted || {},
          });
        } else {
          errors.push(`${doc.file.name}: ${data.error || "falha ao extrair"}`);
        }

        completed++;
        setProgressPercent(Math.round((completed / totalSteps) * 100));
      }

      // 2. Enviar imagens para staging no Supabase Storage (lote controlado de 3 por vez)
      for (let i = 0; i < imgs.length; i += 3) {
        const batch = imgs.slice(i, i + 3);
        setProgressText(
          `Enviando fotos (${Math.min(i + batch.length, imgs.length)}/${imgs.length})...`
        );

        await Promise.all(
          batch.map(async (imgItem) => {
            try {
              const safeFile = await ensureUploadSafeImage(imgItem.file);
              const formData = new FormData();
              formData.append("file", safeFile);
              formData.append("bucket", "properties");
              formData.append("folder", stagingFolder);

              const res = await fetch("/api/upload", {
                method: "POST",
                body: formData,
              });
              const data = await res.json();

              if (res.ok && data.path) {
                uploadedImages.push({
                  storagePath: data.path,
                  originalName: imgItem.file.name,
                  folderContext: imgItem.folderContext,
                  sizeBytes: imgItem.sizeBytes,
                });
              } else {
                errors.push(`${imgItem.file.name}: ${data.error || "falha no upload"}`);
              }
            } catch {
              errors.push(`${imgItem.file.name}: erro de rede no upload`);
            } finally {
              completed++;
              setProgressPercent(Math.round((completed / totalSteps) * 100));
            }
          })
        );
      }

      // 3. Consolidar tudo, rodar deduplicação e criar o rascunho
      setProgressText("Consolidando dados e verificando duplicidades...");
      const draftRes = await createDraftFromUploadAction({
        propertyName: finalTitle,
        extractedSources,
        uploadedImages,
      });

      setProgressPercent(100);

      if (draftRes.success && draftRes.draftId) {
        const extraWarn =
          errors.length > 0 ? ` (${errors.length} arquivo(s) tiveram erro de envio)` : "";
        setResult({
          type: "success",
          message: `${draftRes.message}${extraWarn}`,
          draftId: draftRes.draftId,
        });
        setItems([]);
        setPropertyName("");
        router.refresh();
      } else {
        setResult({
          type: "error",
          message: draftRes.message || "Erro ao criar rascunho.",
        });
      }
    } catch (err: any) {
      setResult({
        type: "error",
        message: err.message || "Erro inesperado durante o processamento.",
      });
    } finally {
      setIsProcessing(false);
      setProgressText(null);
    }
  };

  const docCount = items.filter((i) => i.kind === "document").length;
  const imgCount = items.filter((i) => i.kind === "image").length;

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
      <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h3 className="flex items-center gap-2 text-base font-semibold text-gray-900">
            <Sparkles size={18} className="text-kenesis-green" />
            Importar Materiais do Imóvel ou Empreendimento
          </h3>
          <p className="mt-0.5 text-xs text-gray-500">
            Arraste o <strong>.zip baixado do Google Drive</strong>, uma <strong>pasta inteira</strong>{" "}
            ou arquivos soltos (PDFs, planilhas e fotos). O sistema extrai os dados e cria um rascunho
            para você revisar antes de cadastrar.
          </p>
        </div>
      </div>

      {/* Área de Drag & Drop */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          if (e.dataTransfer.files?.length) {
            ingestFileList(e.dataTransfer.files);
          }
        }}
        className={`relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-all ${
          isDragging
            ? "border-kenesis-green bg-kenesis-green/5"
            : "border-gray-300 bg-gray-50/70 hover:border-kenesis-green/60 hover:bg-gray-50"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".zip,.pdf,.xlsx,.xls,.csv,.jpg,.jpeg,.png,.webp,.avif"
          className="hidden"
          onChange={(e) => {
            if (e.target.files) ingestFileList(e.target.files);
            e.target.value = "";
          }}
        />
        <input
          ref={folderInputRef}
          type="file"
          multiple
          // @ts-expect-error webkitdirectory é suportado pelos navegadores para selecionar pasta
          webkitdirectory=""
          className="hidden"
          onChange={(e) => {
            if (e.target.files) ingestFileList(e.target.files);
            e.target.value = "";
          }}
        />

        {isReadingZip ? (
          <div className="flex flex-col items-center gap-2 py-4">
            <Loader2 size={32} className="animate-spin text-kenesis-green" />
            <p className="text-sm font-medium text-gray-700">Descompactando arquivo .zip...</p>
          </div>
        ) : (
          <>
            <div className="mb-3 rounded-full bg-kenesis-green/10 p-3 text-kenesis-green">
              <UploadCloud size={28} />
            </div>
            <p className="text-sm font-semibold text-gray-800">
              Arraste aqui o .zip do Drive, a pasta do imóvel ou os arquivos
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Aceita: <strong>.ZIP</strong>, <strong>PDF</strong>, <strong>XLSX / XLS / CSV</strong> e
              imagens (<strong>JPG, PNG, WEBP</strong>)
            </p>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-lg bg-kenesis-green px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-kenesis-greenDark disabled:opacity-50"
              >
                <FileArchive size={15} />
                Selecionar Arquivos ou .ZIP
              </button>

              <button
                type="button"
                disabled={isProcessing}
                onClick={() => folderInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 shadow-sm transition-colors hover:bg-gray-50 disabled:opacity-50"
              >
                <FolderOpen size={15} />
                Selecionar Pasta Inteira
              </button>
            </div>
          </>
        )}
      </div>

      {/* Avisos de arquivos ignorados */}
      {ignoredNotes.length > 0 && (
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          <p className="font-semibold">Alguns arquivos foram ignorados:</p>
          <ul className="mt-1 list-disc pl-4 space-y-0.5">
            {ignoredNotes.slice(0, 5).map((note, i) => (
              <li key={i}>{note}</li>
            ))}
            {ignoredNotes.length > 5 && <li>... e mais {ignoredNotes.length - 5} arquivo(s).</li>}
          </ul>
        </div>
      )}

      {/* Lista de arquivos prontos para processar */}
      {items.length > 0 && (
        <div className="mt-6 space-y-4 border-t border-gray-100 pt-5">
          <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
            <div>
              <label
                htmlFor="importPropertyName"
                className="mb-1 block text-xs font-semibold text-gray-700"
              >
                Nome do Imóvel / Empreendimento *
              </label>
              <input
                id="importPropertyName"
                type="text"
                value={propertyName}
                onChange={(e) => setPropertyName(e.target.value)}
                disabled={isProcessing}
                placeholder="Ex: Residencial Cartola I"
                className="w-full rounded-lg border border-gray-300 p-2.5 text-sm outline-none focus:border-kenesis-green focus:ring-1 focus:ring-kenesis-green"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
              <div className="flex items-center gap-2 text-xs text-gray-600">
                <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2.5 py-1 font-medium text-blue-700">
                  <FileText size={13} /> {docCount} doc(s)
                </span>
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700">
                  <ImageIcon size={13} /> {imgCount} foto(s)
                </span>
              </div>

              <button
                type="button"
                onClick={handleClear}
                disabled={isProcessing}
                className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50"
              >
                Limpar
              </button>
            </div>
          </div>

          {/* Preview compacto dos itens carregados */}
          <div className="max-h-48 overflow-y-auto rounded-lg border border-gray-200 bg-gray-50/50 divide-y divide-gray-100">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between px-3 py-2 text-xs"
              >
                <div className="flex items-center gap-2 overflow-hidden">
                  {item.kind === "image" ? (
                    <ImageIcon size={14} className="shrink-0 text-blue-500" />
                  ) : getExt(item.file.name) === "pdf" ? (
                    <FileText size={14} className="shrink-0 text-red-500" />
                  ) : (
                    <FileSpreadsheet size={14} className="shrink-0 text-emerald-600" />
                  )}
                  <span className="truncate font-medium text-gray-800">{item.file.name}</span>
                  {item.folderContext && (
                    <span className="hidden rounded bg-gray-200/70 px-1.5 py-0.5 text-[10px] text-gray-600 sm:inline">
                      {item.folderContext}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-[11px] text-gray-400">
                    {(item.sizeBytes / 1024).toFixed(0)} KB
                  </span>
                  {!isProcessing && (
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(item.id)}
                      className="text-gray-400 hover:text-red-600"
                      title="Remover"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Barra de progresso ou botão de iniciar */}
          {isProcessing ? (
            <div className="space-y-2 rounded-lg border border-kenesis-green/20 bg-kenesis-green/5 p-4">
              <div className="flex items-center justify-between text-xs font-medium text-kenesis-greenDark">
                <span className="flex items-center gap-2">
                  <Loader2 size={15} className="animate-spin" />
                  {progressText || "Processando..."}
                </span>
                <span>{progressPercent}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-gray-200">
                <div
                  className="h-full bg-kenesis-green transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleProcessAndCreateDraft}
                className="inline-flex items-center gap-2 rounded-lg bg-kenesis-green px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-kenesis-greenDark"
              >
                <Sparkles size={16} />
                Processar e Criar Rascunho para Revisão
              </button>
            </div>
          )}
        </div>
      )}

      {/* Resultado final */}
      {result && (
        <div
          className={`mt-4 flex flex-col justify-between gap-3 rounded-lg border p-4 text-sm sm:flex-row sm:items-center ${
            result.type === "success"
              ? "border-green-200 bg-green-50 text-green-900"
              : "border-red-200 bg-red-50 text-red-900"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {result.type === "success" ? (
              <CheckCircle2 size={18} className="shrink-0 text-green-600" />
            ) : (
              <AlertCircle size={18} className="shrink-0 text-red-600" />
            )}
            <span className="text-xs font-medium">{result.message}</span>
          </div>

          {result.type === "success" && result.draftId && (
            <button
              type="button"
              onClick={() => router.push(`/admin/import/rascunhos/${result.draftId}`)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-green-700 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-green-800"
            >
              Revisar Rascunho Agora <ArrowRight size={14} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminCard } from "@/components/admin/admin-card";
import { StatusBadge } from "@/components/admin/status-badge";
import { requireAuth } from "@/server/auth";
import { db } from "@/db/client";
import { importFiles } from "@/db/schema";
import { desc, eq, sql, and } from "drizzle-orm";
import {
  ExternalLink,
  FileSpreadsheet,
  FileText,
  ImageIcon,
  ArrowLeft,
  Search,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

export const metadata = {
  title: "Arquivos do Google Drive | Kenesis Import",
};

function formatBytes(bytes: number | null | undefined): string {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getFileIcon(mimeType: string, name: string) {
  if (mimeType.includes("pdf") || name.endsWith(".pdf")) {
    return <FileText size={18} className="text-red-500" />;
  }
  if (
    mimeType.includes("spreadsheet") ||
    mimeType.includes("excel") ||
    /\.(xlsx|xls|csv)$/i.test(name)
  ) {
    return <FileSpreadsheet size={18} className="text-emerald-600" />;
  }
  if (mimeType.startsWith("image/") || /\.(webp|jpg|jpeg|png)$/i.test(name)) {
    return <ImageIcon size={18} className="text-blue-500" />;
  }
  return <FileText size={18} className="text-gray-400" />;
}

export default async function ImportFilesPage({
  searchParams,
}: {
  searchParams: { status?: string; search?: string };
}) {
  const user = await requireAuth();
  if (!user.isMaster && !user.permissions.includes("import.read") && user.role !== "admin") {
    redirect("/admin/dashboard");
  }

  const conditions = [];
  if (searchParams.status) {
    conditions.push(eq(importFiles.status, searchParams.status as any));
  }
  if (searchParams.search) {
    conditions.push(
      sql`(${importFiles.name} ILIKE ${"%" + searchParams.search + "%"})`
    );
  }

  const files = await db
    .select()
    .from(importFiles)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(importFiles.createdAt))
    .limit(200);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link
          href="/admin/import"
          className="rounded-lg border border-gray-200 bg-white p-2 text-gray-600 shadow-sm hover:bg-gray-50"
        >
          <ArrowLeft size={16} />
        </Link>
        <AdminPageHeader
          title="Histórico de Arquivos Processados"
          description="Lista completa de arquivos recebidos por upload direto ou sincronizados do Google Drive."
        />
      </div>

      {/* Filtros e Busca */}
      <AdminCard className="p-4">
        <form method="GET" className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-3 text-gray-400" />
            <input
              type="text"
              name="search"
              defaultValue={searchParams.search || ""}
              placeholder="Buscar por nome do arquivo..."
              className="w-full rounded-lg border border-gray-300 pl-9 pr-3 py-2 text-xs outline-none focus:border-kenesis-green focus:ring-1 focus:ring-kenesis-green"
            />
          </div>

          <select
            name="status"
            defaultValue={searchParams.status || ""}
            className="rounded-lg border border-gray-300 p-2 text-xs outline-none focus:border-kenesis-green"
          >
            <option value="">Todos os status</option>
            <option value="novo">Novo</option>
            <option value="processado">Processado</option>
            <option value="processando">Processando</option>
            <option value="ignorado">Ignorado</option>
            <option value="erro">Erro</option>
          </select>

          <button
            type="submit"
            className="rounded-lg bg-kenesis-green px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-kenesis-greenDark"
          >
            Filtrar
          </button>
        </form>
      </AdminCard>

      {/* Tabela de Arquivos */}
      <AdminCard className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-900">
            Arquivos Registrados ({files.length})
          </h3>
        </div>

        {files.length === 0 ? (
          <div className="py-12 text-center text-xs text-gray-500">
            Nenhum arquivo encontrado com os filtros selecionados.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-gray-100 bg-gray-50/50 text-gray-600">
                <tr>
                  <th className="p-3 font-semibold">Nome do Arquivo</th>
                  <th className="p-3 font-semibold">Tamanho</th>
                  <th className="p-3 font-semibold">Modificado em</th>
                  <th className="p-3 font-semibold">Status de Processamento</th>
                  <th className="p-3 text-right font-semibold">Origem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {files.map((file) => (
                  <tr key={file.id} className="hover:bg-gray-50/80">
                    <td className="p-3 font-medium text-gray-900">
                      <div className="flex items-center gap-2">
                        {getFileIcon(file.mimeType, file.name)}
                        <span className="truncate max-w-md">{file.name}</span>
                      </div>
                    </td>
                    <td className="p-3 text-gray-600">{formatBytes(file.sizeBytes)}</td>
                    <td className="p-3 text-gray-600">
                      {file.modifiedTime
                        ? new Date(file.modifiedTime).toLocaleDateString("pt-BR")
                        : "—"}
                    </td>
                    <td className="p-3">
                      <StatusBadge status={file.status} />
                    </td>
                    <td className="p-3 text-right">
                      {file.webViewLink ? (
                        <a
                          href={file.webViewLink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-kenesis-green hover:underline"
                        >
                          Google Drive <ExternalLink size={12} />
                        </a>
                      ) : (
                        <span className="rounded bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-600">
                          Upload Direto
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>
    </div>
  );
}
